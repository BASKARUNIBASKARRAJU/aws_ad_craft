const express = require('express');
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');
const fs = require('fs');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize S3 client (optional for local, required for EC2)
const s3 = process.env.S3_BUCKET ? new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) ? {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  } : undefined
}) : null;
const S3_BUCKET = process.env.S3_BUCKET;

// Initialize SQLite database
const db = new Database(path.join(__dirname, 'data.db'));
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    image_s3_key TEXT,
    image_data BLOB,
    ad_s3_key TEXT,
    ad_text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Auth middleware
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  next();
}

// Configure multer for file uploads (in-memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Middleware
app.use(express.json());
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev_secret_change_me_in_production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Health check endpoint for EC2 monitoring
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Auth routes
app.post('/auth/register', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  
  const hash = bcrypt.hashSync(password, 10);
  try {
    const info = db.prepare(
      'INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)'
    ).run(email.toLowerCase().trim(), hash, new Date().toISOString());
    req.session.userId = info.lastInsertRowid;
    console.log(`[${new Date().toISOString()}] New user registered: ${email}`);
    res.json({ success: true, message: 'Registration successful' });
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Registration error:', e);
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  
  const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?')
    .get(email.toLowerCase().trim());
  
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  
  req.session.userId = row.id;
  console.log(`[${new Date().toISOString()}] User logged in: ${email}`);
  res.json({ success: true, message: 'Login successful' });
});

app.post('/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) console.error('Logout error:', err);
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

app.get('/auth/status', (req, res) => {
  res.json({ 
    authenticated: !!req.session.userId,
    userId: req.session.userId || null
  });
});

// API endpoint to generate ad copy (requires authentication)
app.post('/api/generate', requireAuth, upload.single('image'), async (req, res) => {
  console.log(`[${new Date().toISOString()}] Received generation request`);
  
  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided' });
  }

  try {
    // Initialize Gemini AI with API key from environment
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
      }
    });

    // Fixed prompt for ad generation
    const PROMPT = `You are an advertising copywriter. First identify the main consumer product in this image in one short line starting with "Product:". Then write a tight, high-converting ad (50–80 words) in plain English for Indian audiences with a benefit-led headline, punchy bullet points with emojis, and a CTA. Avoid hallucinating details not visible in the image.`;

    // Convert buffer to base64
    const base64Image = req.file.buffer.toString('base64');

    // Generate content
    console.log(`[${new Date().toISOString()}] Calling Gemini API...`);
    const result = await model.generateContent([
      { text: PROMPT },
      { 
        inlineData: { 
          mimeType: req.file.mimetype, 
          data: base64Image 
        } 
      }
    ]);

    const text = result?.response?.text?.() || 'No text generated.';
    console.log(`[${new Date().toISOString()}] Successfully generated ad copy`);

    // Save to S3 or database
    const requestId = crypto.randomUUID();
    let imageUrl = null;
    let imageS3Key = null;
    let adS3Key = null;

    if (s3 && S3_BUCKET) {
      // Upload to S3
      try {
        imageS3Key = `uploads/${req.session.userId}/${requestId}-${req.file.originalname}`;
        await s3.send(new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: imageS3Key,
          Body: req.file.buffer,
          ContentType: req.file.mimetype
        }));

        adS3Key = `outputs/${req.session.userId}/${requestId}.txt`;
        await s3.send(new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: adS3Key,
          Body: Buffer.from(text, 'utf-8'),
          ContentType: 'text/plain; charset=utf-8'
        }));

        // Generate presigned URL for image
        imageUrl = await getSignedUrl(
          s3,
          new GetObjectCommand({ Bucket: S3_BUCKET, Key: imageS3Key }),
          { expiresIn: 3600 }
        );

        // Save to database with S3 keys
        db.prepare(`
          INSERT INTO history (user_id, image_s3_key, ad_s3_key, ad_text, created_at)
          VALUES (?, ?, ?, ?, ?)
        `).run(req.session.userId, imageS3Key, adS3Key, text, new Date().toISOString());

        console.log(`[${new Date().toISOString()}] Saved to S3 and database`);
      } catch (s3Error) {
        console.error('S3 upload error:', s3Error);
        // Fall back to local storage
      }
    }
    
    // If S3 not available, save image data locally in database
    if (!imageS3Key) {
      db.prepare(`
        INSERT INTO history (user_id, image_data, ad_text, created_at)
        VALUES (?, ?, ?, ?)
      `).run(req.session.userId, req.file.buffer, text, new Date().toISOString());
      console.log(`[${new Date().toISOString()}] Saved to local database`);
    }

    res.json({ 
      success: true, 
      adCopy: text,
      s3: imageS3Key ? {
        bucket: S3_BUCKET,
        imageKey: imageS3Key,
        adKey: adS3Key,
        imageUrl
      } : null,
      metadata: {
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error(`[${new Date().toISOString()}] Error generating ad copy:`, error);
    
    let errorMessage = 'Failed to generate ad copy';
    let statusCode = 500;

    if (error.message?.includes('API key')) {
      errorMessage = 'API configuration error';
      statusCode = 500;
    } else if (error.message?.includes('quota') || error.message?.includes('limit')) {
      errorMessage = 'API quota exceeded. Please try again later.';
      statusCode = 429;
    }

    res.status(statusCode).json({ 
      error: errorMessage,
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// History endpoint (requires authentication)
app.get('/api/history', requireAuth, async (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, image_s3_key, image_data, ad_s3_key, ad_text, created_at
      FROM history
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT 50
    `).all(req.session.userId);

    const items = await Promise.all(rows.map(async (r) => {
      let imageUrl = null;
      
      if (r.image_s3_key && s3 && S3_BUCKET) {
        // Generate presigned URL for S3 image
        try {
          imageUrl = await getSignedUrl(
            s3,
            new GetObjectCommand({ Bucket: S3_BUCKET, Key: r.image_s3_key }),
            { expiresIn: 600 }
          );
        } catch (e) {
          console.error('Error generating presigned URL:', e);
        }
      } else if (r.image_data) {
        // Convert BLOB to base64 data URL for local storage
        const base64 = r.image_data.toString('base64');
        imageUrl = `data:image/jpeg;base64,${base64}`;
      }

      return {
        id: r.id,
        createdAt: r.created_at,
        adText: r.ad_text,
        imageUrl
      };
    }));

    res.json({ items });
  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size too large. Maximum 10MB allowed.' });
    }
    return res.status(400).json({ error: error.message });
  }
  
  console.error('Unexpected error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 AI AdCraft Studio Server running on port ${PORT}`);
  console.log(`📍 Local: http://localhost:${PORT}`);
  console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`✅ Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});
