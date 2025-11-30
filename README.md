# AI AdCraft Studio - EC2 Deployment

Transform product images into compelling advertisement copy using AI, now deployed on AWS EC2!

## 🚀 Architecture Overview

This application has been redesigned for EC2 deployment with:

- **Node.js/Express Backend**: Secure API server that handles Gemini AI requests
- **Static Frontend**: HTML/CSS/JS served from the `public` directory  
- **Secure Configuration**: API keys stored in environment variables (never exposed to client)
- **RESTful API**: `/api/generate` endpoint for image-to-ad-copy generation
- **Health Monitoring**: `/health` endpoint for EC2 status checks

## 📁 Project Structure

```
ec2-adcraft/
├── server.js              # Express API server
├── package.json           # Node.js dependencies
├── .env.example           # Environment variables template
├── .gitignore             # Git ignore file
├── public/                # Static frontend files
│   ├── index.html         # Main HTML page
│   ├── app.js             # Frontend JavaScript
│   └── styles.css         # All CSS styles
├── setup.sh               # EC2 setup script
└── README.md              # This file
```

## 🛠️ Prerequisites

- AWS Account with EC2 access
- Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
- Basic knowledge of SSH and terminal commands

## 📦 EC2 Setup Instructions

### Step 1: Launch EC2 Instance

1. **Go to AWS EC2 Console** → Click "Launch Instance"

2. **Configure Instance:**
   - **Name**: `ai-adcraft-studio`
   - **AMI**: Amazon Linux 2023 or Ubuntu 22.04 LTS
   - **Instance Type**: `t2.micro` (free tier) or `t3.small` (recommended)
   - **Key Pair**: Create new or use existing `.pem` key
   - **Security Group**: Create with these rules:
     - SSH (port 22) - Your IP
     - HTTP (port 80) - Anywhere (0.0.0.0/0)
     - Custom TCP (port 3000) - Anywhere (0.0.0.0/0)

3. **Launch** the instance and wait for it to be running

### Step 2: Connect to EC2

```bash
# Make your key file secure
chmod 400 your-key.pem

# Connect via SSH (replace with your details)
ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP
```

### Step 3: Install Node.js on EC2

#### For Amazon Linux 2023:
```bash
# Update system
sudo yum update -y

# Install Node.js 18.x
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Verify installation
node --version
npm --version
```

#### For Ubuntu:
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version
npm --version
```

### Step 4: Deploy Application

```bash
# Create application directory
mkdir -p ~/ai-adcraft-studio
cd ~/ai-adcraft-studio

# Upload files from your local machine
# Option 1: Use SCP (from your local terminal)
scp -i your-key.pem -r /path/to/ec2-adcraft/* ec2-user@YOUR_EC2_IP:~/ai-adcraft-studio/

# Option 2: Use Git (if you've pushed to GitHub)
git clone https://github.com/yourusername/ai-adcraft-studio.git
cd ai-adcraft-studio

# Install dependencies
npm install

# Create .env file
nano .env
```

### Step 5: Configure Environment Variables

Add the following to your `.env` file:

```bash
NODE_ENV=production
PORT=3000
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

Save and exit (Ctrl+X, then Y, then Enter in nano)

### Step 6: Test the Application

```bash
# Start the server
npm start

# In another terminal/tab, test the health endpoint
curl http://localhost:3000/health
```

### Step 7: Set Up Process Manager (PM2)

To keep your app running even after closing SSH:

```bash
# Install PM2 globally
sudo npm install -g pm2

# Start application with PM2
pm2 start server.js --name ai-adcraft

# Save PM2 configuration
pm2 save

# Set PM2 to start on boot
pm2 startup
# (Follow the command it shows)

# Check status
pm2 status
pm2 logs ai-adcraft
```

### Step 8: Configure Nginx (Optional but Recommended)

For production, use Nginx as a reverse proxy:

#### Amazon Linux:
```bash
sudo yum install -y nginx
```

#### Ubuntu:
```bash
sudo apt install -y nginx
```

**Configure Nginx:**
```bash
sudo nano /etc/nginx/conf.d/adcraft.conf
```

Add this configuration:
```nginx
server {
    listen 80;
    server_name YOUR_EC2_PUBLIC_IP;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

**Start Nginx:**
```bash
sudo systemctl start nginx
sudo systemctl enable nginx
sudo systemctl status nginx
```

### Step 9: Access Your Application

Visit in your browser:
```
http://YOUR_EC2_PUBLIC_IP:3000
```

Or if using Nginx:
```
http://YOUR_EC2_PUBLIC_IP
```

## 🔒 Security Best Practices

1. **Never commit `.env` file** - It contains your API key
2. **Use IAM roles** instead of hardcoded credentials for AWS services
3. **Enable HTTPS** with Let's Encrypt SSL certificate
4. **Implement rate limiting** to prevent API abuse
5. **Keep dependencies updated** - Run `npm audit fix` regularly
6. **Use AWS Security Groups** to restrict access
7. **Monitor logs** - Check `pm2 logs` regularly

## 🎯 AWS Services Integration Options

### Amazon S3 (Image Storage)
Store uploaded images in S3 instead of memory:
```bash
npm install aws-sdk
```

### Amazon CloudWatch (Monitoring)
Monitor logs and metrics:
```bash
# Install CloudWatch agent
wget https://s3.amazonaws.com/amazoncloudwatch-agent/amazon_linux/amd64/latest/amazon-cloudwatch-agent.rpm
sudo rpm -U ./amazon-cloudwatch-agent.rpm
```

### Elastic Load Balancer (Scalability)
For high traffic, use ALB to distribute load across multiple EC2 instances

### Amazon RDS (Database)
Store generation history and analytics:
```bash
npm install pg  # For PostgreSQL
```

### AWS Lambda (Serverless Alternative)
For event-driven processing without managing servers

## 📊 Monitoring & Maintenance

### Check Application Status
```bash
pm2 status
pm2 logs ai-adcraft --lines 100
```

### View System Resources
```bash
htop  # Install: sudo yum install htop -y
df -h  # Disk space
free -h  # Memory usage
```

### Restart Application
```bash
pm2 restart ai-adcraft
```

### Update Application
```bash
cd ~/ai-adcraft-studio
git pull  # If using Git
npm install  # Install new dependencies
pm2 restart ai-adcraft
```

## 🐛 Troubleshooting

### Application won't start
```bash
# Check logs
pm2 logs ai-adcraft

# Check if port is in use
sudo lsof -i :3000

# Check environment variables
pm2 env ai-adcraft
```

### Can't access from browser
```bash
# Check Security Group allows port 3000/80
# Check if app is running
curl http://localhost:3000/health

# Check firewall (Amazon Linux)
sudo firewall-cmd --list-all
```

### Out of memory
```bash
# Check memory
free -h

# Increase swap space
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

## 💰 Cost Optimization

- **Use t3/t4g instances** for better price-performance
- **Enable detailed monitoring** for better insights
- **Use Auto Scaling** to handle traffic spikes
- **Set up billing alerts** in AWS Console
- **Stop instance when not needed** (development/testing)

## 🔄 CI/CD Pipeline (Optional)

Set up automated deployment with GitHub Actions:

```yaml
# .github/workflows/deploy.yml
name: Deploy to EC2

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Deploy to EC2
        env:
          PRIVATE_KEY: ${{ secrets.EC2_SSH_KEY }}
          HOST: ${{ secrets.EC2_HOST }}
        run: |
          echo "$PRIVATE_KEY" > private_key.pem
          chmod 600 private_key.pem
          scp -i private_key.pem -r ./* ec2-user@$HOST:~/ai-adcraft-studio/
          ssh -i private_key.pem ec2-user@$HOST 'cd ~/ai-adcraft-studio && npm install && pm2 restart ai-adcraft'
```

## 📚 API Documentation

### POST /api/generate
Generate ad copy from product image

**Request:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: `image` (file, max 10MB)

**Response:**
```json
{
  "success": true,
  "adCopy": "Product: Samsung Galaxy S24\n\n🌟 Unleash Innovation...",
  "metadata": {
    "fileSize": 2048576,
    "mimeType": "image/jpeg",
    "timestamp": "2025-11-29T10:30:00.000Z"
  }
}
```

### GET /health
Check server health

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-11-29T10:30:00.000Z",
  "uptime": 3600.5
}
```

## 🌟 Features

- ✅ Secure API key management
- ✅ Image upload with drag-and-drop
- ✅ Real-time ad copy generation
- ✅ Beautiful cosmic-themed UI
- ✅ Copy-to-clipboard functionality
- ✅ Mobile responsive design
- ✅ Health monitoring endpoint
- ✅ Error handling and validation
- ✅ Typewriter effect for output
- ✅ Celebration animations

## 📝 License

MIT License - Feel free to use for your projects!

## 🤝 Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## 📞 Support

For issues or questions:
- Check the troubleshooting section
- Review application logs: `pm2 logs ai-adcraft`
- Open an issue on GitHub

## 🎉 Enjoy Your EC2-Hosted AI AdCraft Studio!

Your application is now running securely on AWS EC2 with proper backend architecture! 🚀
