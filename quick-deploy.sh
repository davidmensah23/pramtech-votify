#!/bin/bash

# PramTech Voting System - Quick Deploy Script for AWS EC2
# This is a simplified version for quick deployment

set -e

echo "🚀 PramTech Voting System - Quick Deploy"
echo "========================================"

# Check if running on EC2
if curl -s http://169.254.169.254/latest/meta-data/instance-id >/dev/null 2>&1; then
    echo "✅ Running on AWS EC2"
    EC2_PUBLIC_IP=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4)
else
    echo "⚠️  Not running on EC2 - some features may not work"
    EC2_PUBLIC_IP="localhost"
fi

# Install Docker if not present
if ! command -v docker >/dev/null 2>&1; then
    echo "📦 Installing Docker..."
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    sudo usermod -aG docker $USER
    rm get-docker.sh
    echo "✅ Docker installed. Please log out and log back in, then run this script again."
    exit 0
fi

# Install Docker Compose if not present
if ! command -v docker-compose >/dev/null 2>&1; then
    echo "📦 Installing Docker Compose..."
    sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
fi

# Create production .env file
echo "⚙️  Creating production configuration..."
cat > .env << EOF
# PramTech Voting System - Production Environment
DATABASE_URL=oracle+cx_oracle://votify_user:SecurePassword123!@oracle:1521/XE
ORACLE_PWD=SecurePassword123!
ORACLE_CHARACTERSET=AL32UTF8
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=votify_redis_password
SECRET_KEY=$(openssl rand -hex 32)
JWT_SECRET_KEY=$(openssl rand -hex 32)
FLASK_ENV=production
FLASK_DEBUG=false
APP_JWT_SECRET=$(openssl rand -hex 32)
APP_SECURITY_ALLOWED_ORIGINS=http://${EC2_PUBLIC_IP},https://${EC2_PUBLIC_IP},http://localhost,http://localhost:3000
NGINX_HOST=${EC2_PUBLIC_IP}
NGINX_PORT=80
EOF

# Create directories
echo "📁 Creating directories..."
mkdir -p logs nginx/ssl database/backups backups

# Configure firewall
echo "🔥 Configuring firewall..."
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
echo "y" | sudo ufw enable

# Build and start services
echo "🔨 Building and starting services..."
docker-compose down --remove-orphans 2>/dev/null || true
docker-compose build --no-cache
docker-compose up -d

# Create systemd service for auto-startup
echo "🔄 Setting up auto-startup..."
sudo tee /etc/systemd/system/votify.service > /dev/null << EOF
[Unit]
Description=PramTech Voting System
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$(pwd)
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable votify.service

# Create monitoring script
echo "📊 Creating monitoring script..."
cat > monitor.sh << 'EOF'
#!/bin/bash
echo "=== PramTech Voting System Status ==="
echo "Date: $(date)"
echo
echo "Docker Containers:"
docker-compose ps
echo
echo "Service Health:"
curl -f http://localhost/health >/dev/null 2>&1 && echo "✓ Nginx: OK" || echo "✗ Nginx: FAILED"
curl -f http://localhost:5000/health >/dev/null 2>&1 && echo "✓ Python API: OK" || echo "✗ Python API: FAILED"
curl -f http://localhost:8081/api/v2/actuator/health >/dev/null 2>&1 && echo "✓ Java Services: OK" || echo "✗ Java Services: FAILED"
EOF

chmod +x monitor.sh

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 60

# Display results
echo
echo "🎉 Deployment completed successfully!"
echo
echo "📱 Access Information:"
echo "  Frontend: http://$EC2_PUBLIC_IP"
echo "  Python API: http://$EC2_PUBLIC_IP:5000"
echo "  Java Services: http://$EC2_PUBLIC_IP:8081/api/v2"
echo
echo "🔧 Management Commands:"
echo "  Check status: ./monitor.sh"
echo "  View logs: docker-compose logs -f"
echo "  Stop services: docker-compose down"
echo "  Restart services: docker-compose restart"
echo
echo "⚠️  IMPORTANT:"
echo "  - Change default passwords in .env file"
echo "  - Consider setting up SSL certificate"
echo "  - Monitor system resources"
echo
echo "📚 For detailed instructions, see AWS-DEPLOYMENT-GUIDE.md" 