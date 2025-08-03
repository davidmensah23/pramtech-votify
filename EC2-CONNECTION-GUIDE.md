# EC2 Connection and Development Setup Guide

## Overview
This guide will help you connect your local development environment to your AWS EC2 instance for the PramTech Voting System.

## Prerequisites

### 1. EC2 Instance Information
- **Public IP**: Your EC2 public IP address
- **Key Pair**: Your `.pem` file for SSH access
- **Username**: Usually `ubuntu` (for Ubuntu AMI) or `ec2-user` (for Amazon Linux)

### 2. Local Tools Required
- **SSH Client**: Built into most systems
- **Code Editor**: VS Code, Cursor, or any editor with remote development
- **Git**: For version control

## Connection Methods

### Method 1: VS Code Remote Development (Recommended)

#### Step 1: Install VS Code Extensions
1. Open VS Code
2. Go to Extensions (Ctrl+Shift+X)
3. Install these extensions:
   - **Remote - SSH** (Microsoft)
   - **Remote - Containers** (Microsoft)
   - **Remote - WSL** (Microsoft)

#### Step 2: Connect to EC2
1. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
2. Type "Remote-SSH: Connect to Host"
3. Select "Add New SSH Host"
4. Enter: `ssh -i "path/to/your-key.pem" ubuntu@your-ec2-public-ip`
5. Choose SSH config file location
6. Click "Connect"

#### Step 3: Open Project on EC2
1. After connecting, click "Open Folder"
2. Navigate to your project directory
3. Start developing directly on EC2!

### Method 2: Cursor Remote Development

#### Step 1: Install Cursor Extensions
1. Open Cursor
2. Go to Extensions
3. Install:
   - **Remote - SSH** (Microsoft)
   - **Remote - Containers** (Microsoft)

#### Step 2: Connect to EC2
1. Press `Ctrl+Shift+P`
2. Type "Remote-SSH: Connect to Host"
3. Follow same steps as VS Code

### Method 3: Traditional SSH + File Transfer

#### Step 1: SSH Connection
```bash
# Connect to your EC2 instance
ssh -i "path/to/your-key.pem" ubuntu@your-ec2-public-ip
```

#### Step 2: Transfer Files
```bash
# Copy your project to EC2
scp -i "path/to/your-key.pem" -r ./pramtechvotify ubuntu@your-ec2-public-ip:~/

# Or use rsync for better performance
rsync -avz -e "ssh -i path/to/your-key.pem" ./pramtechvotify/ ubuntu@your-ec2-public-ip:~/pramtechvotify/
```

## Development Workflow Options

### Option A: Full Remote Development (Recommended)
- **Pros**: Direct access to production environment, no sync issues
- **Cons**: Requires good internet connection
- **Best for**: Production deployment and testing

### Option B: Local Development + Deployment
- **Pros**: Faster development, offline capability
- **Cons**: Need to sync changes, environment differences
- **Best for**: Feature development, debugging

### Option C: Hybrid Approach
- **Pros**: Best of both worlds
- **Cons**: More complex setup
- **Best for**: Teams with different preferences

## Quick Setup Commands

### 1. Initial EC2 Setup
```bash
# Connect to EC2
ssh -i "your-key.pem" ubuntu@your-ec2-public-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install essential tools
sudo apt install -y git curl wget unzip

# Install Docker (if not already installed)
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### 2. Clone Your Project
```bash
# On EC2, clone your repository
git clone <your-repository-url>
cd pramtechvotify

# Or if you transferred files manually
cd ~/pramtechvotify
```

### 3. Set Up MySQL Database
```bash
# Run the MySQL setup script
chmod +x setup-mysql-ec2.sh
./setup-mysql-ec2.sh
```

### 4. Deploy Application
```bash
# Run the deployment script
chmod +x aws-deploy-mysql.sh
./aws-deploy-mysql.sh
```

## VS Code/Cursor Configuration

### SSH Config File
Create/edit `~/.ssh/config`:
```
Host pramtech-ec2
    HostName your-ec2-public-ip
    User ubuntu
    IdentityFile path/to/your-key.pem
    Port 22
    ServerAliveInterval 60
    ServerAliveCountMax 3
```

### Workspace Settings
Create `.vscode/settings.json` in your project:
```json
{
    "remote.SSH.defaultExtensions": [
        "ms-python.python",
        "ms-vscode.vscode-json",
        "ms-vscode.vscode-typescript-next",
        "bradlc.vscode-tailwindcss"
    ],
    "python.defaultInterpreterPath": "/usr/bin/python3",
    "python.linting.enabled": true,
    "python.linting.pylintEnabled": true
}
```

## File Transfer Commands

### Upload Files to EC2
```bash
# Upload single file
scp -i "your-key.pem" local-file.txt ubuntu@your-ec2-public-ip:~/

# Upload directory
scp -i "your-key.pem" -r ./local-directory ubuntu@your-ec2-public-ip:~/

# Upload with progress
rsync -avz --progress -e "ssh -i your-key.pem" ./local-directory/ ubuntu@your-ec2-public-ip:~/remote-directory/
```

### Download Files from EC2
```bash
# Download single file
scp -i "your-key.pem" ubuntu@your-ec2-public-ip:~/remote-file.txt ./

# Download directory
scp -i "your-key.pem" -r ubuntu@your-ec2-public-ip:~/remote-directory ./
```

## Development Tips

### 1. Use SSH Keys for Git
```bash
# On EC2, set up SSH key for Git
ssh-keygen -t rsa -b 4096 -C "your-email@example.com"
cat ~/.ssh/id_rsa.pub
# Add this to your GitHub/GitLab SSH keys
```

### 2. Environment Variables
```bash
# Create environment-specific files
cp .env .env.local
cp .env .env.production

# Use different configs for different environments
```

### 3. Port Forwarding (for local development)
```bash
# Forward EC2 ports to local machine
ssh -i "your-key.pem" -L 5000:localhost:5000 -L 8081:localhost:8081 ubuntu@your-ec2-public-ip
```

### 4. Auto-sync with rsync
```bash
# Watch for changes and sync automatically
fswatch -o ./ | xargs -n1 -I{} rsync -avz -e "ssh -i your-key.pem" ./ ubuntu@your-ec2-public-ip:~/pramtechvotify/
```

## Troubleshooting

### Common Issues:

1. **Permission Denied**
   ```bash
   chmod 400 your-key.pem
   ```

2. **Connection Timeout**
   ```bash
   # Add to SSH config
   ServerAliveInterval 60
   ServerAliveCountMax 3
   ```

3. **Port Already in Use**
   ```bash
   # Check what's using the port
   sudo netstat -tlnp | grep :5000
   
   # Kill the process
   sudo kill -9 <PID>
   ```

4. **Docker Permission Issues**
   ```bash
   # Add user to docker group
   sudo usermod -aG docker $USER
   newgrp docker
   ```

## Security Best Practices

1. **Use SSH Keys Only**
   - Disable password authentication
   - Use strong key pairs

2. **Firewall Configuration**
   ```bash
   # Only allow necessary ports
   sudo ufw allow ssh
   sudo ufw allow 80
   sudo ufw allow 443
   sudo ufw enable
   ```

3. **Regular Updates**
   ```bash
   # Update system regularly
   sudo apt update && sudo apt upgrade -y
   ```

4. **Backup Strategy**
   ```bash
   # Set up automated backups
   crontab -e
   # Add: 0 2 * * * /home/ubuntu/backup-system.sh
   ```

## Next Steps

1. **Choose your preferred connection method**
2. **Set up SSH access**
3. **Transfer your project to EC2**
4. **Run the MySQL setup script**
5. **Deploy the application**
6. **Start developing!**

## Recommended Workflow

1. **Development**: Use VS Code/Cursor with Remote-SSH
2. **Testing**: Test directly on EC2
3. **Deployment**: Use the provided deployment scripts
4. **Monitoring**: Use the monitoring scripts
5. **Backup**: Set up automated backups

This setup gives you a professional development environment with direct access to your production server! 