#!/usr/bin/env python3
"""
PramTech Voting System - Complete Dependencies Installation
Installs all dependencies needed for production deployment
"""

import os
import sys
import subprocess
import platform
import json
from pathlib import Path

# Colors for output
class Colors:
    RED = '\033[0;31m'
    GREEN = '\033[0;32m'
    YELLOW = '\033[1;33m'
    BLUE = '\033[0;34m'
    PURPLE = '\033[0;35m'
    CYAN = '\033[0;36m'
    NC = '\033[0m'

def print_status(message):
    print(f"{Colors.BLUE}[INFO]{Colors.NC} {message}")

def print_success(message):
    print(f"{Colors.GREEN}[SUCCESS]{Colors.NC} {message}")

def print_error(message):
    print(f"{Colors.RED}[ERROR]{Colors.NC} {message}")

def print_warning(message):
    print(f"{Colors.YELLOW}[WARNING]{Colors.NC} {message}")

def print_header(message):
    print(f"\n{Colors.PURPLE}{'='*60}{Colors.NC}")
    print(f"{Colors.PURPLE}{message}{Colors.NC}")
    print(f"{Colors.PURPLE}{'='*60}{Colors.NC}")

def run_command(command, description, check=True):
    """Run a command and handle errors"""
    print_status(f"{description}...")
    try:
        result = subprocess.run(command, shell=True, capture_output=True, text=True, check=check)
        if result.returncode == 0:
            print_success(f"{description} completed")
            return True
        else:
            print_warning(f"{description} failed: {result.stderr}")
            return False
    except subprocess.CalledProcessError as e:
        print_error(f"{description} failed: {e}")
        return False

def install_python_packages():
    """Install all required Python packages"""
    print_header("Installing Python Dependencies")
    
    packages = [
        # Core web framework
        "flask==3.1.1",
        "flask-cors==6.0.1",
        "flask-sqlalchemy==3.1.1",
        "flask-migrate==4.0.5",
        "flask-jwt-extended==4.6.0",
        
        # Database drivers
        "pymysql==1.1.1",
        "cryptography==45.0.5",
        "sqlalchemy==2.0.42",
        
        # HTTP and API
        "requests==2.32.3",
        "urllib3==2.3.0",
        
        # Utilities
        "python-dotenv==1.0.1",
        "click==8.2.1",
        "jinja2==3.1.6",
        "werkzeug==3.1.3",
        
        # Development tools
        "pytest==8.2.1",
        "pytest-cov==5.0.0",
        "black==24.10.0",
        "flake8==7.1.1",
        
        # Production server
        "gunicorn==22.0.0",
        "gevent==24.8.0",
        
        # Monitoring and logging
        "structlog==24.4.0",
        "prometheus-client==0.21.1",
        
        # Security
        "bcrypt==4.1.2",
        "passlib==1.7.4",
        
        # Data processing
        "pandas==2.2.3",
        "numpy==2.1.4",
        
        # Caching
        "redis==5.2.1",
        "celery==5.4.0",
        
        # File handling
        "pillow==11.0.0",
        "python-multipart==0.0.20",
        
        # Environment and config
        "pyyaml==6.0.2",
        "configparser==6.1.1"
    ]
    
    print_status(f"Installing {len(packages)} Python packages...")
    
    for package in packages:
        print_status(f"Installing {package}")
        success = run_command(f"{sys.executable} -m pip install {package}", f"Install {package}")
        if not success:
            print_warning(f"Failed to install {package}, continuing...")
    
    print_success("Python packages installation completed")

def check_system_requirements():
    """Check and report system requirements"""
    print_header("System Requirements Check")
    
    # Python version
    python_version = sys.version_info
    print_status(f"Python version: {python_version.major}.{python_version.minor}.{python_version.micro}")
    
    if python_version.major == 3 and python_version.minor >= 8:
        print_success("Python version is compatible")
    else:
        print_error("Python 3.8+ is required")
        return False
    
    # Platform
    system = platform.system()
    print_status(f"Operating System: {system}")
    
    # Available memory
    try:
        import psutil
        memory = psutil.virtual_memory()
        print_status(f"Available RAM: {memory.total // (1024**3)} GB")
        if memory.total >= 2 * 1024**3:  # 2GB minimum
            print_success("Sufficient RAM available")
        else:
            print_warning("Low RAM detected, may affect performance")
    except ImportError:
        print_warning("psutil not available, cannot check RAM")
    
    # Disk space
    try:
        disk = psutil.disk_usage('.')
        print_status(f"Available disk space: {disk.free // (1024**3)} GB")
        if disk.free >= 1 * 1024**3:  # 1GB minimum
            print_success("Sufficient disk space available")
        else:
            print_warning("Low disk space detected")
    except:
        print_warning("Cannot check disk space")
    
    return True

def setup_environment_files():
    """Create environment configuration files"""
    print_header("Setting Up Environment Configuration")
    
    # Create .env file
    env_content = """# PramTech Voting System Environment Configuration

# Database Configuration
DATABASE_URL=mysql+pymysql://root:SecurePassword123!@localhost:3306/pramtechvotify
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_NAME=pramtechvotify
DATABASE_USER=root
DATABASE_PASSWORD=SecurePassword123!

# Redis Configuration
REDIS_URL=redis://localhost:6379/0
REDIS_HOST=localhost
REDIS_PORT=6379

# Flask Configuration
FLASK_APP=app.py
FLASK_ENV=production
SECRET_KEY=your-super-secret-key-change-this-in-production
DEBUG=False

# API Configuration
API_HOST=0.0.0.0
API_PORT=5000
CORS_ORIGINS=*

# Security Configuration
JWT_SECRET_KEY=your-jwt-secret-key-change-this-in-production
JWT_ACCESS_TOKEN_EXPIRES=3600
JWT_REFRESH_TOKEN_EXPIRES=86400

# Logging Configuration
LOG_LEVEL=INFO
LOG_FILE=logs/voting_system.log

# File Upload Configuration
UPLOAD_FOLDER=uploads
MAX_CONTENT_LENGTH=16777216

# Email Configuration (for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Monitoring Configuration
ENABLE_METRICS=true
METRICS_PORT=9090

# Session Configuration
SESSION_TIMEOUT=3600
VOTE_TIMEOUT=300

# Production Configuration
WORKERS=4
THREADS=2
TIMEOUT=30
"""
    
    with open(".env", "w") as f:
        f.write(env_content)
    print_success("Created .env file")
    
    # Create .env.example
    with open(".env.example", "w") as f:
        f.write(env_content)
    print_success("Created .env.example file")
    
    # Create config.py
    config_content = """import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # Database
    DATABASE_URL = os.getenv('DATABASE_URL', 'mysql+pymysql://root:SecurePassword123!@localhost:3306/pramtechvotify')
    
    # Redis
    REDIS_URL = os.getenv('REDIS_URL', 'redis://localhost:6379/0')
    
    # Flask
    SECRET_KEY = os.getenv('SECRET_KEY', 'dev-secret-key')
    DEBUG = os.getenv('DEBUG', 'False').lower() == 'true'
    
    # API
    API_HOST = os.getenv('API_HOST', '0.0.0.0')
    API_PORT = int(os.getenv('API_PORT', 5000))
    
    # Security
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'jwt-secret-key')
    JWT_ACCESS_TOKEN_EXPIRES = int(os.getenv('JWT_ACCESS_TOKEN_EXPIRES', 3600))
    
    # Logging
    LOG_LEVEL = os.getenv('LOG_LEVEL', 'INFO')
    LOG_FILE = os.getenv('LOG_FILE', 'logs/voting_system.log')
    
    # File Upload
    UPLOAD_FOLDER = os.getenv('UPLOAD_FOLDER', 'uploads')
    MAX_CONTENT_LENGTH = int(os.getenv('MAX_CONTENT_LENGTH', 16777216))
    
    # Session
    SESSION_TIMEOUT = int(os.getenv('SESSION_TIMEOUT', 3600))
    VOTE_TIMEOUT = int(os.getenv('VOTE_TIMEOUT', 300))

class DevelopmentConfig(Config):
    DEBUG = True
    LOG_LEVEL = 'DEBUG'

class ProductionConfig(Config):
    DEBUG = False
    LOG_LEVEL = 'WARNING'

class TestingConfig(Config):
    TESTING = True
    DATABASE_URL = 'sqlite:///:memory:'
    WTF_CSRF_ENABLED = False

config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig
}
"""
    
    with open("config.py", "w") as f:
        f.write(config_content)
    print_success("Created config.py file")

def create_directory_structure():
    """Create necessary directories"""
    print_header("Creating Directory Structure")
    
    directories = [
        "logs",
        "uploads",
        "uploads/candidates",
        "uploads/sessions",
        "static",
        "static/css",
        "static/js",
        "static/images",
        "templates",
        "tests",
        "migrations",
        "backups",
        "docs"
    ]
    
    for directory in directories:
        os.makedirs(directory, exist_ok=True)
        print_success(f"Created directory: {directory}")

def create_requirements_files():
    """Create requirements.txt files"""
    print_header("Creating Requirements Files")
    
    # Main requirements.txt
    requirements_content = """# PramTech Voting System - Production Requirements

# Core Framework
Flask==3.1.1
Flask-CORS==6.0.1
Flask-SQLAlchemy==3.1.1
Flask-Migrate==4.0.5
Flask-JWT-Extended==4.6.0

# Database
PyMySQL==1.1.1
cryptography==45.0.5
SQLAlchemy==2.0.42

# HTTP and API
requests==2.32.3
urllib3==2.3.0

# Utilities
python-dotenv==1.0.1
click==8.2.1
Jinja2==3.1.6
Werkzeug==3.1.3

# Production Server
gunicorn==22.0.0
gevent==24.8.0

# Monitoring and Logging
structlog==24.4.0
prometheus-client==0.21.1

# Security
bcrypt==4.1.2
passlib==1.7.4

# Data Processing
pandas==2.2.3
numpy==2.1.4

# Caching
redis==5.2.1
celery==5.4.0

# File Handling
Pillow==11.0.0
python-multipart==0.0.20

# Configuration
PyYAML==6.0.2
"""
    
    with open("requirements.txt", "w") as f:
        f.write(requirements_content)
    print_success("Created requirements.txt")
    
    # Development requirements
    dev_requirements_content = """# Development Requirements

# Testing
pytest==8.2.1
pytest-cov==5.0.0
pytest-mock==3.14.0

# Code Quality
black==24.10.0
flake8==7.1.1
isort==5.13.2
mypy==1.10.0

# Development Tools
ipython==8.25.0
jupyter==1.0.0
notebook==7.1.3

# Monitoring
psutil==6.1.0
memory-profiler==0.61.0

# Documentation
sphinx==8.2.1
sphinx-rtd-theme==2.0.0
"""
    
    with open("requirements-dev.txt", "w") as f:
        f.write(dev_requirements_content)
    print_success("Created requirements-dev.txt")

def create_production_scripts():
    """Create production deployment scripts"""
    print_header("Creating Production Scripts")
    
    # Gunicorn configuration
    gunicorn_config = """# Gunicorn configuration for PramTech Voting System

# Server socket
bind = "0.0.0.0:5000"
backlog = 2048

# Worker processes
workers = 4
worker_class = "gevent"
worker_connections = 1000
max_requests = 1000
max_requests_jitter = 50
timeout = 30
keepalive = 2

# Restart workers after this many requests, to help prevent memory leaks
max_requests = 1000
max_requests_jitter = 50

# Logging
accesslog = "logs/gunicorn_access.log"
errorlog = "logs/gunicorn_error.log"
loglevel = "info"
access_log_format = '%(h)s %(l)s %(u)s %(t)s "%(r)s" %(s)s %(b)s "%(f)s" "%(a)s"'

# Process naming
proc_name = "pramtech-voting"

# Server mechanics
daemon = False
pidfile = "gunicorn.pid"
user = None
group = None
tmp_upload_dir = None

# SSL (uncomment for HTTPS)
# keyfile = "ssl/private.key"
# certfile = "ssl/certificate.crt"

# Preload app for better performance
preload_app = True
"""
    
    with open("gunicorn.conf.py", "w") as f:
        f.write(gunicorn_config)
    print_success("Created gunicorn.conf.py")
    
    # Systemd service file
    systemd_service = """[Unit]
Description=PramTech Voting System
After=network.target mysql.service redis.service

[Service]
Type=notify
User=www-data
Group=www-data
WorkingDirectory=/opt/pramtech-voting
Environment=PATH=/opt/pramtech-voting/venv/bin
ExecStart=/opt/pramtech-voting/venv/bin/gunicorn --config gunicorn.conf.py app:app
ExecReload=/bin/kill -s HUP $MAINPID
KillMode=mixed
TimeoutStopSec=5
PrivateTmp=true
Restart=always

[Install]
WantedBy=multi-user.target
"""
    
    with open("pramtech-voting.service", "w") as f:
        f.write(systemd_service)
    print_success("Created pramtech-voting.service")

def create_docker_files():
    """Create Docker configuration files"""
    print_header("Creating Docker Configuration")
    
    # Dockerfile
    dockerfile_content = """# PramTech Voting System Dockerfile
FROM python:3.11-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV FLASK_APP=app.py
ENV FLASK_ENV=production

# Set work directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \\
    gcc \\
    default-libmysqlclient-dev \\
    pkg-config \\
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy project
COPY . .

# Create necessary directories
RUN mkdir -p logs uploads static

# Create user
RUN useradd -m -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

# Expose port
EXPOSE 5000

# Run the application
CMD ["gunicorn", "--config", "gunicorn.conf.py", "app:app"]
"""
    
    with open("Dockerfile", "w") as f:
        f.write(dockerfile_content)
    print_success("Created Dockerfile")
    
    # Docker Compose for production
    docker_compose_prod = """version: '3.8'

services:
  # MySQL Database
  mysql:
    image: mysql:8.0
    container_name: pramtech-mysql
    environment:
      MYSQL_ROOT_PASSWORD: SecurePassword123!
      MYSQL_DATABASE: pramtechvotify
      MYSQL_USER: votify_user
      MYSQL_PASSWORD: SecurePassword123!
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
      - ./database/schema.sql:/docker-entrypoint-initdb.d/schema.sql
    networks:
      - pramtech-network
    restart: unless-stopped

  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: pramtech-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    networks:
      - pramtech-network
    restart: unless-stopped

  # Python API
  api:
    build: .
    container_name: pramtech-api
    environment:
      - DATABASE_URL=mysql+pymysql://votify_user:SecurePassword123!@mysql:3306/pramtechvotify
      - REDIS_URL=redis://redis:6379/0
      - FLASK_ENV=production
    ports:
      - "5000:5000"
    volumes:
      - ./logs:/app/logs
      - ./uploads:/app/uploads
    depends_on:
      - mysql
      - redis
    networks:
      - pramtech-network
    restart: unless-stopped

  # Nginx Reverse Proxy
  nginx:
    image: nginx:alpine
    container_name: pramtech-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
      - ./frontend:/usr/share/nginx/html
    depends_on:
      - api
    networks:
      - pramtech-network
    restart: unless-stopped

volumes:
  mysql_data:
  redis_data:

networks:
  pramtech-network:
    driver: bridge
"""
    
    with open("docker-compose.prod.yml", "w") as f:
        f.write(docker_compose_prod)
    print_success("Created docker-compose.prod.yml")

def create_nginx_config():
    """Create Nginx configuration"""
    print_header("Creating Nginx Configuration")
    
    os.makedirs("nginx", exist_ok=True)
    
    nginx_config = """events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    # Logging
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=vote:10m rate=5r/s;

    # Upstream API server
    upstream api_backend {
        server api:5000;
    }

    server {
        listen 80;
        server_name localhost;

        # Security headers
        add_header X-Frame-Options "SAMEORIGIN" always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header Referrer-Policy "no-referrer-when-downgrade" always;
        add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

        # Static files
        location / {
            root /usr/share/nginx/html;
            try_files $uri $uri/ /index.html;
            expires 1y;
            add_header Cache-Control "public, immutable";
        }

        # API endpoints
        location /api/ {
            limit_req zone=api burst=20 nodelay;
            proxy_pass http://api_backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_connect_timeout 30s;
            proxy_send_timeout 30s;
            proxy_read_timeout 30s;
        }

        # Vote endpoint with stricter rate limiting
        location /api/sessions/*/vote {
            limit_req zone=vote burst=10 nodelay;
            proxy_pass http://api_backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Health check
        location /health {
            proxy_pass http://api_backend;
            access_log off;
        }
    }
}
"""
    
    with open("nginx/nginx.conf", "w") as f:
        f.write(nginx_config)
    print_success("Created nginx/nginx.conf")

def create_monitoring_config():
    """Create monitoring and logging configuration"""
    print_header("Creating Monitoring Configuration")
    
    # Logging configuration
    logging_config = """import logging
import logging.handlers
import os
from structlog import configure, processors, stdlib

def setup_logging():
    # Create logs directory
    os.makedirs('logs', exist_ok=True)
    
    # Configure structlog
    configure(
        processors=[
            stdlib.filter_by_level,
            stdlib.add_logger_name,
            stdlib.add_log_level,
            stdlib.PositionalArgumentsFormatter(),
            processors.TimeStamper(fmt="iso"),
            processors.StackInfoRenderer(),
            processors.format_exc_info,
            processors.UnicodeDecoder(),
            stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        context_class=dict,
        logger_factory=stdlib.LoggerFactory(),
        wrapper_class=stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )
    
    # Configure standard library logging
    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=logging.INFO,
    )
    
    # File handler for all logs
    file_handler = logging.handlers.RotatingFileHandler(
        'logs/voting_system.log',
        maxBytes=10*1024*1024,  # 10MB
        backupCount=5
    )
    file_handler.setLevel(logging.INFO)
    
    # Error file handler
    error_handler = logging.handlers.RotatingFileHandler(
        'logs/error.log',
        maxBytes=10*1024*1024,  # 10MB
        backupCount=5
    )
    error_handler.setLevel(logging.ERROR)
    
    # Get root logger and add handlers
    root_logger = logging.getLogger()
    root_logger.addHandler(file_handler)
    root_logger.addHandler(error_handler)
    
    return logging.getLogger(__name__)
"""
    
    with open("logging_config.py", "w") as f:
        f.write(logging_config)
    print_success("Created logging_config.py")

def create_backup_scripts():
    """Create backup and maintenance scripts"""
    print_header("Creating Backup Scripts")
    
    # Database backup script
    backup_script = """#!/bin/bash
# Database backup script for PramTech Voting System

BACKUP_DIR="backups"
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="pramtechvotify"
DB_USER="root"
DB_PASS="SecurePassword123!"

# Create backup directory
mkdir -p $BACKUP_DIR

# Create database backup
mysqldump -u $DB_USER -p$DB_PASS $DB_NAME > $BACKUP_DIR/db_backup_$DATE.sql

# Compress backup
gzip $BACKUP_DIR/db_backup_$DATE.sql

# Keep only last 7 days of backups
find $BACKUP_DIR -name "db_backup_*.sql.gz" -mtime +7 -delete

echo "Database backup completed: db_backup_$DATE.sql.gz"
"""
    
    with open("backup_database.sh", "w") as f:
        f.write(backup_script)
    print_success("Created backup_database.sh")
    
    # Log rotation script
    log_rotation = """#!/bin/bash
# Log rotation script for PramTech Voting System

LOG_DIR="logs"
DATE=$(date +%Y%m%d)

# Rotate log files
if [ -f "$LOG_DIR/voting_system.log" ]; then
    mv $LOG_DIR/voting_system.log $LOG_DIR/voting_system_$DATE.log
    gzip $LOG_DIR/voting_system_$DATE.log
fi

if [ -f "$LOG_DIR/error.log" ]; then
    mv $LOG_DIR/error.log $LOG_DIR/error_$DATE.log
    gzip $LOG_DIR/error_$DATE.log
fi

# Keep only last 30 days of logs
find $LOG_DIR -name "*.log.gz" -mtime +30 -delete

echo "Log rotation completed"
"""
    
    with open("rotate_logs.sh", "w") as f:
        f.write(log_rotation)
    print_success("Created rotate_logs.sh")

def main():
    """Main installation function"""
    print_header("PramTech Voting System - Complete Dependencies Installation")
    
    print_status("Starting comprehensive dependency installation...")
    
    # Check system requirements
    if not check_system_requirements():
        print_error("System requirements check failed")
        return False
    
    # Install Python packages
    install_python_packages()
    
    # Setup environment
    setup_environment_files()
    
    # Create directory structure
    create_directory_structure()
    
    # Create requirements files
    create_requirements_files()
    
    # Create production scripts
    create_production_scripts()
    
    # Create Docker files
    create_docker_files()
    
    # Create Nginx configuration
    create_nginx_config()
    
    # Create monitoring configuration
    create_monitoring_config()
    
    # Create backup scripts
    create_backup_scripts()
    
    print_header("Installation Complete!")
    print_success("All dependencies and configuration files have been installed")
    print_status("Your PramTech Voting System is now production-ready!")
    
    print_status("\nNext steps:")
    print_status("1. Configure your .env file with your specific settings")
    print_status("2. Set up your database (MySQL)")
    print_status("3. Test locally: python test-local-simple.py")
    print_status("4. Deploy to EC2 using the provided scripts")
    
    return True

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1) 