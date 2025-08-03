#!/bin/bash

# PramTech Voting System - MySQL Setup Script for EC2
# This script sets up MySQL database on EC2 instance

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

# Main setup function
main() {
    print_status "Starting MySQL setup for PramTech Voting System..."
    
    # Check if running as root
    if [ "$EUID" -eq 0 ]; then
        print_warning "Running as root. Consider running as a regular user."
    fi
    
    # Update system packages
    print_status "Updating system packages..."
    sudo apt update && sudo apt upgrade -y
    print_success "System packages updated"
    
    # Install MySQL Server
    print_status "Installing MySQL Server..."
    sudo apt install mysql-server -y
    print_success "MySQL Server installed"
    
    # Start and enable MySQL service
    print_status "Starting MySQL service..."
    sudo systemctl start mysql
    sudo systemctl enable mysql
    print_success "MySQL service started and enabled"
    
    # Secure MySQL installation
    print_status "Securing MySQL installation..."
    print_warning "You will be prompted to set up MySQL security. Use these recommended settings:"
    echo "  - Set root password: SecurePassword123!"
    echo "  - Remove anonymous users: Y"
    echo "  - Disallow root login remotely: N"
    echo "  - Remove test database: Y"
    echo "  - Reload privilege tables: Y"
    echo
    
    read -p "Press Enter to continue with MySQL secure installation..."
    sudo mysql_secure_installation
    
    # Create database and user
    print_status "Creating database and user..."
    sudo mysql -u root -p << EOF
CREATE DATABASE IF NOT EXISTS pramtechvotify;
CREATE USER IF NOT EXISTS 'votify_user'@'localhost' IDENTIFIED BY 'SecurePassword123!';
CREATE USER IF NOT EXISTS 'votify_user'@'%' IDENTIFIED BY 'SecurePassword123!';
GRANT ALL PRIVILEGES ON pramtechvotify.* TO 'votify_user'@'localhost';
GRANT ALL PRIVILEGES ON pramtechvotify.* TO 'votify_user'@'%';
FLUSH PRIVILEGES;
EXIT;
EOF
    print_success "Database and user created"
    
    # Configure MySQL for remote access
    print_status "Configuring MySQL for remote access..."
    sudo sed -i 's/bind-address = 127.0.0.1/bind-address = 0.0.0.0/' /etc/mysql/mysql.conf.d/mysqld.cnf
    print_success "MySQL configured for remote access"
    
    # Restart MySQL to apply changes
    print_status "Restarting MySQL to apply changes..."
    sudo systemctl restart mysql
    print_success "MySQL restarted"
    
    # Configure firewall
    print_status "Configuring firewall for MySQL..."
    sudo ufw allow 3306
    print_success "Firewall configured for MySQL"
    
    # Import database schema if schema file exists
    if [ -f "database/schema.sql" ]; then
        print_status "Importing database schema..."
        mysql -u votify_user -pSecurePassword123! pramtechvotify < database/schema.sql
        print_success "Database schema imported"
    else
        print_warning "Schema file not found. Please import manually:"
        echo "  mysql -u votify_user -p pramtechvotify < database/schema.sql"
    fi
    
    # Test database connection
    print_status "Testing database connection..."
    if mysql -u votify_user -pSecurePassword123! -e "USE pramtechvotify; SHOW TABLES;" 2>/dev/null; then
        print_success "Database connection test successful"
    else
        print_error "Database connection test failed"
        exit 1
    fi
    
    # Create backup script
    print_status "Creating backup script..."
    cat > backup-database.sh << 'EOF'
#!/bin/bash
# Database backup script
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/ubuntu/database-backups"
mkdir -p $BACKUP_DIR
mysqldump -u votify_user -pSecurePassword123! pramtechvotify > $BACKUP_DIR/backup_$DATE.sql
echo "Backup created: $BACKUP_DIR/backup_$DATE.sql"
# Keep only last 7 backups
ls -t $BACKUP_DIR/backup_*.sql | tail -n +8 | xargs -r rm
EOF
    chmod +x backup-database.sh
    print_success "Backup script created"
    
    # Display setup information
    print_success "MySQL setup completed successfully!"
    echo
    print_status "Database Information:"
    echo "  Database Name: pramtechvotify"
    echo "  Username: votify_user"
    echo "  Password: SecurePassword123!"
    echo "  Host: localhost (or your EC2 private IP)"
    echo "  Port: 3306"
    echo
    print_status "Connection Commands:"
    echo "  Local: mysql -u votify_user -p pramtechvotify"
    echo "  Remote: mysql -h your-ec2-ip -u votify_user -p pramtechvotify"
    echo
    print_status "Useful Commands:"
    echo "  Check MySQL status: sudo systemctl status mysql"
    echo "  Restart MySQL: sudo systemctl restart mysql"
    echo "  View MySQL logs: sudo tail -f /var/log/mysql/error.log"
    echo "  Backup database: ./backup-database.sh"
    echo
    print_warning "IMPORTANT: Change default passwords in production!"
    print_warning "Update the .env file with your database credentials."
    echo
    print_status "Next Steps:"
    echo "  1. Update your application configuration to use MySQL"
    echo "  2. Use docker-compose-mysql.yml instead of docker-compose.yml"
    echo "  3. Deploy your application using aws-deploy.sh"
}

# Error handling
trap 'print_error "Setup failed. Check the logs above for details."; exit 1' ERR

# Run main function
main "$@" 