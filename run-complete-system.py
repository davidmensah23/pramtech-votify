#!/usr/bin/env python3
"""
Complete PramTech Voting System Runner
This script runs the complete voting system with all functionality
"""

import os
import sys
import subprocess
import time
import threading
import requests
from pathlib import Path

def print_status(message):
    print(f"\033[94m[INFO]\033[0m {message}")

def print_success(message):
    print(f"\033[92m[SUCCESS]\033[0m {message}")

def print_error(message):
    print(f"\033[91m[ERROR]\033[0m {message}")

def print_warning(message):
    print(f"\033[93m[WARNING]\033[0m {message}")

def check_dependencies():
    """Check if required dependencies are installed"""
    print_status("Checking dependencies...")
    
    try:
        import flask
        import flask_cors
        print_success("Flask and Flask-CORS are available")
    except ImportError:
        print_error("Flask or Flask-CORS not found. Installing...")
        subprocess.run([sys.executable, "-m", "pip", "install", "flask", "flask-cors"], check=True)
        print_success("Dependencies installed")

def run_api_server():
    """Run the Flask API server"""
    print_status("Starting Flask API server...")
    subprocess.run([sys.executable, "complete-voting-api.py"])

def test_system():
    """Test the complete system"""
    print_status("Testing system functionality...")
    
    # Wait for server to start
    time.sleep(3)
    
    try:
        # Test health check
        response = requests.get("http://localhost:5000/health", timeout=5)
        if response.status_code == 200:
            print_success("API server is running")
        else:
            print_error("API server health check failed")
            return False
    except Exception as e:
        print_error(f"API server test failed: {e}")
        return False
    
    try:
        # Test admin login
        login_data = {"username": "admin", "password": "admin123"}
        response = requests.post("http://localhost:5000/auth/login", json=login_data, timeout=5)
        if response.status_code == 200:
            token_data = response.json()
            token = token_data.get('access_token')
            admin_info = token_data.get('admin')
            print_success(f"Admin login successful: {admin_info['username']}")
        else:
            print_error("Admin login failed")
            return False
    except Exception as e:
        print_error(f"Admin login test failed: {e}")
        return False
    
    return True

def main():
    """Main function"""
    print("=" * 60)
    print("PramTech Voting System - Complete System")
    print("=" * 60)
    
    # Check dependencies
    check_dependencies()
    
    # Test system
    if test_system():
        print_success("System is ready!")
        print_status("You can now:")
        print_status("1. Open http://localhost:5000 in your browser")
        print_status("2. Click 'Admin Login' to access admin panel")
        print_status("3. Login with username=admin, password=admin123")
        print_status("4. Create voting sessions and add candidates")
        print_status("5. Share voting IDs with voters")
        print_status("6. Voters can cast votes at the voting interface")
        
        print_status("Starting API server...")
        run_api_server()
    else:
        print_error("System test failed. Please check the errors above.")

if __name__ == "__main__":
    main() 