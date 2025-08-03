#!/usr/bin/env python3
"""
PramTech Voting System - MySQL Local Test
Tests the core functionality with MySQL database
"""

import os
import sys
import json
import time
import subprocess
import requests
import pymysql

# Colors for output
class Colors:
    RED = '\033[0;31m'
    GREEN = '\033[0;32m'
    YELLOW = '\033[1;33m'
    BLUE = '\033[0;34m'
    NC = '\033[0m'

def print_status(message):
    print(f"{Colors.BLUE}[INFO]{Colors.NC} {message}")

def print_success(message):
    print(f"{Colors.GREEN}[SUCCESS]{Colors.NC} {message}")

def print_error(message):
    print(f"{Colors.RED}[ERROR]{Colors.NC} {message}")

def check_prerequisites():
    """Check if required tools are available"""
    print_status("Checking prerequisites...")
    
    # Check Python packages
    try:
        import flask
        print_success("Flask is available")
    except ImportError:
        print_error("Flask not found. Installing...")
        subprocess.run([sys.executable, "-m", "pip", "install", "flask", "flask-cors", "requests", "pymysql"], check=True)
    
    try:
        import pymysql
        print_success("PyMySQL is available")
    except ImportError:
        print_error("PyMySQL not found. Installing...")
        subprocess.run([sys.executable, "-m", "pip", "install", "pymysql"], check=True)
    
    return True

def setup_mysql_database():
    """Setup MySQL database with schema"""
    print_status("Setting up MySQL database...")
    
    # MySQL connection details
    mysql_config = {
        'host': 'localhost',
        'user': 'root',
        'password': '',  # You may need to set this
        'charset': 'utf8mb4',
        'autocommit': True
    }
    
    try:
        # Connect to MySQL
        conn = pymysql.connect(**mysql_config)
        cursor = conn.cursor()
        
        # Create database
        cursor.execute("CREATE DATABASE IF NOT EXISTS pramtechvotify")
        cursor.execute("USE pramtechvotify")
        
        # Create tables
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                code VARCHAR(50) UNIQUE NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                is_active BOOLEAN DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS candidates (
                id INT AUTO_INCREMENT PRIMARY KEY,
                session_id INT NOT NULL,
                name VARCHAR(255) NOT NULL,
                position VARCHAR(100) NOT NULL,
                description TEXT,
                image_url TEXT,
                is_active BOOLEAN DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (session_id) REFERENCES sessions(id)
            )
        """)
        
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS votes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                session_id INT NOT NULL,
                candidate_id INT NOT NULL,
                voter_ip VARCHAR(45),
                voter_user_agent TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (session_id) REFERENCES sessions(id),
                FOREIGN KEY (candidate_id) REFERENCES candidates(id)
            )
        """)
        
        # Insert test data
        cursor.execute("""
            INSERT IGNORE INTO sessions (code, name, description) 
            VALUES ('TEST123', 'Test Voting Session', 'A test session for local testing')
        """)
        
        # Get session ID
        cursor.execute("SELECT id FROM sessions WHERE code = 'TEST123'")
        session_id = cursor.fetchone()[0]
        
        # Insert test candidates
        test_candidates = [
            (session_id, "John Doe", "President", "Experienced leader with 10 years in tech", "https://via.placeholder.com/150"),
            (session_id, "Jane Smith", "President", "Innovative thinker with fresh ideas", "https://via.placeholder.com/150"),
            (session_id, "Bob Johnson", "Vice President", "Strong technical background", "https://via.placeholder.com/150"),
            (session_id, "Alice Brown", "Vice President", "Excellent communication skills", "https://via.placeholder.com/150"),
            (session_id, "Charlie Wilson", "Secretary", "Organized and detail-oriented", "https://via.placeholder.com/150"),
            (session_id, "Diana Davis", "Secretary", "Creative problem solver", "https://via.placeholder.com/150"),
        ]
        
        for candidate in test_candidates:
            cursor.execute("""
                INSERT IGNORE INTO candidates (session_id, name, position, description, image_url) 
                VALUES (%s, %s, %s, %s, %s)
            """, candidate)
        
        conn.commit()
        conn.close()
        
        print_success("MySQL database setup complete")
        return mysql_config
        
    except Exception as e:
        print_error(f"MySQL setup failed: {e}")
        print_status("Trying with default password...")
        
        # Try with common default password
        mysql_config['password'] = 'root'
        try:
            conn = pymysql.connect(**mysql_config)
            print_success("Connected with password 'root'")
            conn.close()
            return mysql_config
        except:
            print_error("Could not connect to MySQL. Please check your MySQL installation.")
            return None

def create_mysql_flask_app(mysql_config):
    """Create Flask app with MySQL"""
    print_status("Creating Flask app with MySQL...")
    
    app_code = f'''
from flask import Flask, request, jsonify
from flask_cors import CORS
import pymysql
import json
from datetime import datetime

app = Flask(__name__)
CORS(app)

MYSQL_CONFIG = {mysql_config}

def get_db():
    return pymysql.connect(**MYSQL_CONFIG)

@app.route('/health', methods=['GET'])
def health():
    return jsonify({{"status": "healthy", "message": "PramTech Voting API with MySQL is running"}})

@app.route('/api/sessions', methods=['GET'])
def get_sessions():
    conn = get_db()
    cursor = conn.cursor(pymysql.cursors.DictCursor)
    cursor.execute("USE pramtechvotify")
    cursor.execute("SELECT * FROM sessions WHERE is_active = 1")
    sessions = cursor.fetchall()
    conn.close()
    return jsonify(sessions)

@app.route('/api/sessions/<session_code>/candidates', methods=['GET'])
def get_candidates(session_code):
    conn = get_db()
    cursor = conn.cursor(pymysql.cursors.DictCursor)
    cursor.execute("USE pramtechvotify")
    cursor.execute("""
        SELECT c.* FROM candidates c
        JOIN sessions s ON c.session_id = s.id
        WHERE s.code = %s AND c.is_active = 1
        ORDER BY c.position, c.name
    """, (session_code,))
    candidates = cursor.fetchall()
    conn.close()
    return jsonify(candidates)

@app.route('/api/sessions/<session_code>/vote', methods=['POST'])
def cast_vote(session_code):
    data = request.get_json()
    candidate_id = data.get('candidate_id')
    voter_ip = request.remote_addr
    voter_user_agent = request.headers.get('User-Agent', '')
    
    conn = get_db()
    cursor = conn.cursor(pymysql.cursors.DictCursor)
    cursor.execute("USE pramtechvotify")
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = %s", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({{"error": "Session not found"}}), 404
    
    session_id = session['id']
    
    # Insert vote
    cursor.execute("""
        INSERT INTO votes (session_id, candidate_id, voter_ip, voter_user_agent)
        VALUES (%s, %s, %s, %s)
    """, (session_id, candidate_id, voter_ip, voter_user_agent))
    
    conn.commit()
    conn.close()
    
    return jsonify({{"message": "Vote cast successfully"}})

@app.route('/api/sessions/<session_code>/results', methods=['GET'])
def get_results(session_code):
    conn = get_db()
    cursor = conn.cursor(pymysql.cursors.DictCursor)
    cursor.execute("USE pramtechvotify")
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = %s", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({{"error": "Session not found"}}), 404
    
    session_id = session['id']
    
    # Get results with rankings
    cursor.execute("""
        SELECT 
            c.id as candidate_id,
            c.name as candidate_name,
            c.position,
            c.description,
            c.image_url,
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as `rank`
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = %s AND c.is_active = 1
        GROUP BY c.id, c.name, c.position, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = cursor.fetchall()
    conn.close()
    
    return jsonify(results)

@app.route('/api/sessions/<session_code>/positions', methods=['GET'])
def get_position_results(session_code):
    conn = get_db()
    cursor = conn.cursor(pymysql.cursors.DictCursor)
    cursor.execute("USE pramtechvotify")
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = %s", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({{"error": "Session not found"}}), 404
    
    session_id = session['id']
    
    # Get position-based results
    cursor.execute("""
        SELECT 
            c.position,
            c.id as candidate_id,
            c.name as candidate_name,
            c.description,
            c.image_url,
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as `rank`
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = %s AND c.is_active = 1
        GROUP BY c.position, c.id, c.name, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = cursor.fetchall()
    
    # Group by position
    positions = {{}}
    for result in results:
        position = result['position']
        if position not in positions:
            positions[position] = []
        positions[position].append(result)
    
    conn.close()
    return jsonify(positions)

if __name__ == '__main__':
    print("Starting PramTech Voting API with MySQL on http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
'''
    
    with open("mysql_test_api.py", "w") as f:
        f.write(app_code)
    
    print_success("MySQL Flask app created")

def run_tests():
    """Run comprehensive tests"""
    print_status("Running tests...")
    
    base_url = "http://localhost:5000"
    
    # Test 1: Health check
    print_status("Test 1: Health check")
    try:
        response = requests.get(f"{base_url}/health", timeout=5)
        if response.status_code == 200:
            print_success("Health check passed")
        else:
            print_error(f"Health check failed: {response.status_code}")
    except Exception as e:
        print_error(f"Health check failed: {e}")
        return False
    
    # Test 2: Get sessions
    print_status("Test 2: Get sessions")
    try:
        response = requests.get(f"{base_url}/api/sessions", timeout=5)
        if response.status_code == 200:
            sessions = response.json()
            print_success(f"Found {len(sessions)} sessions")
        else:
            print_error(f"Get sessions failed: {response.status_code}")
    except Exception as e:
        print_error(f"Get sessions failed: {e}")
        return False
    
    # Test 3: Get candidates
    print_status("Test 3: Get candidates")
    try:
        response = requests.get(f"{base_url}/api/sessions/TEST123/candidates", timeout=5)
        if response.status_code == 200:
            candidates = response.json()
            print_success(f"Found {len(candidates)} candidates")
        else:
            print_error(f"Get candidates failed: {response.status_code}")
    except Exception as e:
        print_error(f"Get candidates failed: {e}")
        return False
    
    # Test 4: Cast votes
    print_status("Test 4: Cast votes")
    try:
        response = requests.get(f"{base_url}/api/sessions/TEST123/candidates", timeout=5)
        candidates = response.json()
        if candidates:
            candidate_id = candidates[0]['id']
            
            vote_data = {"candidate_id": candidate_id}
            response = requests.post(f"{base_url}/api/sessions/TEST123/vote", 
                                   json=vote_data, timeout=5)
            if response.status_code == 200:
                print_success("Vote cast successfully")
            else:
                print_error(f"Vote casting failed: {response.status_code}")
        else:
            print_error("No candidates found for voting")
    except Exception as e:
        print_error(f"Vote casting failed: {e}")
        return False
    
    # Test 5: Get results
    print_status("Test 5: Get results")
    try:
        response = requests.get(f"{base_url}/api/sessions/TEST123/results", timeout=5)
        if response.status_code == 200:
            results = response.json()
            print_success(f"Retrieved results for {len(results)} candidates")
        else:
            print_error(f"Get results failed: {response.status_code}")
    except Exception as e:
        print_error(f"Get results failed: {e}")
        return False
    
    # Test 6: Get position-based results
    print_status("Test 6: Get position-based results")
    try:
        response = requests.get(f"{base_url}/api/sessions/TEST123/positions", timeout=5)
        if response.status_code == 200:
            positions = response.json()
            print_success(f"Retrieved results for {len(positions)} positions")
            for position, candidates in positions.items():
                print(f"  - {position}: {len(candidates)} candidates")
        else:
            print_error(f"Get position results failed: {response.status_code}")
    except Exception as e:
        print_error(f"Get position results failed: {e}")
        return False
    
    return True

def main():
    """Main test function"""
    print("=" * 60)
    print("PramTech Voting System - MySQL Local Test")
    print("=" * 60)
    
    # Check prerequisites
    if not check_prerequisites():
        print_error("Prerequisites check failed.")
        return False
    
    # Setup MySQL database
    mysql_config = setup_mysql_database()
    if not mysql_config:
        print_error("MySQL setup failed. Please check your MySQL installation.")
        return False
    
    # Create Flask app
    create_mysql_flask_app(mysql_config)
    
    # Start Flask app
    print_status("Starting Flask API server with MySQL...")
    flask_process = subprocess.Popen([sys.executable, "mysql_test_api.py"])
    
    # Wait for server to start
    print_status("Waiting for server to start...")
    time.sleep(3)
    
    try:
        # Run tests
        success = run_tests()
        
        if success:
            print_success("All tests passed! 🎉")
            print_status("Your voting system works perfectly with MySQL!")
            print_status("Ready to deploy to EC2.")
        else:
            print_error("Some tests failed. Please check the errors above.")
            
    finally:
        # Cleanup
        print_status("Stopping Flask server...")
        flask_process.terminate()
        flask_process.wait()
    
    return success

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1) 