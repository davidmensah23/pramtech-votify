#!/bin/bash

# PramTech Voting System - Production Setup Script
# Oracle Database, Python Flask API, Java Spring Boot, Redis, Nginx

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

# Function to check if port is available
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null ; then
        print_warning "Port $1 is already in use"
        return 1
    else
        print_success "Port $1 is available"
        return 0
    fi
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

# Main setup function
main() {
    print_status "Starting PramTech Voting System setup..."
    
    # Check if running as root
    if [ "$EUID" -eq 0 ]; then
        print_warning "Running as root. Consider running as a regular user."
    fi
    
    # Check Docker installation
    print_status "Checking Docker installation..."
    if ! command_exists docker; then
        print_error "Docker is not installed. Please install Docker first."
        print_status "Visit: https://docs.docker.com/get-docker/"
        exit 1
    fi
    
    if ! command_exists docker-compose; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        print_status "Visit: https://docs.docker.com/compose/install/"
        exit 1
    fi
    
    print_success "Docker and Docker Compose are installed"
    
    # Check Docker daemon
    if ! docker info >/dev/null 2>&1; then
        print_error "Docker daemon is not running. Please start Docker first."
        exit 1
    fi
    
    print_success "Docker daemon is running"
    
    # Check required ports
    print_status "Checking required ports..."
    local ports=(80 443 5000 8081 1521 6379)
    local port_conflicts=0
    
    for port in "${ports[@]}"; do
        if ! check_port $port; then
            port_conflicts=$((port_conflicts + 1))
        fi
    done
    
    if [ $port_conflicts -gt 0 ]; then
        print_warning "Some ports are already in use. The application may not start properly."
        read -p "Do you want to continue? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_status "Setup cancelled by user"
            exit 1
        fi
    fi
    
    # Create environment files if they don't exist
    print_status "Setting up environment configuration..."
    
    if [ ! -f .env ]; then
        cat > .env << EOF
# PramTech Voting System Environment Variables
# Database Configuration
DATABASE_URL=oracle+cx_oracle://votify_user:SecurePassword123!@localhost:1521/XE
ORACLE_PWD=SecurePassword123!
ORACLE_CHARACTERSET=AL32UTF8

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=votify_redis_password

# Application Secrets (CHANGE THESE IN PRODUCTION!)
SECRET_KEY=your-secret-key-change-in-production
JWT_SECRET_KEY=your-jwt-secret-key-change-in-production

# Flask Configuration
FLASK_ENV=production
FLASK_DEBUG=false

# Java Services Configuration
APP_JWT_SECRET=your-jwt-secret-key-change-in-production
APP_SECURITY_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080

# Nginx Configuration
NGINX_HOST=localhost
NGINX_PORT=80
EOF
        print_success "Created .env file"
    else
        print_status ".env file already exists"
    fi
    
    # Create necessary directories
    print_status "Creating necessary directories..."
    mkdir -p logs
    mkdir -p nginx/ssl
    mkdir -p database/backups
    
    # Set proper permissions
    chmod 755 logs
    chmod 755 nginx/ssl
    chmod 755 database/backups
    
    print_success "Directories created"
    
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
    
    # Wait for Oracle to be ready
    print_status "Waiting for Oracle Database to be ready..."
    sleep 60  # Oracle takes time to start
    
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
    
    # Display service status
    print_status "Checking service status..."
    docker-compose ps
    
    # Display access information
    print_success "Setup completed successfully!"
    echo
    print_status "Access Information:"
    echo "  Frontend: http://localhost"
    echo "  Python API: http://localhost:5000"
    echo "  Java Services: http://localhost:8081/api/v2"
    echo "  Oracle Database: localhost:1521"
    echo "  Redis: localhost:6379"
    echo
    print_status "Default Admin Credentials:"
    echo "  Username: admin"
    echo "  Password: admin123"
    echo
    print_status "Useful Commands:"
    echo "  View logs: docker-compose logs -f"
    echo "  Stop services: docker-compose down"
    echo "  Restart services: docker-compose restart"
    echo "  Update services: docker-compose pull && docker-compose up -d"
    echo
    print_warning "IMPORTANT: Change default passwords and secrets in production!"
    print_warning "Update the .env file with secure values before deploying to production."
}

# Error handling
trap 'print_error "Setup failed. Check the logs above for details."; exit 1' ERR

# Run main function
main "$@" 