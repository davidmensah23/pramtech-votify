#!/bin/bash

# PramTech Voting System - AWS EC2 Deployment Script
# This script helps deploy the voting system to an AWS EC2 instance

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to validate AWS CLI
check_aws_cli() {
    if ! command_exists aws; then
        print_error "AWS CLI is not installed. Please install it first."
        print_status "Visit: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html"
        exit 1
    fi
    
    if ! aws sts get-caller-identity >/dev/null 2>&1; then
        print_error "AWS CLI is not configured. Please run 'aws configure' first."
        exit 1
    fi
    
    print_success "AWS CLI is configured"
}

# Function to create production .env file
create_production_env() {
    print_status "Creating production environment configuration..."
    
    # Get EC2 public IP
    EC2_PUBLIC_IP=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo "localhost")
    
    cat > .env << EOF
# PramTech Voting System - Production Environment Variables
# Generated for AWS EC2 deployment

# Database Configuration
DATABASE_URL=oracle+cx_oracle://votify_user:SecurePassword123!@oracle:1521/XE
ORACLE_PWD=SecurePassword123!
ORACLE_CHARACTERSET=AL32UTF8

# Redis Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=votify_redis_password

# Application Secrets (CHANGE THESE IN PRODUCTION!)
SECRET_KEY=$(openssl rand -hex 32)
JWT_SECRET_KEY=$(openssl rand -hex 32)

# Flask Configuration
FLASK_ENV=production
FLASK_DEBUG=false

# Java Services Configuration
APP_JWT_SECRET=$(openssl rand -hex 32)
APP_SECURITY_ALLOWED_ORIGINS=http://${EC2_PUBLIC_IP},https://${EC2_PUBLIC_IP},http://localhost,http://localhost:3000

# Nginx Configuration
NGINX_HOST=${EC2_PUBLIC_IP}
NGINX_PORT=80

# AWS Specific Configuration
AWS_REGION=$(curl -s http://169.254.169.254/latest/meta-data/placement/region 2>/dev/null || echo "us-east-1")
EOF
    
    print_success "Created production .env file"
}

# Function to install Docker on Ubuntu
install_docker() {
    print_status "Installing Docker and Docker Compose..."
    
    # Update package index
    sudo apt-get update
    
    # Install prerequisites
    sudo apt-get install -y \
        apt-transport-https \
        ca-certificates \
        curl \
        gnupg \
        lsb-release
    
    # Add Docker's official GPG key
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
    
    # Add Docker repository
    echo \
        "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu \
        $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    # Install Docker Engine
    sudo apt-get update
    sudo apt-get install -y docker-ce docker-ce-cli containerd.io
    
    # Install Docker Compose
    sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
    
    # Add current user to docker group
    sudo usermod -aG docker $USER
    
    # Start and enable Docker
    sudo systemctl start docker
    sudo systemctl enable docker
    
    print_success "Docker and Docker Compose installed"
}

# Function to configure firewall
configure_firewall() {
    print_status "Configuring firewall..."
    
    # Allow SSH
    sudo ufw allow ssh
    
    # Allow HTTP and HTTPS
    sudo ufw allow 80
    sudo ufw allow 443
    
    # Allow application ports
    sudo ufw allow 5000
    sudo ufw allow 8081
    
    # Enable firewall
    echo "y" | sudo ufw enable
    
    print_success "Firewall configured"
}

# Function to create systemd service
create_systemd_service() {
    print_status "Creating systemd service for auto-startup..."
    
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
    
    # Reload systemd and enable service
    sudo systemctl daemon-reload
    sudo systemctl enable votify.service
    
    print_success "Systemd service created and enabled"
}

# Function to setup SSL certificate (optional)
setup_ssl() {
    print_status "Setting up SSL certificate with Let's Encrypt..."
    
    # Install certbot
    sudo apt-get update
    sudo apt-get install -y certbot python3-certbot-nginx
    
    # Get domain name (you'll need to set this)
    read -p "Enter your domain name (or press Enter to skip SSL setup): " DOMAIN_NAME
    
    if [ -n "$DOMAIN_NAME" ]; then
        # Stop nginx temporarily
        docker-compose stop nginx
        
        # Get certificate
        sudo certbot certonly --standalone -d $DOMAIN_NAME --non-interactive --agree-tos --email admin@$DOMAIN_NAME
        
        # Copy certificates to nginx ssl directory
        sudo mkdir -p nginx/ssl
        sudo cp /etc/letsencrypt/live/$DOMAIN_NAME/fullchain.pem nginx/ssl/
        sudo cp /etc/letsencrypt/live/$DOMAIN_NAME/privkey.pem nginx/ssl/
        sudo chown -R $USER:$USER nginx/ssl/
        
        # Restart nginx
        docker-compose up -d nginx
        
        print_success "SSL certificate installed for $DOMAIN_NAME"
    else
        print_warning "SSL setup skipped"
    fi
}

# Function to create monitoring script
create_monitoring_script() {
    print_status "Creating monitoring script..."
    
    cat > monitor.sh << 'EOF'
#!/bin/bash

# PramTech Voting System - Monitoring Script

echo "=== PramTech Voting System Status ==="
echo "Date: $(date)"
echo

# Check Docker containers
echo "Docker Containers:"
docker-compose ps
echo

# Check system resources
echo "System Resources:"
echo "CPU Usage: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)%"
echo "Memory Usage: $(free | grep Mem | awk '{printf("%.2f%%", $3/$2 * 100.0)}')"
echo "Disk Usage: $(df -h / | awk 'NR==2 {print $5}')"
echo

# Check service health
echo "Service Health:"
curl -f http://localhost/health >/dev/null 2>&1 && echo "✓ Nginx: OK" || echo "✗ Nginx: FAILED"
curl -f http://localhost:5000/health >/dev/null 2>&1 && echo "✓ Python API: OK" || echo "✗ Python API: FAILED"
curl -f http://localhost:8081/api/v2/actuator/health >/dev/null 2>&1 && echo "✓ Java Services: OK" || echo "✗ Java Services: FAILED"
echo

# Check logs for errors
echo "Recent Errors (last 10 lines):"
docker-compose logs --tail=10 | grep -i error || echo "No recent errors found"
EOF
    
    chmod +x monitor.sh
    print_success "Monitoring script created"
}

# Function to create backup script
create_backup_script() {
    print_status "Creating backup script..."
    
    cat > backup.sh << 'EOF'
#!/bin/bash

# PramTech Voting System - Backup Script

BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Creating backup in $BACKUP_DIR..."

# Backup database
echo "Backing up Oracle database..."
docker-compose exec -T oracle expdp votify_user/SecurePassword123!@XE \
    directory=DATA_PUMP_DIR \
    dumpfile=votify_backup_$(date +%Y%m%d_%H%M%S).dmp \
    schemas=votify_user || echo "Database backup failed"

# Backup application files
echo "Backing up application files..."
tar -czf "$BACKUP_DIR/app_backup.tar.gz" \
    --exclude=node_modules \
    --exclude=.git \
    --exclude=backups \
    . || echo "Application backup failed"

# Backup environment
cp .env "$BACKUP_DIR/"

echo "Backup completed: $BACKUP_DIR"
EOF
    
    chmod +x backup.sh
    print_success "Backup script created"
}

# Main deployment function
main() {
    print_status "Starting AWS EC2 deployment for PramTech Voting System..."
    
    # Check if running on EC2
    if ! curl -s http://169.254.169.254/latest/meta-data/instance-id >/dev/null 2>&1; then
        print_warning "This script is designed to run on an AWS EC2 instance"
        print_status "Some features may not work correctly on other systems"
    fi
    
    # Check if running as root
    if [ "$EUID" -eq 0 ]; then
        print_warning "Running as root. Consider running as a regular user."
    fi
    
    # Install Docker if not present
    if ! command_exists docker; then
        install_docker
        print_warning "Docker installed. Please log out and log back in for group changes to take effect."
        print_warning "Then run this script again."
        exit 0
    fi
    
    # Create production environment
    create_production_env
    
    # Configure firewall
    configure_firewall
    
    # Create necessary directories
    print_status "Creating necessary directories..."
    mkdir -p logs
    mkdir -p nginx/ssl
    mkdir -p database/backups
    mkdir -p backups
    
    # Set proper permissions
    chmod 755 logs
    chmod 755 nginx/ssl
    chmod 755 database/backups
    chmod 755 backups
    
    # Build and start services
    print_status "Building and starting services..."
    
    # Stop any existing containers
    docker-compose down --remove-orphans 2>/dev/null || true
    
    # Build images
    print_status "Building Docker images..."
    docker-compose build --no-cache
    
    if [ $? -ne 0 ]; then
        print_error "Failed to build Docker images"
        exit 1
    fi
    
    # Start services
    print_status "Starting services..."
    docker-compose up -d
    
    if [ $? -ne 0 ]; then
        print_error "Failed to start services"
        exit 1
    fi
    
    # Create systemd service for auto-startup
    create_systemd_service
    
    # Setup SSL (optional)
    setup_ssl
    
    # Create monitoring and backup scripts
    create_monitoring_script
    create_backup_script
    
    # Wait for services to be ready
    print_status "Waiting for services to be ready..."
    sleep 60
    
    # Display deployment information
    EC2_PUBLIC_IP=$(curl -s http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo "localhost")
    
    print_success "AWS EC2 deployment completed successfully!"
    echo
    print_status "Access Information:"
    echo "  Frontend: http://$EC2_PUBLIC_IP"
    echo "  Python API: http://$EC2_PUBLIC_IP:5000"
    echo "  Java Services: http://$EC2_PUBLIC_IP:8081/api/v2"
    echo
    print_status "Management Commands:"
    echo "  View logs: docker-compose logs -f"
    echo "  Stop services: docker-compose down"
    echo "  Restart services: docker-compose restart"
    echo "  Check status: ./monitor.sh"
    echo "  Create backup: ./backup.sh"
    echo "  Auto-startup: sudo systemctl status votify"
    echo
    print_warning "IMPORTANT: Change default passwords in production!"
    print_warning "Update the .env file with secure values."
    print_warning "Consider setting up a domain name and SSL certificate."
}

# Error handling
trap 'print_error "Deployment failed. Check the logs above for details."; exit 1' ERR

# Run main function
main "$@" 