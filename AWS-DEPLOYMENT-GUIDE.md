# AWS EC2 Deployment Guide for PramTech Voting System

This guide will help you deploy your PramTech Voting System to an AWS EC2 instance.

## Prerequisites

1. **AWS Account**: You need an active AWS account
2. **AWS CLI** (optional): For advanced management
3. **Domain Name** (optional): For SSL certificate setup
4. **SSH Key Pair**: For connecting to your EC2 instance

## Step 1: Launch an EC2 Instance

### 1.1 Choose the Right Instance Type

For the PramTech Voting System, we recommend:

- **Minimum**: t3.medium (2 vCPU, 4 GB RAM)
- **Recommended**: t3.large (2 vCPU, 8 GB RAM)
- **Production**: t3.xlarge (4 vCPU, 16 GB RAM)

### 1.2 Launch Steps

1. **Go to EC2 Console**
   - Log into AWS Console
   - Navigate to EC2 service

2. **Launch Instance**
   - Click "Launch Instance"
   - Choose "Quick Start" tab
   - Select "Ubuntu Server 22.04 LTS"

3. **Configure Instance**
   - Instance Type: t3.large (recommended)
   - Network Settings: 
     - Allow HTTP (port 80)
     - Allow HTTPS (port 443)
     - Allow SSH (port 22)
   - Storage: At least 20 GB (recommended 50 GB)

4. **Security Group Configuration**
   ```
   Type        Protocol    Port Range    Source
   SSH         TCP         22            Your IP
   HTTP        TCP         80            0.0.0.0/0
   HTTPS       TCP         443           0.0.0.0/0
   Custom      TCP         5000          0.0.0.0/0
   Custom      TCP         8081          0.0.0.0/0
   ```

5. **Key Pair**
   - Create a new key pair or use existing
   - Download the .pem file securely

## Step 2: Connect to Your EC2 Instance

### 2.1 SSH Connection

```bash
# Replace with your key file and instance details
ssh -i "your-key.pem" ubuntu@your-ec2-public-ip
```

### 2.2 Update System

```bash
sudo apt update && sudo apt upgrade -y
```

## Step 3: Deploy the Application

### 3.1 Clone Your Repository

```bash
# Install git if not present
sudo apt install git -y

# Clone your repository
git clone https://github.com/yourusername/pramtechvotify.git
cd pramtechvotify
```

### 3.2 Run the AWS Deployment Script

```bash
# Make the script executable
chmod +x aws-deploy.sh

# Run the deployment script
./aws-deploy.sh
```

The script will:
- Install Docker and Docker Compose
- Configure firewall rules
- Create production environment files
- Build and start all services
- Set up auto-startup service
- Create monitoring and backup scripts

## Step 4: Verify Deployment

### 4.1 Check Service Status

```bash
# Check if all containers are running
docker-compose ps

# Check service health
./monitor.sh
```

### 4.2 Access Your Application

Your application will be available at:
- **Frontend**: `http://your-ec2-public-ip`
- **Python API**: `http://your-ec2-public-ip:5000`
- **Java Services**: `http://your-ec2-public-ip:8081/api/v2`

## Step 5: Domain and SSL Setup (Optional)

### 5.1 Point Domain to EC2

1. **Get your EC2 public IP**
   ```bash
   curl http://169.254.169.254/latest/meta-data/public-ipv4
   ```

2. **Update DNS Records**
   - Go to your domain registrar's DNS settings
   - Add an A record pointing to your EC2 public IP

### 5.2 SSL Certificate Setup

The deployment script will prompt you for SSL setup. If you skipped it:

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx -y

# Get certificate
sudo certbot certonly --standalone -d yourdomain.com

# Copy certificates
sudo mkdir -p nginx/ssl
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem nginx/ssl/
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem nginx/ssl/
sudo chown -R ubuntu:ubuntu nginx/ssl/

# Restart nginx
docker-compose restart nginx
```

## Step 6: Production Security

### 6.1 Update Default Passwords

**IMPORTANT**: Change all default passwords in the `.env` file:

```bash
# Edit the environment file
nano .env

# Change these values:
# - SECRET_KEY
# - JWT_SECRET_KEY
# - APP_JWT_SECRET
# - ORACLE_PWD
# - REDIS_PASSWORD
```

### 6.2 Database Security

```bash
# Connect to Oracle database
docker-compose exec oracle sqlplus system/SecurePassword123!@XE

# Change system password
ALTER USER system IDENTIFIED BY "YourNewSecurePassword123!";

# Change votify_user password
ALTER USER votify_user IDENTIFIED BY "YourNewSecurePassword123!";
```

### 6.3 Firewall Hardening

```bash
# Remove unnecessary port access
sudo ufw deny 5000
sudo ufw deny 8081

# Only allow specific IPs if needed
sudo ufw allow from your-ip-address to any port 22
```

## Step 7: Monitoring and Maintenance

### 7.1 Regular Monitoring

```bash
# Check system status
./monitor.sh

# View logs
docker-compose logs -f

# Check resource usage
htop
```

### 7.2 Backup Strategy

```bash
# Create manual backup
./backup.sh

# Set up automated backups (add to crontab)
crontab -e

# Add this line for daily backups at 2 AM
0 2 * * * /home/ubuntu/pramtechvotify/backup.sh
```

### 7.3 Updates and Maintenance

```bash
# Update application
git pull
docker-compose down
docker-compose build --no-cache
docker-compose up -d

# Update system packages
sudo apt update && sudo apt upgrade -y
```

## Step 8: Troubleshooting

### 8.1 Common Issues

**Services not starting:**
```bash
# Check logs
docker-compose logs

# Check disk space
df -h

# Check memory
free -h
```

**Port conflicts:**
```bash
# Check what's using ports
sudo netstat -tulpn | grep :80
sudo netstat -tulpn | grep :443
```

**Database connection issues:**
```bash
# Check Oracle status
docker-compose exec oracle sqlplus system/SecurePassword123!@XE

# Check Redis
docker-compose exec redis redis-cli ping
```

### 8.2 Performance Optimization

**For high traffic:**
- Upgrade to larger instance type
- Add load balancer
- Use RDS for database
- Use ElastiCache for Redis

**Memory optimization:**
```bash
# Check memory usage
docker stats

# Optimize Java heap size in docker-compose.yml
environment:
  - JAVA_OPTS=-Xmx2g -Xms1g
```

## Step 9: Cost Optimization

### 9.1 Instance Types

- **Development**: t3.micro (free tier eligible)
- **Testing**: t3.small
- **Production**: t3.large or t3.xlarge

### 9.2 Reserved Instances

For production, consider Reserved Instances for cost savings.

### 9.3 Auto Scaling

Set up CloudWatch alarms and auto-scaling groups for production workloads.

## Step 10: Advanced Configuration

### 10.1 Load Balancer Setup

```bash
# Create Application Load Balancer
# Point to your EC2 instance
# Configure health checks
# Set up SSL termination
```

### 10.2 RDS Database Migration

```bash
# Create RDS Oracle instance
# Export data from container Oracle
# Import to RDS
# Update connection strings
```

### 10.3 CloudWatch Monitoring

```bash
# Install CloudWatch agent
sudo apt install amazon-cloudwatch-agent

# Configure monitoring
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-config-wizard
```

## Support and Resources

- **AWS Documentation**: https://docs.aws.amazon.com/
- **Docker Documentation**: https://docs.docker.com/
- **Oracle Database**: https://docs.oracle.com/
- **Nginx Documentation**: https://nginx.org/en/docs/

## Security Checklist

- [ ] Changed all default passwords
- [ ] Configured firewall rules
- [ ] Set up SSL certificate
- [ ] Enabled automatic security updates
- [ ] Configured backup strategy
- [ ] Set up monitoring
- [ ] Documented access procedures
- [ ] Tested disaster recovery

## Next Steps

1. **Monitor** your application for the first few days
2. **Set up** automated backups
3. **Configure** monitoring alerts
4. **Test** your disaster recovery procedures
5. **Document** your deployment for team members

Your PramTech Voting System is now successfully deployed on AWS EC2! 