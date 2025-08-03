# EC2 Database Setup Guide

## Overview
This guide will help you set up MySQL database on your AWS EC2 instance for the PramTech Voting System.

## Option 1: MySQL on EC2 (Recommended)

### Step 1: Connect to Your EC2 Instance
```bash
ssh -i your-key.pem ubuntu@your-ec2-public-ip
```

### Step 2: Update System Packages
```bash
sudo apt update && sudo apt upgrade -y
```

### Step 3: Install MySQL Server
```bash
sudo apt install mysql-server -y
```

### Step 4: Secure MySQL Installation
```bash
sudo mysql_secure_installation
```
Follow the prompts:
- Set root password: `SecurePassword123!`
- Remove anonymous users: `Y`
- Disallow root login remotely: `N` (we'll configure this properly)
- Remove test database: `Y`
- Reload privilege tables: `Y`

### Step 5: Create Database and User
```bash
sudo mysql -u root -p
```

In MySQL prompt:
```sql
-- Create database
CREATE DATABASE pramtechvotify;

-- Create user
CREATE USER 'votify_user'@'localhost' IDENTIFIED BY 'SecurePassword123!';
CREATE USER 'votify_user'@'%' IDENTIFIED BY 'SecurePassword123!';

-- Grant privileges
GRANT ALL PRIVILEGES ON pramtechvotify.* TO 'votify_user'@'localhost';
GRANT ALL PRIVILEGES ON pramtechvotify.* TO 'votify_user'@'%';

-- Apply changes
FLUSH PRIVILEGES;

-- Exit MySQL
EXIT;
```

### Step 6: Configure MySQL for Remote Access
```bash
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
```

Find the line `bind-address = 127.0.0.1` and change it to:
```
bind-address = 0.0.0.0
```

### Step 7: Restart MySQL
```bash
sudo systemctl restart mysql
sudo systemctl enable mysql
```

### Step 8: Configure Firewall
```bash
sudo ufw allow 3306
```

### Step 9: Import Database Schema
```bash
# Copy your schema file to EC2 (from your local machine)
scp -i your-key.pem database/schema.sql ubuntu@your-ec2-public-ip:~/

# On EC2, import the schema
mysql -u votify_user -p pramtechvotify < schema.sql
```

## Option 2: Amazon RDS (Managed Database)

### Step 1: Create RDS Instance
1. Go to AWS RDS Console
2. Click "Create database"
3. Choose "Standard create"
4. Select "MySQL"
5. Choose "Free tier" (if eligible) or "Production"
6. Configure:
   - DB instance identifier: `pramtechvotify-db`
   - Master username: `votify_user`
   - Master password: `SecurePassword123!`
   - DB instance class: `db.t3.micro` (free tier)
   - Storage: 20 GB
   - Multi-AZ deployment: No (for cost savings)

### Step 2: Configure Security Group
1. Create a new security group for RDS
2. Add inbound rule: MySQL (3306) from your EC2 security group
3. Attach this security group to your RDS instance

### Step 3: Import Schema
```bash
# Get the RDS endpoint from AWS console
mysql -h your-rds-endpoint -u votify_user -p pramtechvotify < schema.sql
```

## Update Application Configuration

### Step 1: Update Docker Compose
Replace the Oracle service in `docker-compose.yml` with MySQL:

```yaml
# MySQL Database
mysql:
  image: mysql:8.0
  container_name: votify-mysql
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
  healthcheck:
    test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
    interval: 30s
    timeout: 10s
    retries: 5
    start_period: 60s
  networks:
    - votify-network
```

### Step 2: Update Python API Configuration
Update `python-api/app.py` database connection:

```python
# Replace Oracle connection with MySQL
DATABASE_URL = "mysql+pymysql://votify_user:SecurePassword123!@mysql:3306/pramtechvotify"
```

### Step 3: Update Java Services Configuration
Update `java-services/src/main/resources/application.properties`:

```properties
spring.datasource.url=jdbc:mysql://mysql:3306/pramtechvotify
spring.datasource.username=votify_user
spring.datasource.password=SecurePassword123!
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver
```

### Step 4: Update Environment Variables
Update `.env` file:

```env
# Database Configuration (MySQL)
DATABASE_URL=mysql+pymysql://votify_user:SecurePassword123!@mysql:3306/pramtechvotify
MYSQL_ROOT_PASSWORD=SecurePassword123!
MYSQL_DATABASE=pramtechvotify
MYSQL_USER=votify_user
MYSQL_PASSWORD=SecurePassword123!
```

## Database Migration Script

Create a migration script to switch from Oracle to MySQL:

```bash
#!/bin/bash
# migrate-to-mysql.sh

echo "Migrating from Oracle to MySQL..."

# Stop existing services
docker-compose down

# Backup existing data (if any)
echo "Creating backup..."
docker-compose up -d oracle
sleep 30
docker exec votify-oracle expdp votify_user/SecurePassword123!@XE directory=DATA_PUMP_DIR dumpfile=backup.dmp

# Update docker-compose.yml
echo "Updating docker-compose.yml..."
# (Replace Oracle service with MySQL service)

# Start MySQL and import schema
docker-compose up -d mysql
sleep 30

# Import schema
docker exec -i votify-mysql mysql -u votify_user -pSecurePassword123! pramtechvotify < database/schema.sql

# Start all services
docker-compose up -d

echo "Migration completed!"
```

## Verification Steps

### Step 1: Test Database Connection
```bash
# Test MySQL connection
mysql -u votify_user -p -h localhost pramtechvotify -e "SHOW TABLES;"
```

### Step 2: Test Application Connection
```bash
# Check if Python API can connect
curl http://localhost:5000/health

# Check if Java Services can connect
curl http://localhost:8081/api/v2/actuator/health
```

### Step 3: Verify Data Integrity
```bash
# Check if tables are created
mysql -u votify_user -p pramtechvotify -e "SELECT COUNT(*) FROM candidates;"
mysql -u votify_user -p pramtechvotify -e "SELECT COUNT(*) FROM voting_sessions;"
```

## Security Considerations

### Step 1: Update Passwords
```bash
# Change default passwords
mysql -u root -p
ALTER USER 'votify_user'@'localhost' IDENTIFIED BY 'YourNewSecurePassword123!';
ALTER USER 'votify_user'@'%' IDENTIFIED BY 'YourNewSecurePassword123!';
FLUSH PRIVILEGES;
```

### Step 2: Configure SSL (Optional)
```bash
# Enable SSL for MySQL connections
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
# Add: ssl-ca=/etc/mysql/certs/ca-cert.pem
```

### Step 3: Regular Backups
```bash
#!/bin/bash
# backup-database.sh
DATE=$(date +%Y%m%d_%H%M%S)
mysqldump -u votify_user -p pramtechvotify > backup_$DATE.sql
```

## Troubleshooting

### Common Issues:

1. **Connection Refused**
   ```bash
   sudo systemctl status mysql
   sudo systemctl restart mysql
   ```

2. **Access Denied**
   ```bash
   sudo mysql -u root -p
   GRANT ALL PRIVILEGES ON pramtechvotify.* TO 'votify_user'@'%';
   FLUSH PRIVILEGES;
   ```

3. **Port Already in Use**
   ```bash
   sudo netstat -tlnp | grep 3306
   sudo systemctl stop mysql
   sudo systemctl start mysql
   ```

## Next Steps

1. Choose your preferred option (EC2 MySQL or RDS)
2. Follow the setup steps
3. Update your application configuration
4. Test the connection
5. Deploy your application using the existing `aws-deploy.sh` script

## Cost Comparison

- **EC2 MySQL**: ~$10-20/month (t3.micro + storage)
- **RDS MySQL**: ~$15-30/month (db.t3.micro)
- **Oracle on EC2**: ~$50-100/month (more resource intensive)

MySQL is the most cost-effective option for your voting system. 