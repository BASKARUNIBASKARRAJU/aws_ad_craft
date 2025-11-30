// AI AdCraft Studio - Frontend JavaScript (EC2 Version)
// Calls backend API instead of direct Gemini API

const els = {
  file: document.getElementById('file'),
  go: document.getElementById('go'),
  clear: document.getElementById('clear'),
  status: document.getElementById('status'),
  preview: document.getElementById('preview'),
  previewContainer: document.getElementById('previewContainer'),
  output: document.getElementById('output'),
  dropZone: document.getElementById('dropZone'),
  buttonText: document.getElementById('buttonText'),
  copyButton: document.getElementById('copyButton'),
  email: document.getElementById('email'),
  password: document.getElementById('password'),
  loginBtn: document.getElementById('loginBtn'),
  registerBtn: document.getElementById('registerBtn'),
  logoutBtn: document.getElementById('logoutBtn'),
  authStatus: document.getElementById('authStatus'),
  historyList: document.getElementById('historyList'),
  loginContainer: document.getElementById('loginContainer'),
  appContainer: document.getElementById('appContainer'),
  userInfo: document.getElementById('userInfo')
};

let selectedFile = null;
let isGenerating = false;
let isAuthenticated = false;

// Auth helper functions
async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function setAuthStatus(msg, type = '') {
  els.authStatus.textContent = msg || '';
  els.authStatus.className = `status ${type}`;
}

// Update UI based on auth state
function updateAuthUI(userEmail = null) {
  if (isAuthenticated) {
    // Hide login page, show app
    els.loginContainer.style.display = 'none';
    els.appContainer.style.display = 'block';
    if (userEmail) {
      els.userInfo.textContent = `✅ Logged in as: ${userEmail}`;
      els.userInfo.className = 'status success';
    }
  } else {
    // Show login page, hide app
    els.loginContainer.style.display = 'block';
    els.appContainer.style.display = 'none';
  }
}

// Check auth status on page load
async function checkAuthStatus() {
  try {
    const res = await fetch('/auth/status');
    const data = await res.json();
    isAuthenticated = data.authenticated;
    if (isAuthenticated) {
      // Get user email from session
      const userEmail = els.email.value || 'User';
      updateAuthUI(userEmail);
      loadHistory();
    } else {
      updateAuthUI();
    }
  } catch (e) {
    console.error('Auth check failed:', e);
    updateAuthUI();
  }
}

// Enhanced status management
function setStatus(msg, type = '') {
  els.status.textContent = msg || '';
  els.status.className = `status ${type}`;
  
  if (type === 'loading') {
    els.status.innerHTML = `<span class="spinner"></span>${msg}`;
  }
}

function setBusy(busy) {
  isGenerating = busy;
  els.go.disabled = busy || !selectedFile;
  
  if (busy) {
    els.buttonText.innerHTML = `<span class="spinner"></span>Generating...`;
    els.go.style.background = 'linear-gradient(135deg, #6b7280, #9ca3af)';
  } else {
    els.buttonText.textContent = '✨ Generate Ad Copy';
    els.go.style.background = '';
  }
}

// Enhanced drag and drop functionality
let dragCounter = 0;

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
  els.dropZone.addEventListener(eventName, preventDefaults, false);
  document.body.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
  e.preventDefault();
  e.stopPropagation();
}

['dragenter', 'dragover'].forEach(eventName => {
  els.dropZone.addEventListener(eventName, highlight, false);
});

['dragleave', 'drop'].forEach(eventName => {
  els.dropZone.addEventListener(eventName, unhighlight, false);
});

function highlight(e) {
  if (e.type === 'dragenter') dragCounter++;
  els.dropZone.classList.add('dragover');
}

function unhighlight(e) {
  if (e.type === 'dragleave') dragCounter--;
  if (dragCounter === 0) {
    els.dropZone.classList.remove('dragover');
  }
}

els.dropZone.addEventListener('drop', handleDrop, false);
els.dropZone.addEventListener('click', () => {
  els.file.click();
});

function handleDrop(e) {
  dragCounter = 0;
  els.dropZone.classList.remove('dragover');
  
  const dt = e.dataTransfer;
  const files = dt.files;
  
  if (files.length > 0) {
    els.file.files = files;
    handleFileSelect(files[0]);
  }
}

// Enhanced file handling
els.file.addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (f) {
    handleFileSelect(f);
  }
});

async function handleFileSelect(file) {
  selectedFile = null;
  els.previewContainer.style.display = 'none';
  els.output.value = '';
  setStatus('');

  if (!file) {
    setBusy(false);
    return;
  }

  // Validate file type
  if (!file.type.startsWith('image/')) {
    setStatus('❌ Please select a valid image file (JPG, PNG, GIF)', 'error');
    els.file.value = '';
    return;
  }

  // Validate file size (10MB limit)
  const maxSize = 10 * 1024 * 1024; // 10MB
  if (file.size > maxSize) {
    setStatus('❌ File size too large. Please select an image under 10MB', 'error');
    els.file.value = '';
    return;
  }

  try {
    setStatus('📂 Processing image...', 'loading');
    
    // Create preview
    const url = URL.createObjectURL(file);
    els.preview.src = url;
    els.previewContainer.style.display = 'block';

    selectedFile = file;
    setStatus('✅ Image loaded successfully! Ready to generate ad copy.', 'success');
    setBusy(false);

    // Add subtle animation to the generate button
    els.go.style.animation = 'pulse 2s infinite';
    setTimeout(() => {
      els.go.style.animation = '';
    }, 4000);

  } catch (error) {
    console.error('File processing error:', error);
    setStatus('❌ Error processing image. Please try again.', 'error');
    setBusy(false);
  }
}

// Enhanced clear functionality
els.clear.addEventListener('click', () => {
  // Smooth fade out animation
  const elementsToFade = [els.previewContainer, els.output];
  
  elementsToFade.forEach(el => {
    el.style.transition = 'opacity 0.3s ease';
    el.style.opacity = '0';
  });

  setTimeout(() => {
    els.file.value = '';
    els.preview.src = '';
    els.previewContainer.style.display = 'none';
    selectedFile = null;
    els.output.value = '';
    setStatus('');
    setBusy(false);
    els.dropZone.classList.remove('dragover');
    els.copyButton.classList.remove('visible');

    // Reset opacity
    elementsToFade.forEach(el => {
      el.style.opacity = '1';
    });
  }, 300);
});

// Auth event listeners
els.loginBtn.addEventListener('click', async () => {
  const email = els.email.value.trim();
  const password = els.password.value;
  
  if (!email || !password) {
    setAuthStatus('❌ Please enter email and password', 'error');
    return;
  }
  
  try {
    setAuthStatus('🔑 Logging in...', 'loading');
    await postJSON('/auth/login', { email, password });
    isAuthenticated = true;
    updateAuthUI(email);
    els.password.value = '';
    loadHistory();
  } catch (e) {
    setAuthStatus('❌ ' + e.message, 'error');
    isAuthenticated = false;
  }
});

els.registerBtn.addEventListener('click', async () => {
  const email = els.email.value.trim();
  const password = els.password.value;
  
  if (!email || !password) {
    setAuthStatus('❌ Please enter email and password', 'error');
    return;
  }
  
  if (password.length < 6) {
    setAuthStatus('❌ Password must be at least 6 characters', 'error');
    return;
  }
  
  try {
    setAuthStatus('📝 Registering...', 'loading');
    await postJSON('/auth/register', { email, password });
    isAuthenticated = true;
    updateAuthUI(email);
    els.password.value = '';
    loadHistory();
  } catch (e) {
    setAuthStatus('❌ ' + e.message, 'error');
    isAuthenticated = false;
  }
});

els.logoutBtn.addEventListener('click', async () => {
  try {
    await postJSON('/auth/logout', {});
    isAuthenticated = false;
    els.email.value = '';
    els.password.value = '';
    els.output.value = '';
    els.preview.src = '';
    els.previewContainer.style.display = 'none';
    selectedFile = null;
    els.historyList.innerHTML = '<div class="history-empty">Generate your first ad to see history</div>';
    setAuthStatus('ℹ️ Logged out successfully', 'success');
    updateAuthUI();
  } catch (e) {
    console.error('Logout error:', e);
  }
});

// History functions
function escapeHtml(s) {
  return (s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  }[c]));
}

async function loadHistory() {
  try {
    const res = await fetch('/api/history');
    if (!res.ok) {
      els.historyList.innerHTML = '<div class="history-empty">Login to see your history</div>';
      return;
    }
    
    const data = await res.json();
    
    if (!data.items || data.items.length === 0) {
      els.historyList.innerHTML = '<div class="history-empty">No history yet. Generate your first ad!</div>';
      return;
    }
    
    els.historyList.innerHTML = data.items.map(item => `
      <div class="history-item">
        <img src="${item.imageUrl}" alt="Product" class="history-thumb" />
        <div class="history-content">
          <div class="history-date">${new Date(item.createdAt).toLocaleString()}</div>
          <div class="history-text">${escapeHtml(item.adText)}</div>
        </div>
      </div>
    `).join('');
  } catch (e) {
    console.error('Failed to load history:', e);
  }
}

// Enhanced generation with backend API call
els.go.addEventListener('click', async () => {
  if (!selectedFile) {
    setStatus('📸 Please upload an image first!', 'error');
    return;
  }

  if (isGenerating) return; // Prevent double clicks

  try {
    setBusy(true);
    setStatus('🤖 AI is analyzing your image and crafting the perfect ad copy...', 'loading');
    els.output.value = '';

    // Add typing effect placeholder
    const loadingMessages = [
      'Uploading image to server...',
      'Analyzing product features...',
      'Understanding target audience...',
      'Crafting compelling headlines...',
      'Adding persuasive elements...',
      'Finalizing your ad copy...'
    ];

    let messageIndex = 0;
    const messageInterval = setInterval(() => {
      if (messageIndex < loadingMessages.length && isGenerating) {
        setStatus(`🤖 ${loadingMessages[messageIndex]}`, 'loading');
        messageIndex++;
      }
    }, 2000);

    // Create FormData to send file to backend
    const formData = new FormData();
    formData.append('image', selectedFile);

    // Call backend API
    const response = await fetch('/api/generate', {
      method: 'POST',
      body: formData
    });

    clearInterval(messageInterval);

    if (!response.ok) {
      if (response.status === 401) {
        setAuthStatus('❌ Please log in to generate ads', 'error');
        throw new Error('Please log in to generate and save history.');
      }
      const errorData = await response.json();
      throw new Error(errorData.error || `Server error: ${response.status}`);
    }

    const data = await response.json();
    
    if (data.success && data.adCopy) {
      // Typewriter effect for output
      await typewriterEffect(els.output, data.adCopy);
      setStatus('🎉 Ad copy generated successfully! Copy and use it for your marketing campaigns.', 'success');
      
      // Refresh history after successful generation
      if (isAuthenticated) {
        setTimeout(loadHistory, 500);
      }
    } else {
      throw new Error('Invalid response from server');
    }

  } catch (err) {
    console.error('Generation error:', err);
    els.output.value = '';
    
    let errorMessage = '❌ Oops! Something went wrong. ';
    if (err.message.includes('quota') || err.message.includes('limit') || err.message.includes('429')) {
      errorMessage += 'API quota exceeded. Please try again later.';
    } else if (err.message.includes('network') || err.message.includes('fetch')) {
      errorMessage += 'Network error. Please check your connection.';
    } else if (err.message) {
      errorMessage += err.message;
    } else {
      errorMessage += 'Please try again or contact support if the issue persists.';
    }
    
    setStatus(errorMessage, 'error');
  } finally {
    setBusy(false);
  }
});

// Enhanced typewriter effect for output
async function typewriterEffect(element, text) {
  element.value = '';
  const speed = 15; // milliseconds per character
  
  for (let i = 0; i < text.length; i++) {
    element.value += text[i];
    element.scrollTop = element.scrollHeight; // Auto scroll
    
    // Show copy button when we have some content
    if (i > 10) {
      toggleCopyButton();
    }
    
    await new Promise(resolve => setTimeout(resolve, speed));
  }
  
  // Ensure copy button is visible at the end
  toggleCopyButton();
  celebrateSuccess();
}

// Enhanced copy to clipboard functionality
async function copyToClipboard() {
  if (!els.output.value.trim()) return;
  
  try {
    await navigator.clipboard.writeText(els.output.value);
    
    // Update button appearance
    const copyIcon = els.copyButton.querySelector('.copy-icon');
    const copyText = els.copyButton.querySelector('.copy-text');
    
    copyIcon.textContent = '✅';
    copyText.textContent = 'Copied!';
    els.copyButton.classList.add('copied');
    
    // Show success animation
    els.copyButton.style.animation = 'successBounce 0.6s var(--animation-bounce)';
    
    setTimeout(() => {
      copyIcon.textContent = '📋';
      copyText.textContent = 'Copy';
      els.copyButton.classList.remove('copied');
      els.copyButton.style.animation = '';
    }, 2000);
    
  } catch (err) {
    console.error('Copy failed:', err);
    // Fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = els.output.value;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
  }
}

// Copy button event listener
els.copyButton.addEventListener('click', copyToClipboard);

// Show/hide copy button based on content
function toggleCopyButton() {
  if (els.output.value.trim()) {
    els.copyButton.classList.add('visible');
  } else {
    els.copyButton.classList.remove('visible');
  }
}

// Also listen to input events
els.output.addEventListener('input', toggleCopyButton);

// Keep the double-click functionality as backup
els.output.addEventListener('dblclick', copyToClipboard);

// Add helpful tooltips
els.output.title = 'Double-click to copy ad copy to clipboard';

// Initialize Floating Particles System
function createParticles() {
  const particlesContainer = document.getElementById('particles');
  const particleCount = window.innerWidth > 768 ? 50 : 25;
  
  for (let i = 0; i < particleCount; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDelay = Math.random() * 20 + 's';
    particle.style.animationDuration = (Math.random() * 10 + 10) + 's';
    particlesContainer.appendChild(particle);
  }
}

// Add keyboard shortcuts
document.addEventListener('keydown', (e) => {
  // Ctrl/Cmd + U to trigger file upload
  if ((e.ctrlKey || e.metaKey) && e.key === 'u') {
    e.preventDefault();
    els.file.click();
  }
  
  // Ctrl/Cmd + G to generate (if file is loaded)
  if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
    e.preventDefault();
    if (selectedFile && !isGenerating) {
      els.go.click();
    }
  }
  
  // Escape to clear
  if (e.key === 'Escape') {
    els.clear.click();
  }
});

// Dynamic welcome message with cosmic flair
const welcomeMessages = [
  '🌟 Welcome to the future of AI-powered advertising!',
  '✨ Ready to transform your images into marketing magic?',
  '🚀 Upload an image and watch AI create compelling ad copy!',
  '💎 Experience the power of next-generation copywriting!',
  '🎨 Turn your product photos into persuasive advertisements!'
];

let messageIndex = 0;
const showWelcomeMessage = () => {
  if (!selectedFile && !isGenerating) {
    setStatus(welcomeMessages[messageIndex], 'success');
    messageIndex = (messageIndex + 1) % welcomeMessages.length;
  }
};

// Enhanced micro-interactions with cosmic effects
const panels = document.querySelectorAll('.panel');
panels.forEach((panel, index) => {
  panel.addEventListener('mouseenter', () => {
    panel.style.transform = 'translateY(-8px) scale(1.02)';
    panel.style.filter = 'brightness(1.1) saturate(1.2)';
    
    // Add ripple effect
    const ripple = document.createElement('div');
    ripple.style.position = 'absolute';
    ripple.style.width = '100%';
    ripple.style.height = '100%';
    ripple.style.top = '0';
    ripple.style.left = '0';
    ripple.style.background = 'radial-gradient(circle, rgba(0,212,255,0.1) 0%, transparent 70%)';
    ripple.style.borderRadius = '32px';
    ripple.style.opacity = '0';
    ripple.style.transition = 'opacity 0.5s ease';
    ripple.style.pointerEvents = 'none';
    panel.appendChild(ripple);
    
    setTimeout(() => ripple.style.opacity = '1', 10);
    setTimeout(() => {
      if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
    }, 500);
  });
  
  panel.addEventListener('mouseleave', () => {
    panel.style.transform = 'translateY(0) scale(1)';
    panel.style.filter = 'brightness(1) saturate(1)';
  });
});

// Add success celebration when ad copy is generated
function celebrateSuccess() {
  // Create confetti effect
  for (let i = 0; i < 20; i++) {
    const confetti = document.createElement('div');
    confetti.style.position = 'fixed';
    confetti.style.left = Math.random() * 100 + '%';
    confetti.style.top = '-10px';
    confetti.style.width = '10px';
    confetti.style.height = '10px';
    confetti.style.backgroundColor = ['#00d4ff', '#f472b6', '#8b5cf6', '#10b981'][Math.floor(Math.random() * 4)];
    confetti.style.pointerEvents = 'none';
    confetti.style.borderRadius = '50%';
    confetti.style.zIndex = '1000';
    confetti.style.animation = `confettiFall ${Math.random() * 3 + 2}s linear forwards`;
    document.body.appendChild(confetti);
    
    setTimeout(() => {
      if (confetti.parentNode) confetti.parentNode.removeChild(confetti);
    }, 5000);
  }
  
  // Add confetti animation
  const confettiKeyframes = `
    @keyframes confettiFall {
      0% {
        transform: translateY(-100vh) rotate(0deg);
        opacity: 1;
      }
      100% {
        transform: translateY(100vh) rotate(720deg);
        opacity: 0;
      }
    }
  `;
  
  if (!document.getElementById('confetti-style')) {
    const confettiStyle = document.createElement('style');
    confettiStyle.id = 'confetti-style';
    confettiStyle.textContent = confettiKeyframes;
    document.head.appendChild(confettiStyle);
  }
}

// Performance optimization for particles on scroll
let ticking = false;
function updateParticles() {
  const particles = document.querySelectorAll('.particle');
  const scrollY = window.scrollY;
  
  particles.forEach((particle, index) => {
    const speed = (index % 3 + 1) * 0.5;
    particle.style.transform = `translateY(${scrollY * speed}px)`;
  });
  
  ticking = false;
}

window.addEventListener('scroll', () => {
  if (!ticking) {
    requestAnimationFrame(updateParticles);
    ticking = true;
  }
});

// Easter egg: Konami code for special effects
let konamiCode = [];
const konamiSequence = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];

document.addEventListener('keydown', (e) => {
  konamiCode.push(e.code);
  if (konamiCode.length > konamiSequence.length) {
    konamiCode.shift();
  }
  
  if (konamiCode.join('') === konamiSequence.join('')) {
    // Activate rainbow mode
    document.body.style.animation = 'rainbowShift 2s infinite';
    setStatus('🎉 RAINBOW MODE ACTIVATED! You found the easter egg!', 'success');
    
    setTimeout(() => {
      document.body.style.animation = '';
    }, 10000);
    
    konamiCode = [];
  }
});

// Add rainbow animation for easter egg
const rainbowKeyframes = `
  @keyframes rainbowShift {
    0% { filter: hue-rotate(0deg); }
    25% { filter: hue-rotate(90deg); }
    50% { filter: hue-rotate(180deg); }
    75% { filter: hue-rotate(270deg); }
    100% { filter: hue-rotate(360deg); }
  }
`;

const style = document.createElement('style');
style.textContent = rainbowKeyframes;
document.head.appendChild(style);

// Initialize
createParticles();
setStatus('');
setBusy(false);
checkAuthStatus();

// Show rotating welcome messages
setTimeout(showWelcomeMessage, 2000);
setInterval(showWelcomeMessage, 8000);
