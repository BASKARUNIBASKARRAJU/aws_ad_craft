# EC2 Deployment Checklist

## Pre-Deployment (Local Machine)

- [ ] Get Gemini API key from Google AI Studio
- [ ] Review and test code locally (optional)
- [ ] Prepare EC2 key pair (.pem file)
- [ ] Zip project files or prepare Git repository

## AWS Configuration

- [ ] Create/Select AWS Account
- [ ] Go to EC2 Console
- [ ] Click "Launch Instance"
- [ ] Choose Instance:
  - [ ] Name: `ai-adcraft-studio`
  - [ ] AMI: Amazon Linux 2023 or Ubuntu 22.04
  - [ ] Instance Type: t2.micro (free tier) or t3.small (recommended)
  - [ ] Create/Select Key Pair
- [ ] Configure Security Group:
  - [ ] SSH (22) - Your IP
  - [ ] HTTP (80) - Anywhere (0.0.0.0/0)
  - [ ] Custom TCP (3000) - Anywhere (0.0.0.0/0)
- [ ] Launch Instance
- [ ] Note Public IP Address

## Initial EC2 Setup

- [ ] Connect via SSH:
  ```bash
  chmod 400 your-key.pem
  ssh -i your-key.pem ec2-user@YOUR_EC2_IP
  ```

- [ ] Update system packages
- [ ] Install Node.js 18.x
- [ ] Create application directory

## Application Deployment

- [ ] Upload project files to EC2:
  ```bash
  scp -i your-key.pem -r ec2-adcraft/* ec2-user@YOUR_IP:~/ai-adcraft-studio/
  ```

- [ ] Run setup script:
  ```bash
  cd ~/ai-adcraft-studio
  bash setup.sh
  ```

- [ ] Configure environment:
  ```bash
  nano .env
  # Add GEMINI_API_KEY=your_actual_key
  ```

- [ ] Start application:
  ```bash
  pm2 start server.js --name ai-adcraft
  pm2 save
  pm2 startup
  ```

## Testing

- [ ] Test health endpoint:
  ```bash
  curl http://localhost:3000/health
  ```

- [ ] Access from browser:
  ```
  http://YOUR_EC2_IP:3000
  ```

- [ ] Upload test image
- [ ] Generate ad copy
- [ ] Verify output

## Optional Enhancements

- [ ] Install and configure Nginx
- [ ] Set up SSL certificate with Let's Encrypt
- [ ] Configure CloudWatch monitoring
- [ ] Set up Auto Scaling
- [ ] Create AMI snapshot
- [ ] Configure Elastic IP
- [ ] Set up S3 for image storage
- [ ] Configure RDS for data persistence
- [ ] Implement rate limiting
- [ ] Set up CI/CD pipeline

## Post-Deployment

- [ ] Monitor PM2 status: `pm2 status`
- [ ] Check logs: `pm2 logs ai-adcraft`
- [ ] Verify health endpoint
- [ ] Test all features
- [ ] Set up AWS billing alerts
- [ ] Document custom configurations
- [ ] Share access URL with team

## Maintenance Schedule

### Daily
- [ ] Check PM2 status
- [ ] Review error logs

### Weekly
- [ ] Update dependencies: `npm audit fix`
- [ ] Review CloudWatch metrics
- [ ] Check disk space: `df -h`

### Monthly
- [ ] Security updates: `sudo yum update -y`
- [ ] Rotate API keys
- [ ] Review and optimize costs
- [ ] Backup configurations

## Troubleshooting Checklist

If application doesn't work:

- [ ] Check PM2 status: `pm2 status`
- [ ] View logs: `pm2 logs ai-adcraft --lines 50`
- [ ] Verify .env file exists and has API key
- [ ] Check Security Group allows required ports
- [ ] Verify Node.js is installed: `node --version`
- [ ] Test health endpoint: `curl http://localhost:3000/health`
- [ ] Check if port 3000 is in use: `sudo lsof -i :3000`
- [ ] Restart application: `pm2 restart ai-adcraft`
- [ ] Check system resources: `free -h` and `df -h`

## Emergency Contacts

- AWS Support: https://console.aws.amazon.com/support
- Gemini API Support: https://ai.google.dev/support
- Project Repository: [Add your repo URL]

## Notes

Date Deployed: _____________
EC2 Instance ID: _____________
Public IP: _____________
Elastic IP (if any): _____________
Additional Notes:
_______________________________
_______________________________
_______________________________
