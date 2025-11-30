# Quick Start Guide - AI AdCraft Studio on EC2

## 🚀 30-Second Deployment

### 1. Launch EC2 Instance
```bash
Instance Type: t2.micro or t3.small
AMI: Amazon Linux 2023 or Ubuntu 22.04
Security Group: Open ports 22, 80, 3000
```

### 2. Connect and Deploy
```bash
# SSH into your EC2
ssh -i your-key.pem ec2-user@YOUR_EC2_IP

# Clone or upload project
# Then run setup script
cd ec2-adcraft
bash setup.sh

# Edit .env with your API key
nano .env
# Add: GEMINI_API_KEY=your_actual_key

# Restart app
pm2 restart ai-adcraft
```

### 3. Access Application
```
http://YOUR_EC2_PUBLIC_IP:3000
```

## 📋 Pre-Deployment Checklist

- [ ] AWS EC2 instance launched
- [ ] Security Group configured (ports 22, 80, 3000)
- [ ] SSH key pair downloaded (.pem file)
- [ ] Gemini API key obtained from Google AI Studio
- [ ] Project files uploaded to EC2

## 🔧 Common Commands

```bash
# Start application
pm2 start server.js --name ai-adcraft

# Stop application
pm2 stop ai-adcraft

# Restart application
pm2 restart ai-adcraft

# View logs
pm2 logs ai-adcraft

# Check status
pm2 status

# Monitor resources
pm2 monit
```

## 🌐 Access Points

| Endpoint | Description |
|----------|-------------|
| `http://YOUR_IP:3000` | Main application |
| `http://YOUR_IP:3000/health` | Health check API |
| `http://YOUR_IP:3000/api/generate` | Image-to-ad API (POST) |

## 🔒 Security Notes

1. Never commit `.env` file
2. Rotate API keys regularly
3. Use IAM roles for AWS services
4. Enable HTTPS with SSL certificate
5. Implement rate limiting
6. Monitor CloudWatch logs

## 💡 Tips

- Use `t3.small` for better performance
- Enable Auto Scaling for high traffic
- Set up CloudWatch alarms
- Use Elastic IP for static IP address
- Consider S3 for image storage
- Use RDS for storing generation history

## 📞 Support

Check `README.md` for detailed documentation and troubleshooting.
