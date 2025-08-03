#!/bin/bash

# PramTech Voting System - AWS EC2 Deployment Script (MySQL Version)
# This script deploys the voting system to AWS EC2 with MySQL database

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

# Function to get EC2 metadata
get_ec2_metadata() {
    local metadata_key=$1
    curl -s http://169.254.169.254/latest/meta-data/$metadata_key 2>/dev/null || echo ""
}

# Function to wait for service to be ready
wait_for_service() {
    local service=$1
    local url=$2
    local max_attempts=30
    local attempt=1
    
    print_status "Waiting for $service to be ready..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$url" >/dev/null 2>&1; then
            print_success "$service is ready!"
            return 0
        fi
        
        print_status "Attempt $attempt/$max_attempts - $service not ready yet..."
        sleep 10
        attempt=$((attempt + 1))
    done
    
    print_error "$service failed to start within expected time"
    return 1
}

# Main deployment function
main() {
    print_status "Starting PramTech Voting System deployment to AWS EC2 (MySQL Version)..."
    
    # Check if running on EC2
    if ! get_ec2_metadata "instance-id" >/dev/null 2>&1; then
        print_warning "Not running on EC2. Some features may not work correctly."
    fi
    
    # Get EC2 metadata
    INSTANCE_ID=$(get_ec2_metadata "instance-id")
    INSTANCE_TYPE=$(get_ec2_metadata "instance-type")
    AVAILABILITY_ZONE=$(get_ec2_metadata "placement/availability-zone")
    REGION=$(echo $AVAILABILITY_ZONE | sed 's/.$//')
    PRIVATE_IP=$(get_ec2_metadata "local-ipv4")
    PUBLIC_IP=$(get_ec2_metadata "public-ipv4")
    
    print_status "EC2 Instance Information:"
    echo "  Instance ID: $INSTANCE_ID"
    echo "  Instance Type: $INSTANCE_TYPE"
    echo "  Region: $REGION"
    echo "  Private IP: $PRIVATE_IP"
    echo "  Public IP: $PUBLIC_IP"
    echo
    
    # Check AWS CLI
    print_status "Checking AWS CLI installation..."
    if ! command_exists aws; then
        print_status "Installing AWS CLI..."
        curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
        unzip awscliv2.zip
        sudo ./aws/install
        rm -rf aws awscliv2.zip
        print_success "AWS CLI installed"
    else
        print_success "AWS CLI is already installed"
    fi
    
    # Check Docker installation
    print_status "Checking Docker installation..."
    if ! command_exists docker; then
        print_status "Installing Docker..."
        curl -fsSL https://get.docker.com -o get-docker.sh
        sh get-docker.sh
        sudo usermod -aG docker $USER
        rm get-docker.sh
        print_success "Docker installed"
    else
        print_success "Docker is already installed"
    fi
    
    if ! command_exists docker-compose; then
        print_status "Installing Docker Compose..."
        sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
        sudo chmod +x /usr/local/bin/docker-compose
        print_success "Docker Compose installed"
    else
        print_success "Docker Compose is already installed"
    fi
    
    # Start Docker daemon
    print_status "Starting Docker daemon..."
    sudo systemctl start docker
    sudo systemctl enable docker
    print_success "Docker daemon started"
    
    # Configure firewall
    print_status "Configuring firewall..."
    sudo ufw --force enable
    sudo ufw allow ssh
    sudo ufw allow 80/tcp
    sudo ufw allow 443/tcp
    sudo ufw allow 3306/tcp  # MySQL
    sudo ufw allow 6379/tcp  # Redis
    print_success "Firewall configured"
    
    # Create environment file
    print_status "Creating environment configuration..."
    cat > .env << EOF
# PramTech Voting System Environment Variables (MySQL Version)
# Database Configuration
DATABASE_URL=mysql+pymysql://votify_user:SecurePassword123!@mysql:3306/pramtechvotify
MYSQL_ROOT_PASSWORD=SecurePassword123!
MYSQL_DATABASE=pramtechvotify
MYSQL_USER=votify_user
MYSQL_PASSWORD=SecurePassword123!

# Redis Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=votify_redis_password

# Application Secrets (CHANGE THESE IN PRODUCTION!)
SECRET_KEY=your-secret-key-change-in-production-$(date +%s)
JWT_SECRET_KEY=your-jwt-secret-key-change-in-production-$(date +%s)

# Flask Configuration
FLASK_ENV=production
FLASK_DEBUG=false

# Java Services Configuration
APP_JWT_SECRET=your-jwt-secret-key-change-in-production-$(date +%s)
APP_SECURITY_ALLOWED_ORIGINS=http://$PUBLIC_IP,http://$PRIVATE_IP,http://localhost

# Nginx Configuration
NGINX_HOST=$PUBLIC_IP
NGINX_PORT=80

# EC2 Instance Information
EC2_INSTANCE_ID=$INSTANCE_ID
EC2_INSTANCE_TYPE=$INSTANCE_TYPE
EC2_REGION=$REGION
EC2_PRIVATE_IP=$PRIVATE_IP
EC2_PUBLIC_IP=$PUBLIC_IP
EOF
    print_success "Environment file created"
    
    # Create necessary directories
    print_status "Creating necessary directories..."
    mkdir -p logs
    mkdir -p nginx/ssl
    mkdir -p database/backups
    mkdir -p database-backups
    
    # Set proper permissions
    chmod 755 logs
    chmod 755 nginx/ssl
    chmod 755 database/backups
    chmod 755 database-backups
    
    print_success "Directories created"
    
    # Copy MySQL docker-compose file
    print_status "Setting up MySQL configuration..."
    if [ -f "docker-compose-mysql.yml" ]; then
        cp docker-compose-mysql.yml docker-compose.yml
        print_success "MySQL docker-compose configuration applied"
    else
        print_error "docker-compose-mysql.yml not found"
        exit 1
    fi
    
    # Build and start services
    print_status "Building and starting services..."
    
    # Stop any existing containers
    print_status "Stopping any existing containers..."
    docker-compose down --remove-orphans 2>/dev/null || true
    
    # Build images
    print_status "Building Docker images..."
    docker-compose build --no-cache
    
    if [ $? -ne 0 ]; then
        print_error "Failed to build Docker images"
        exit 1
    fi
    
    print_success "Docker images built successfully"
    
    # Start services
    print_status "Starting services..."
    docker-compose up -d
    
    if [ $? -ne 0 ]; then
        print_error "Failed to start services"
        exit 1
    fi
    
    print_success "Services started successfully"
    
    # Wait for MySQL to be ready
    print_status "Waiting for MySQL Database to be ready..."
    sleep 60  # MySQL takes time to start
    
    # Wait for services to be ready
    print_status "Waiting for services to be ready..."
    
    # Wait for Redis
    if wait_for_service "Redis" "http://localhost:6379"; then
        print_success "Redis is ready"
    else
        print_warning "Redis health check failed, but continuing..."
    fi
    
    # Wait for Python API
    if wait_for_service "Python API" "http://localhost:5000/health"; then
        print_success "Python API is ready"
    else
        print_warning "Python API health check failed, but continuing..."
    fi
    
    # Wait for Java Services
    if wait_for_service "Java Services" "http://localhost:8081/api/v2/actuator/health"; then
        print_success "Java Services are ready"
    else
        print_warning "Java Services health check failed, but continuing..."
    fi
    
    # Wait for Nginx
    if wait_for_service "Nginx" "http://localhost/health"; then
        print_success "Nginx is ready"
    else
        print_warning "Nginx health check failed, but continuing..."
    fi
    
    # Create systemd service for auto-startup
    print_status "Creating systemd service for auto-startup..."
    sudo tee /etc/systemd/system/pramtech-votify.service > /dev/null << EOF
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
    sudo systemctl enable pramtech-votify.service
    print_success "Systemd service created and enabled"
    
    # Create monitoring script
    print_status "Creating monitoring script..."
    cat > monitor-services.sh << 'EOF'
#!/bin/bash
# Service monitoring script
echo "=== PramTech Voting System Status ==="
echo "Date: $(date)"
echo

echo "=== Docker Services ==="
docker-compose ps
echo

echo "=== Service Health Checks ==="
echo "MySQL: $(curl -s -o /dev/null -w "%{http_code}" http://localhost:3306 || echo "DOWN")"
echo "Redis: $(curl -s -o /dev/null -w "%{http_code}" http://localhost:6379 || echo "DOWN")"
echo "Python API: $(curl -s -o /dev/null -w "%{http_code}" http://localhost:5000/health || echo "DOWN")"
echo "Java Services: $(curl -s -o /dev/null -w "%{http_code}" http://localhost:8081/api/v2/actuator/health || echo "DOWN")"
echo "Nginx: $(curl -s -o /dev/null -w "%{http_code}" http://localhost/health || echo "DOWN")"
echo

echo "=== System Resources ==="
echo "CPU Usage: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)%"
echo "Memory Usage: $(free | grep Mem | awk '{printf("%.2f%%", $3/$2 * 100.0)}')"
echo "Disk Usage: $(df -h / | awk 'NR==2 {print $5}')"
echo

echo "=== Recent Logs ==="
docker-compose logs --tail=10
EOF
    chmod +x monitor-services.sh
    print_success "Monitoring script created"
    
    # Create backup script
    print_status "Creating backup script..."
    cat > backup-system.sh << 'EOF'
#!/bin/bash
# System backup script
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/ubuntu/system-backups"
mkdir -p $BACKUP_DIR

echo "Creating system backup..."

# Backup database
docker exec votify-mysql mysqldump -u votify_user -pSecurePassword123! pramtechvotify > $BACKUP_DIR/db_backup_$DATE.sql

# Backup application files
tar -czf $BACKUP_DIR/app_backup_$DATE.tar.gz --exclude=node_modules --exclude=.git .

# Backup Docker volumes
docker run --rm -v votifyvotify_mysql_data:/data -v $BACKUP_DIR:/backup alpine tar czf /backup/mysql_data_$DATE.tar.gz -C /data .
docker run --rm -v votifyvotify_redis_data:/data -v $BACKUP_DIR:/backup alpine tar czf /backup/redis_data_$DATE.tar.gz -C /data .

echo "Backup completed: $BACKUP_DIR"
echo "Files:"
ls -la $BACKUP_DIR/*$DATE*

# Keep only last 5 backups
find $BACKUP_DIR -name "*.sql" -mtime +5 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +5 -delete
EOF
    chmod +x backup-system.sh
    print_success "Backup script created"
    
    # Display service status
    print_status "Checking service status..."
    docker-compose ps
    
    # Display access information
    print_success "Deployment completed successfully!"
    echo
    print_status "Access Information:"
    echo "  Frontend: http://$PUBLIC_IP"
    echo "  Python API: http://$PUBLIC_IP:5000"
    echo "  Java Services: http://$PUBLIC_IP:8081/api/v2"
    echo "  MySQL Database: $PRIVATE_IP:3306"
    echo "  Redis: $PRIVATE_IP:6379"
    echo
    print_status "Database Information:"
    echo "  Database: pramtechvotify"
    echo "  Username: votify_user"
    echo "  Password: SecurePassword123!"
    echo "  Host: mysql (container) or $PRIVATE_IP"
    echo
    print_status "Default Admin Credentials:"
    echo "  Username: admin"
    echo "  Password: admin123"
    echo
    print_status "Useful Commands:"
    echo "  View logs: docker-compose logs -f"
    echo "  Stop services: docker-compose down"
    echo "  Restart services: docker-compose restart"
    echo "  Monitor services: ./monitor-services.sh"
    echo "  Backup system: ./backup-system.sh"
    echo "  Update services: docker-compose pull && docker-compose up -d"
    echo
    print_warning "IMPORTANT: Change default passwords and secrets in production!"
    print_warning "Update the .env file with secure values."
    echo
    print_status "Security Recommendations:"
    echo "  1. Change default passwords"
    echo "  2. Set up SSL certificates (Let's Encrypt)"
    echo "  3. Configure regular backups"
    echo "  4. Set up monitoring and alerting"
    echo "  5. Review and update firewall rules"
}

# Error handling
trap 'print_error "Deployment failed. Check the logs above for details."; exit 1' ERR

# Run main function
main "$@" 