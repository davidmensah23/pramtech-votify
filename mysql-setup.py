#!/usr/bin/env python3
"""
MySQL Connection Setup Helper
Helps you configure MySQL connection for the voting system
"""

import pymysql
import getpass

def test_mysql_connection():
    """Test MySQL connection with different configurations"""
    print("=" * 50)
    print("MySQL Connection Setup")
    print("=" * 50)
    
    # Common MySQL configurations to try
    configs = [
        {"host": "localhost", "user": "root", "password": ""},
        {"host": "localhost", "user": "root", "password": "root"},
        {"host": "localhost", "user": "root", "password": "password"},
        {"host": "localhost", "user": "root", "password": "admin"},
        {"host": "127.0.0.1", "user": "root", "password": ""},
        {"host": "127.0.0.1", "user": "root", "password": "root"},
    ]
    
    print("Testing common MySQL configurations...")
    
    for i, config in enumerate(configs, 1):
        print(f"\n{i}. Trying: {config['user']}@{config['host']} (password: {'*' * len(config['password']) if config['password'] else 'none'})")
        
        try:
            conn = pymysql.connect(
                host=config['host'],
                user=config['user'],
                password=config['password'],
                charset='utf8mb4',
                autocommit=True
            )
            
            print("✅ SUCCESS! Connected to MySQL")
            
            # Test creating database
            cursor = conn.cursor()
            cursor.execute("CREATE DATABASE IF NOT EXISTS pramtechvotify")
            cursor.execute("USE pramtechvotify")
            print("✅ Database 'pramtechvotify' created/accessed successfully")
            
            conn.close()
            
            # Save working config
            with open("mysql_config.txt", "w") as f:
                f.write(f"host={config['host']}\n")
                f.write(f"user={config['user']}\n")
                f.write(f"password={config['password']}\n")
            
            print(f"\n🎉 Working configuration saved to mysql_config.txt")
            print(f"Host: {config['host']}")
            print(f"User: {config['user']}")
            print(f"Password: {'*' * len(config['password']) if config['password'] else 'none'}")
            
            return config
            
        except Exception as e:
            print(f"❌ Failed: {e}")
    
    # If all configs failed, ask user for manual input
    print("\n" + "=" * 50)
    print("All common configurations failed.")
    print("Please provide your MySQL credentials manually:")
    print("=" * 50)
    
    host = input("MySQL Host (default: localhost): ").strip() or "localhost"
    user = input("MySQL User (default: root): ").strip() or "root"
    password = getpass.getpass("MySQL Password: ").strip()
    
    try:
        conn = pymysql.connect(
            host=host,
            user=user,
            password=password,
            charset='utf8mb4',
            autocommit=True
        )
        
        print("✅ SUCCESS! Connected to MySQL")
        
        # Test creating database
        cursor = conn.cursor()
        cursor.execute("CREATE DATABASE IF NOT EXISTS pramtechvotify")
        cursor.execute("USE pramtechvotify")
        print("✅ Database 'pramtechvotify' created/accessed successfully")
        
        conn.close()
        
        # Save working config
        config = {"host": host, "user": user, "password": password}
        with open("mysql_config.txt", "w") as f:
            f.write(f"host={host}\n")
            f.write(f"user={user}\n")
            f.write(f"password={password}\n")
        
        print(f"\n🎉 Working configuration saved to mysql_config.txt")
        return config
        
    except Exception as e:
        print(f"❌ Failed: {e}")
        print("\nPlease check your MySQL installation and try again.")
        return None

def show_mysql_status():
    """Show MySQL service status"""
    print("\n" + "=" * 50)
    print("MySQL Service Status")
    print("=" * 50)
    
    print("1. Check if MySQL service is running:")
    print("   - Open Services (services.msc)")
    print("   - Look for 'MySQL' or 'MySQL80' service")
    print("   - Make sure it's 'Running'")
    
    print("\n2. Common MySQL installation paths:")
    print("   - C:\\Program Files\\MySQL\\MySQL Server 9.4\\")
    print("   - C:\\Program Files\\MySQL\\MySQL Server 8.0\\")
    
    print("\n3. To start MySQL service manually:")
    print("   - Open Command Prompt as Administrator")
    print("   - Run: net start MySQL80")
    print("   - Or: net start MySQL")
    
    print("\n4. To reset MySQL root password:")
    print("   - Stop MySQL service")
    print("   - Start MySQL with: mysqld --skip-grant-tables")
    print("   - Connect and update password")
    print("   - Restart MySQL service")

if __name__ == "__main__":
    config = test_mysql_connection()
    
    if config:
        print("\n" + "=" * 50)
        print("✅ MySQL is ready for the voting system!")
        print("=" * 50)
        print("You can now run: python test-mysql.py")
    else:
        show_mysql_status() 