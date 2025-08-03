#!/bin/bash

# PramTech Voting System - Production Deployment Script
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

# Function to check if running as root
check_root() {
    if [ "$EUID" -ne 0 ]; then
        print_error "This script must be run as root for production deployment"
        exit 1
    fi
}

# Function to validate environment
validate_environment() {
    print_status "Validating production environment..."
    
    # Check if .env file exists
    if [ ! -f .env ]; then
        print_error ".env file not found. Please create it from .env.example"
        exit 1
    fi
    
    # Check if secrets are changed from defaults
    if grep -q "your-secret-key-change-in-production" .env; then
        print_error "Please change the default secrets in .env file"
        exit 1
    fi
    
    # Check Docker installation
    if ! command -v docker >/dev/null 2>&1; then
        print_error "Docker is not installed"
        exit 1
    fi
    
    if ! command -v docker-compose >/dev/null 2>&1; then
        print_error "Docker Compose is not installed"
        exit 1
    fi
    
    print_success "Environment validation passed"
}

# Function to backup existing deployment
backup_existing() {
    if docker-compose ps | grep -q "Up"; then
        print_status "Backing up existing deployment..."
        
        # Create backup directory
        BACKUP_DIR="backup_$(date +%Y%m%d_%H%M%S)"
        mkdir -p "$BACKUP_DIR"
        
        # Backup database
        print_status "Backing up Oracle database..."
        docker-compose exec -T oracle expdp votify_user/SecurePassword123!@XE \
            directory=DATA_PUMP_DIR \
            dumpfile=votify_backup_$(date +%Y%m%d_%H%M%S).dmp \
            schemas=votify_user || print_warning "Database backup failed"
        
        # Backup application files
        tar -czf "$BACKUP_DIR/app_backup.tar.gz" \
            --exclude=node_modules \
            --exclude=.git \
            --exclude=backup_* \
            . || print_warning "Application backup failed"
        
        print_success "Backup completed: $BACKUP_DIR"
    fi
}

# Function to stop existing services
stop_services() {
    print_status "Stopping existing services..."
    docker-compose down --remove-orphans || true
    print_success "Services stopped"
}

# Function to update images
update_images() {
    print_status "Updating Docker images..."
    docker-compose pull
    docker-compose build --no-cache
    print_success "Images updated"
}

# Function to start services
start_services() {
    print_status "Starting services..."
    docker-compose up -d
    
    if [ $? -ne 0 ]; then
        print_error "Failed to start services"
        exit 1
    fi
    
    print_success "Services started"
}

# Function to wait for services
wait_for_services() {
    print_status "Waiting for services to be ready..."
    
    # Wait for Oracle (takes longer to start)
    print_status "Waiting for Oracle Database..."
    sleep 120
    
    # Wait for other services
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "http://localhost:5000/health" >/dev/null 2>&1 && \
           curl -f -s "http://localhost:8081/api/v2/actuator/health" >/dev/null 2>&1; then
            print_success "All services are ready!"
            return 0
        fi
        
        print_status "Attempt $attempt/$max_attempts - Services not ready yet..."
        sleep 10
        attempt=$((attempt + 1))
    done
    
    print_error "Services failed to start within expected time"
    return 1
}

# Function to run health checks
run_health_checks() {
    print_status "Running health checks..."
    
    # Check Python API
    if curl -f -s "http://localhost:5000/health" >/dev/null 2>&1; then
        print_success "Python API is healthy"
    else
        print_error "Python API health check failed"
        return 1
    fi
    
    # Check Java Services
    if curl -f -s "http://localhost:8081/api/v2/actuator/health" >/dev/null 2>&1; then
        print_success "Java Services are healthy"
    else
        print_error "Java Services health check failed"
        return 1
    fi
    
    # Check Nginx
    if curl -f -s "http://localhost/health" >/dev/null 2>&1; then
        print_success "Nginx is healthy"
    else
        print_error "Nginx health check failed"
        return 1
    fi
    
    print_success "All health checks passed"
}

# Function to setup monitoring
setup_monitoring() {
    print_status "Setting up monitoring..."
    
    # Create monitoring directory
    mkdir -p monitoring
    
    # Create basic monitoring script
    cat > monitoring/health_check.sh << 'EOF'
#!/bin/bash
# Health check script for monitoring

SERVICES=(
    "http://localhost:5000/health"
    "http://localhost:8081/api/v2/actuator/health"
    "http://localhost/health"
)

for service in "${SERVICES[@]}"; do
    if ! curl -f -s "$service" >/dev/null 2>&1; then
        echo "$(date): Health check failed for $service" >> /var/log/votify_health.log
        exit 1
    fi
done

echo "$(date): All health checks passed" >> /var/log/votify_health.log
EOF
    
    chmod +x monitoring/health_check.sh
    
    # Setup log rotation
    cat > /etc/logrotate.d/votify << 'EOF'
/var/log/votify_*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 root root
}
EOF
    
    print_success "Monitoring setup completed"
}

# Function to setup SSL (if certificates provided)
setup_ssl() {
    if [ -f "nginx/ssl/cert.pem" ] && [ -f "nginx/ssl/key.pem" ]; then
        print_status "Setting up SSL certificates..."
        chmod 600 nginx/ssl/key.pem
        chmod 644 nginx/ssl/cert.pem
        print_success "SSL certificates configured"
    else
        print_warning "SSL certificates not found. HTTPS will not be available."
        print_status "To enable HTTPS, place your certificates in nginx/ssl/ directory:"
        print_status "  - nginx/ssl/cert.pem (certificate)"
        print_status "  - nginx/ssl/key.pem (private key)"
    fi
}

# Function to display deployment info
display_info() {
    print_success "Production deployment completed successfully!"
    echo
    print_status "Access Information:"
    echo "  Frontend: http://localhost"
    echo "  Python API: http://localhost:5000"
    echo "  Java Services: http://localhost:8081/api/v2"
    echo "  Oracle Database: localhost:1521"
    echo "  Redis: localhost:6379"
    echo
    print_status "Monitoring:"
    echo "  Health Check: ./monitoring/health_check.sh"
    echo "  Logs: docker-compose logs -f"
    echo "  Status: docker-compose ps"
    echo
    print_status "Maintenance Commands:"
    echo "  Stop: docker-compose down"
    echo "  Restart: docker-compose restart"
    echo "  Update: ./deploy.sh update"
    echo "  Backup: ./deploy.sh backup"
    echo
    print_warning "IMPORTANT: Monitor the application logs for any issues"
    print_warning "Set up automated backups and monitoring for production use"
}

# Function to handle update deployment
update_deployment() {
    print_status "Starting update deployment..."
    
    validate_environment
    backup_existing
    stop_services
    update_images
    start_services
    wait_for_services
    run_health_checks
    
    print_success "Update deployment completed"
}

# Function to handle backup
create_backup() {
    print_status "Creating backup..."
    
    if [ ! -f .env ]; then
        print_error ".env file not found"
        exit 1
    fi
    
    backup_existing
    print_success "Backup completed"
}

# Main deployment function
main_deployment() {
    print_status "Starting production deployment..."
    
    check_root
    validate_environment
    backup_existing
    stop_services
    update_images
    start_services
    wait_for_services
    run_health_checks
    setup_monitoring
    setup_ssl
    display_info
}

# Handle script arguments
case "${1:-}" in
    "update")
        update_deployment
        ;;
    "backup")
        create_backup
        ;;
    "health")
        run_health_checks
        ;;
    "status")
        docker-compose ps
        ;;
    "logs")
        docker-compose logs -f
        ;;
    "stop")
        stop_services
        ;;
    "start")
        start_services
        ;;
    "restart")
        stop_services
        start_services
        ;;
    *)
        main_deployment
        ;;
esac 