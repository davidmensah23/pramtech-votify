#!/bin/bash

# EC2 Connection Troubleshooting Script
# This script helps diagnose connection issues with your EC2 instance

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

main() {
    print_status "EC2 Connection Troubleshooting"
    echo "===================================="
    echo
    
    # Get EC2 information
    read -p "Enter your EC2 Public IP: " EC2_IP
    read -p "Enter path to your .pem key file: " KEY_PATH
    read -p "Enter your EC2 username (usually 'ubuntu'): " EC2_USER
    
    print_status "Testing connection to $EC2_IP..."
    echo
    
    # Test 1: Basic connectivity
    print_status "1. Testing basic connectivity..."
    if ping -c 3 "$EC2_IP" >/dev/null 2>&1; then
        print_success "Ping successful - EC2 instance is reachable"
    else
        print_error "Ping failed - Check if EC2 instance is running"
        echo "   Go to AWS Console > EC2 > Instances"
        echo "   Verify instance is in 'running' state"
        return 1
    fi
    
    # Test 2: Port 22 connectivity
    print_status "2. Testing SSH port (22) connectivity..."
    if timeout 10 bash -c "</dev/tcp/$EC2_IP/22" 2>/dev/null; then
        print_success "Port 22 is open and accepting connections"
    else
        print_error "Port 22 is not accessible"
        echo "   This indicates a security group issue"
        echo "   Check your EC2 security group configuration"
    fi
    
    # Test 3: SSH connection with verbose output
    print_status "3. Testing SSH connection..."
    if [[ -f "$KEY_PATH" ]]; then
        chmod 400 "$KEY_PATH"
        print_status "Attempting SSH connection with verbose output..."
        ssh -i "$KEY_PATH" -o ConnectTimeout=10 -o BatchMode=yes -v "$EC2_USER@$EC2_IP" exit 2>&1 | head -20
    else
        print_error "Key file not found: $KEY_PATH"
    fi
    
    echo
    print_status "Common Solutions:"
    echo
    echo "1. Check EC2 Security Group:"
    echo "   - Go to AWS Console > EC2 > Security Groups"
    echo "   - Find your instance's security group"
    echo "   - Ensure inbound rule allows SSH (port 22) from your IP"
    echo
    echo "2. Check EC2 Instance State:"
    echo "   - Go to AWS Console > EC2 > Instances"
    echo "   - Verify instance is 'running'"
    echo "   - Check if there are any status checks failing"
    echo
    echo "3. Check Key Pair:"
    echo "   - Verify you're using the correct .pem file"
    echo "   - Ensure key file has correct permissions (400)"
    echo
    echo "4. Check Network ACLs:"
    echo "   - Go to AWS Console > VPC > Network ACLs"
    echo "   - Ensure inbound rules allow port 22"
    echo
    echo "5. Check Route Tables:"
    echo "   - Ensure your subnet has internet connectivity"
    echo "   - Check if instance is in a public subnet"
}

# Run main function
main "$@" 