#!/bin/bash

# Quick EC2 Setup Script for PramTech Voting System
# This script helps you quickly connect and set up your EC2 instance

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

main() {
    print_status "PramTech Voting System - Quick EC2 Setup"
    echo "================================================"
    echo
    
    # Check if running on Windows
    if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
        print_warning "Detected Windows environment"
        print_status "Make sure you have Git Bash, WSL, or PowerShell available"
    fi
    
    # Get EC2 information
    echo "Please provide your EC2 instance information:"
    echo
    
    read -p "Enter your EC2 Public IP: " EC2_IP
    read -p "Enter path to your .pem key file: " KEY_PATH
    read -p "Enter your EC2 username (usually 'ubuntu'): " EC2_USER
    
    # Validate inputs
    if [[ -z "$EC2_IP" || -z "$KEY_PATH" || -z "$EC2_USER" ]]; then
        print_error "All fields are required!"
        exit 1
    fi
    
    # Check if key file exists
    if [[ ! -f "$KEY_PATH" ]]; then
        print_error "Key file not found: $KEY_PATH"
        exit 1
    fi
    
    # Set proper permissions for key file
    print_status "Setting key file permissions..."
    chmod 400 "$KEY_PATH"
    print_success "Key file permissions set"
    
    # Test SSH connection
    print_status "Testing SSH connection to EC2..."
    if ssh -i "$KEY_PATH" -o ConnectTimeout=10 -o BatchMode=yes "$EC2_USER@$EC2_IP" exit 2>/dev/null; then
        print_success "SSH connection successful!"
    else
        print_error "SSH connection failed. Please check:"
        echo "  1. EC2 instance is running"
        echo "  2. Security group allows SSH (port 22)"
        echo "  3. Key file path is correct"
        echo "  4. Username is correct"
        exit 1
    fi
    
    # Create SSH config
    print_status "Creating SSH configuration..."
    SSH_CONFIG="$HOME/.ssh/config"
    mkdir -p "$HOME/.ssh"
    
    # Backup existing config
    if [[ -f "$SSH_CONFIG" ]]; then
        cp "$SSH_CONFIG" "$SSH_CONFIG.backup.$(date +%Y%m%d_%H%M%S)"
    fi
    
    # Add EC2 configuration
    cat >> "$SSH_CONFIG" << EOF

# PramTech Voting System EC2 Instance
Host pramtech-ec2
    HostName $EC2_IP
    User $EC2_USER
    IdentityFile $KEY_PATH
    Port 22
    ServerAliveInterval 60
    ServerAliveCountMax 3
    StrictHostKeyChecking no
EOF
    
    chmod 600 "$SSH_CONFIG"
    print_success "SSH configuration created"
    
    # Create connection scripts
    print_status "Creating connection scripts..."
    
    # SSH connection script
    cat > connect-ec2.sh << EOF
#!/bin/bash
# Quick connection to EC2
ssh -i "$KEY_PATH" $EC2_USER@$EC2_IP
EOF
    
    # File transfer script
    cat > upload-to-ec2.sh << EOF
#!/bin/bash
# Upload project to EC2
if [[ \$# -eq 0 ]]; then
    echo "Usage: ./upload-to-ec2.sh <local-path> [remote-path]"
    echo "Example: ./upload-to-ec2.sh ./pramtechvotify"
    exit 1
fi

LOCAL_PATH="\$1"
REMOTE_PATH="\${2:-~/pramtechvotify}"

echo "Uploading \$LOCAL_PATH to \$EC2_IP:\$REMOTE_PATH"
rsync -avz --progress -e "ssh -i $KEY_PATH" "\$LOCAL_PATH/" $EC2_USER@$EC2_IP:"\$REMOTE_PATH/"
EOF
    
    # Download script
    cat > download-from-ec2.sh << EOF
#!/bin/bash
# Download files from EC2
if [[ \$# -eq 0 ]]; then
    echo "Usage: ./download-from-ec2.sh <remote-path> [local-path]"
    echo "Example: ./download-from-ec2.sh ~/pramtechvotify"
    exit 1
fi

REMOTE_PATH="\$1"
LOCAL_PATH="\${2:-./}"

echo "Downloading from $EC2_IP:\$REMOTE_PATH to \$LOCAL_PATH"
rsync -avz --progress -e "ssh -i $KEY_PATH" $EC2_USER@$EC2_IP:"\$REMOTE_PATH/" "\$LOCAL_PATH/"
EOF
    
    # Make scripts executable
    chmod +x connect-ec2.sh upload-to-ec2.sh download-from-ec2.sh
    print_success "Connection scripts created"
    
    # Create VS Code/Cursor configuration
    print_status "Creating VS Code/Cursor configuration..."
    mkdir -p .vscode
    
    cat > .vscode/settings.json << EOF
{
    "remote.SSH.defaultExtensions": [
        "ms-python.python",
        "ms-vscode.vscode-json",
        "ms-vscode.vscode-typescript-next",
        "bradlc.vscode-tailwindcss",
        "ms-vscode.vscode-docker"
    ],
    "python.defaultInterpreterPath": "/usr/bin/python3",
    "python.linting.enabled": true,
    "python.linting.pylintEnabled": true,
    "files.exclude": {
        "**/node_modules": true,
        "**/.git": true,
        "**/__pycache__": true
    }
}
EOF
    
    cat > .vscode/launch.json << EOF
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Python: Current File",
            "type": "python",
            "request": "launch",
            "program": "\${file}",
            "console": "integratedTerminal",
            "cwd": "\${workspaceFolder}"
        }
    ]
}
EOF
    
    print_success "VS Code/Cursor configuration created"
    
    # Display next steps
    print_success "Setup completed successfully!"
    echo
    print_status "Next Steps:"
    echo
    echo "1. Connect to EC2:"
    echo "   ./connect-ec2.sh"
    echo
    echo "2. Upload your project:"
    echo "   ./upload-to-ec2.sh ./pramtechvotify"
    echo
    echo "3. Set up MySQL database:"
    echo "   ssh pramtech-ec2"
    echo "   cd pramtechvotify"
    echo "   chmod +x setup-mysql-ec2.sh"
    echo "   ./setup-mysql-ec2.sh"
    echo
    echo "4. Deploy the application:"
    echo "   chmod +x aws-deploy-mysql.sh"
    echo "   ./aws-deploy-mysql.sh"
    echo
    print_status "VS Code/Cursor Remote Development:"
    echo
    echo "1. Install Remote-SSH extension"
    echo "2. Press Ctrl+Shift+P"
    echo "3. Type 'Remote-SSH: Connect to Host'"
    echo "4. Select 'pramtech-ec2'"
    echo "5. Open your project folder"
    echo
    print_status "Useful Commands:"
    echo
    echo "  SSH to EC2:     ./connect-ec2.sh"
    echo "  Upload files:   ./upload-to-ec2.sh <local-path>"
    echo "  Download files: ./download-from-ec2.sh <remote-path>"
    echo "  Direct SSH:     ssh pramtech-ec2"
    echo
    print_warning "Remember to:"
    echo "  - Keep your .pem key file secure"
    echo "  - Change default passwords in production"
    echo "  - Set up regular backups"
    echo "  - Monitor your EC2 instance"
}

# Error handling
trap 'print_error "Setup failed. Check the logs above for details."; exit 1' ERR

# Run main function
main "$@" 