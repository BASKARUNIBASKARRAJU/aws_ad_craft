#!/bin/bash

# AI AdCraft Studio - EC2 Setup Script
# This script automates the setup process on a fresh EC2 instance

set -e  # Exit on error

echo "=================================================="
echo "  AI AdCraft Studio - EC2 Setup Script"
echo "=================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Detect OS
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$ID
else
    echo -e "${RED}Cannot detect OS${NC}"
    exit 1
fi

echo -e "${GREEN}✓${NC} Detected OS: $OS"
echo ""

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Update system
echo "📦 Updating system packages..."
if [ "$OS" = "amzn" ] || [ "$OS" = "rhel" ]; then
    sudo yum update -y >/dev/null 2>&1
elif [ "$OS" = "ubuntu" ]; then
    sudo apt update && sudo apt upgrade -y >/dev/null 2>&1
fi
echo -e "${GREEN}✓${NC} System updated"
echo ""

# Install Node.js if not present
if ! command_exists node; then
    echo "📦 Installing Node.js 18.x..."
    if [ "$OS" = "amzn" ] || [ "$OS" = "rhel" ]; then
        curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash - >/dev/null 2>&1
        sudo yum install -y nodejs >/dev/null 2>&1
    elif [ "$OS" = "ubuntu" ]; then
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash - >/dev/null 2>&1
        sudo apt install -y nodejs >/dev/null 2>&1
    fi
    echo -e "${GREEN}✓${NC} Node.js installed: $(node --version)"
else
    echo -e "${GREEN}✓${NC} Node.js already installed: $(node --version)"
fi
echo ""

# Install npm dependencies
if [ -f "package.json" ]; then
    echo "📦 Installing npm dependencies..."
    npm install >/dev/null 2>&1
    echo -e "${GREEN}✓${NC} Dependencies installed"
else
    echo -e "${RED}✗${NC} package.json not found!"
    exit 1
fi
echo ""

# Set up environment file
if [ ! -f ".env" ]; then
    echo "⚙️  Setting up environment configuration..."
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo -e "${YELLOW}⚠${NC}  Please edit .env file and add your GEMINI_API_KEY"
        echo "   Run: nano .env"
    else
        echo "NODE_ENV=production" > .env
        echo "PORT=3000" >> .env
        echo "GEMINI_API_KEY=YOUR_KEY_HERE" >> .env
        echo -e "${YELLOW}⚠${NC}  Created .env file - please add your GEMINI_API_KEY"
    fi
else
    echo -e "${GREEN}✓${NC} .env file exists"
fi
echo ""

# Install PM2 if not present
if ! command_exists pm2; then
    echo "📦 Installing PM2 process manager..."
    sudo npm install -g pm2 >/dev/null 2>&1
    echo -e "${GREEN}✓${NC} PM2 installed"
else
    echo -e "${GREEN}✓${NC} PM2 already installed"
fi
echo ""

# Optional: Install Nginx
read -p "Do you want to install Nginx as reverse proxy? (y/N): " install_nginx
if [[ "$install_nginx" =~ ^[Yy]$ ]]; then
    if ! command_exists nginx; then
        echo "📦 Installing Nginx..."
        if [ "$OS" = "amzn" ] || [ "$OS" = "rhel" ]; then
            sudo yum install -y nginx >/dev/null 2>&1
        elif [ "$OS" = "ubuntu" ]; then
            sudo apt install -y nginx >/dev/null 2>&1
        fi
        echo -e "${GREEN}✓${NC} Nginx installed"
        
        # Create Nginx config
        echo "⚙️  Configuring Nginx..."
        sudo tee /etc/nginx/conf.d/adcraft.conf > /dev/null <<EOF
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }
}
EOF
        
        sudo systemctl enable nginx >/dev/null 2>&1
        sudo systemctl start nginx >/dev/null 2>&1
        echo -e "${GREEN}✓${NC} Nginx configured and started"
    else
        echo -e "${GREEN}✓${NC} Nginx already installed"
    fi
fi
echo ""

# Test the application
echo "🧪 Testing application..."
if node server.js & >/dev/null 2>&1; then
    APP_PID=$!
    sleep 3
    
    if curl -s http://localhost:3000/health >/dev/null 2>&1; then
        echo -e "${GREEN}✓${NC} Application is working!"
        kill $APP_PID 2>/dev/null
    else
        echo -e "${RED}✗${NC} Application health check failed"
        kill $APP_PID 2>/dev/null
    fi
fi
echo ""

# Start with PM2
read -p "Do you want to start the application with PM2 now? (Y/n): " start_pm2
if [[ ! "$start_pm2" =~ ^[Nn]$ ]]; then
    echo "🚀 Starting application with PM2..."
    pm2 stop ai-adcraft 2>/dev/null || true
    pm2 delete ai-adcraft 2>/dev/null || true
    pm2 start server.js --name ai-adcraft
    pm2 save >/dev/null 2>&1
    
    echo -e "${GREEN}✓${NC} Application started with PM2"
    echo ""
    pm2 status
    echo ""
fi

# Setup PM2 startup
read -p "Do you want PM2 to start on system boot? (Y/n): " setup_startup
if [[ ! "$setup_startup" =~ ^[Nn]$ ]]; then
    echo "⚙️  Setting up PM2 startup..."
    pm2 startup | grep sudo | bash >/dev/null 2>&1
    pm2 save >/dev/null 2>&1
    echo -e "${GREEN}✓${NC} PM2 startup configured"
fi
echo ""

# Get EC2 public IP
if command_exists ec2-metadata; then
    PUBLIC_IP=$(ec2-metadata --public-ipv4 | cut -d " " -f 2)
elif command_exists curl; then
    PUBLIC_IP=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo "UNKNOWN")
fi

echo "=================================================="
echo "  🎉 Setup Complete!"
echo "=================================================="
echo ""
echo -e "${GREEN}Next Steps:${NC}"
echo "1. Edit your .env file with your Gemini API key:"
echo "   nano .env"
echo ""
echo "2. Restart the application:"
echo "   pm2 restart ai-adcraft"
echo ""
echo "3. Access your application:"
if [ "$install_nginx" = "y" ] || [ "$install_nginx" = "Y" ]; then
    echo "   http://$PUBLIC_IP"
else
    echo "   http://$PUBLIC_IP:3000"
fi
echo ""
echo "4. Monitor logs:"
echo "   pm2 logs ai-adcraft"
echo ""
echo "5. Check status:"
echo "   pm2 status"
echo ""
echo -e "${YELLOW}Important:${NC} Make sure your EC2 Security Group allows:"
echo "   - Port 22 (SSH)"
if [ "$install_nginx" = "y" ] || [ "$install_nginx" = "Y" ]; then
    echo "   - Port 80 (HTTP)"
else
    echo "   - Port 3000 (Application)"
fi
echo ""
echo "=================================================="
