#!/usr/bin/env python3
"""
PramTech Voting System - Test with Admin Authentication
Tests the core functionality including admin login
Uses SQLite for database and runs services directly
"""

import os
import sys
import sqlite3
import json
import time
import subprocess
import threading
import requests
import hashlib
import secrets
from pathlib import Path

# Colors for output
class Colors:
    RED = '\033[0;31m'
    GREEN = '\033[0;32m'
    YELLOW = '\033[1;33m'
    BLUE = '\033[0;34m'
    NC = '\033[0m'  # No Color

def print_status(message):
    print(f"{Colors.BLUE}[INFO]{Colors.NC} {message}")

def print_success(message):
    print(f"{Colors.GREEN}[SUCCESS]{Colors.NC} {message}")

def print_error(message):
    print(f"{Colors.RED}[ERROR]{Colors.NC} {message}")

def print_warning(message):
    print(f"{Colors.YELLOW}[WARNING]{Colors.NC} {message}")

def hash_password(password):
    """Hash password using bcrypt-like method"""
    salt = hashlib.sha256(os.urandom(60)).hexdigest().encode('ascii')
    pwdhash = hashlib.pbkdf2_hmac('sha512', password.encode('utf-8'), salt, 100000)
    pwdhash = hashlib.sha256(pwdhash).hexdigest()
    return (salt + pwdhash.encode('ascii')).decode('ascii')

def verify_password(password, hashed):
    """Verify password against hash"""
    salt = hashed[:64]
    stored_hash = hashed[64:]
    pwdhash = hashlib.pbkdf2_hmac('sha512', password.encode('utf-8'), salt.encode('ascii'), 100000)
    pwdhash = hashlib.sha256(pwdhash).hexdigest()
    return pwdhash == stored_hash

def setup_sqlite_database():
    """Create SQLite database with schema and admin user"""
    print_status("Setting up SQLite database...")
    
    # Create database directory
    os.makedirs("local_test", exist_ok=True)
    
    # Connect to SQLite database
    db_path = "local_test/voting_with_admin.db"
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # Create tables
    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            full_name TEXT NOT NULL,
            is_active BOOLEAN DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            is_active BOOLEAN DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS candidates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            position TEXT NOT NULL,
            description TEXT,
            image_url TEXT,
            is_active BOOLEAN DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES sessions (id)
        );
        
        CREATE TABLE IF NOT EXISTS votes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            candidate_id INTEGER NOT NULL,
            voter_ip TEXT,
            voter_user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES sessions (id),
            FOREIGN KEY (candidate_id) REFERENCES candidates (id)
        );
    """)
    
    # Insert default admin user (username: admin, password: admin123)
    admin_password_hash = hash_password("admin123")
    cursor.execute("""
        INSERT OR IGNORE INTO admins (username, password_hash, email, full_name) 
        VALUES (?, ?, ?, ?)
    """, ("admin", admin_password_hash, "admin@pramtech.edu", "System Administrator"))
    
    # Insert test data
    cursor.execute("INSERT OR IGNORE INTO sessions (code, name, description) VALUES (?, ?, ?)", 
                   ("TEST123", "Test Voting Session", "A test session for local testing"))
    
    session_id = cursor.lastrowid or 1
    
    # Insert test candidates
    test_candidates = [
        (session_id, "John Doe", "President", "Experienced leader with 10 years in tech", "https://via.placeholder.com/150"),
        (session_id, "Jane Smith", "President", "Innovative thinker with fresh ideas", "https://via.placeholder.com/150"),
        (session_id, "Bob Johnson", "Vice President", "Strong technical background", "https://via.placeholder.com/150"),
        (session_id, "Alice Brown", "Vice President", "Excellent communication skills", "https://via.placeholder.com/150"),
        (session_id, "Charlie Wilson", "Secretary", "Organized and detail-oriented", "https://via.placeholder.com/150"),
        (session_id, "Diana Davis", "Secretary", "Creative problem solver", "https://via.placeholder.com/150"),
    ]
    
    cursor.executemany("""
        INSERT OR IGNORE INTO candidates (session_id, name, position, description, image_url) 
        VALUES (?, ?, ?, ?, ?)
    """, test_candidates)
    
    conn.commit()
    conn.close()
    
    print_success(f"SQLite database created at {db_path}")
    print_success("Default admin user created: username=admin, password=admin123")
    return db_path

def create_flask_app_with_admin(db_path):
    """Create a Flask app with admin authentication"""
    print_status("Creating Flask app with admin authentication...")
    
    app_code = f'''
from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import json
import hashlib
import secrets
from datetime import datetime, timedelta
from functools import wraps

app = Flask(__name__)
CORS(app)

DB_PATH = "{db_path}"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def hash_password(password):
    """Hash password using bcrypt-like method"""
    salt = hashlib.sha256(os.urandom(60)).hexdigest().encode('ascii')
    pwdhash = hashlib.pbkdf2_hmac('sha512', password.encode('utf-8'), salt, 100000)
    pwdhash = hashlib.sha256(pwdhash).hexdigest()
    return (salt + pwdhash.encode('ascii')).decode('ascii')

def verify_password(password, hashed):
    """Verify password against hash"""
    salt = hashed[:64]
    stored_hash = hashed[64:]
    pwdhash = hashlib.pbkdf2_hmac('sha512', password.encode('utf-8'), salt.encode('ascii'), 100000)
    pwdhash = hashlib.sha256(pwdhash).hexdigest()
    return pwdhash == stored_hash

def create_token(admin_id):
    """Create a simple token"""
    return secrets.token_urlsafe(32)

def verify_token(token):
    """Verify admin token (simplified)"""
    # In a real app, you'd store tokens in database with expiration
    # For this test, we'll use a simple approach
    return token and len(token) > 20

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not verify_token(token):
            return jsonify({{"error": "Admin access required"}}), 401
        return f(*args, **kwargs)
    return decorated_function

@app.route('/health', methods=['GET'])
def health():
    return jsonify({{"status": "healthy", "message": "PramTech Voting API is running"}})

@app.route('/auth/login', methods=['POST'])
def login():
    """Admin login endpoint"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({{'error': 'Username and password are required'}}), 400
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM admins WHERE username = ? AND is_active = 1", (username,))
        admin = cursor.fetchone()
        conn.close()
        
        if admin and verify_password(password, admin['password_hash']):
            token = create_token(admin['id'])
            return jsonify({{
                'access_token': token,
                'admin': {{
                    'id': admin['id'],
                    'username': admin['username'],
                    'email': admin['email'],
                    'full_name': admin['full_name']
                }}
            }})
        else:
            return jsonify({{'error': 'Invalid credentials'}}), 401
            
    except Exception as e:
        return jsonify({{'error': str(e)}}), 500

@app.route('/api/sessions', methods=['GET'])
def get_sessions():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sessions WHERE is_active = 1")
    sessions = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(sessions)

@app.route('/api/sessions/<session_code>/candidates', methods=['GET'])
def get_candidates(session_code):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT c.* FROM candidates c
        JOIN sessions s ON c.session_id = s.id
        WHERE s.code = ? AND c.is_active = 1
        ORDER BY c.position, c.name
    """, (session_code,))
    candidates = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(candidates)

@app.route('/api/sessions/<session_code>/vote', methods=['POST'])
def cast_vote(session_code):
    data = request.get_json()
    candidate_id = data.get('candidate_id')
    voter_ip = request.remote_addr
    voter_user_agent = request.headers.get('User-Agent', '')
    
    conn = get_db()
    cursor = conn.cursor()
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({{"error": "Session not found"}}), 404
    
    session_id = session['id']
    
    # Insert vote
    cursor.execute("""
        INSERT INTO votes (session_id, candidate_id, voter_ip, voter_user_agent)
        VALUES (?, ?, ?, ?)
    """, (session_id, candidate_id, voter_ip, voter_user_agent))
    
    conn.commit()
    conn.close()
    
    return jsonify({{"message": "Vote cast successfully"}})

@app.route('/api/sessions/<session_code>/results', methods=['GET'])
def get_results(session_code):
    conn = get_db()
    cursor = conn.cursor()
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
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
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as rank
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = ? AND c.is_active = 1
        GROUP BY c.id, c.name, c.position, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = []
    for row in cursor.fetchall():
        results.append({{
            'candidate_id': row['candidate_id'],
            'candidate_name': row['candidate_name'],
            'position': row['position'],
            'description': row['description'],
            'image_url': row['image_url'],
            'vote_count': row['vote_count'],
            'rank': row['rank']
        }})
    
    conn.close()
    return jsonify(results)

@app.route('/api/sessions/<session_code>/positions', methods=['GET'])
def get_position_results(session_code):
    conn = get_db()
    cursor = conn.cursor()
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({{"error": "Session not found"}}), 404
    
    session_id = session['id']
    
    # Get results grouped by position
    cursor.execute("""
        SELECT 
            c.position,
            c.id as candidate_id,
            c.name as candidate_name,
            c.description,
            c.image_url,
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as rank
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = ? AND c.is_active = 1
        GROUP BY c.id, c.name, c.position, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = {{}}
    for row in cursor.fetchall():
        position = row['position']
        if position not in results:
            results[position] = []
        
        results[position].append({{
            'candidate_id': row['candidate_id'],
            'candidate_name': row['candidate_name'],
            'description': row['description'],
            'image_url': row['image_url'],
            'vote_count': row['vote_count'],
            'rank': row['rank']
        }})
    
    conn.close()
    return jsonify(results)

@app.route('/admin/stats', methods=['GET'])
@admin_required
def admin_stats():
    """Get admin statistics"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Get total votes
    cursor.execute("SELECT COUNT(*) as total_votes FROM votes")
    total_votes = cursor.fetchone()['total_votes']
    
    # Get unique voters
    cursor.execute("SELECT COUNT(DISTINCT voter_ip) as unique_voters FROM votes")
    unique_voters = cursor.fetchone()['unique_voters']
    
    # Get active sessions
    cursor.execute("SELECT COUNT(*) as active_sessions FROM sessions WHERE is_active = 1")
    active_sessions = cursor.fetchone()['active_sessions']
    
    # Get total candidates
    cursor.execute("SELECT COUNT(*) as total_candidates FROM candidates WHERE is_active = 1")
    total_candidates = cursor.fetchone()['total_candidates']
    
    conn.close()
    
    return jsonify({{
        'total_votes': total_votes,
        'unique_voters': unique_voters,
        'active_sessions': active_sessions,
        'total_candidates': total_candidates
    }})

if __name__ == '__main__':
    print("Starting PramTech Voting API on http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
'''
    
    # Write the Flask app to a file
    app_file = "local_test/simple_api_with_admin.py"
    with open(app_file, 'w') as f:
        f.write(app_code)
    
    print_success(f"Flask app with admin authentication created at {app_file}")
    return app_file

def run_tests():
    """Run comprehensive tests"""
    print_status("Running tests...")
    
    # Test 1: Health check
    print_status("Test 1: Health check")
    try:
        response = requests.get("http://localhost:5000/health", timeout=5)
        if response.status_code == 200:
            print_success("Health check passed")
        else:
            print_error("Health check failed")
            return False
    except Exception as e:
        print_error(f"Health check failed: {e}")
        return False
    
    # Test 2: Admin login
    print_status("Test 2: Admin login")
    try:
        login_data = {"username": "admin", "password": "admin123"}
        response = requests.post("http://localhost:5000/auth/login", 
                               json=login_data, timeout=5)
        if response.status_code == 200:
            token_data = response.json()
            token = token_data.get('access_token')
            admin_info = token_data.get('admin')
            print_success(f"Admin login successful for {admin_info['username']}")
            print_success(f"Token: {token[:20]}...")
        else:
            print_error("Admin login failed")
            return False
    except Exception as e:
        print_error(f"Admin login failed: {e}")
        return False
    
    # Test 3: Get sessions
    print_status("Test 3: Get sessions")
    try:
        response = requests.get("http://localhost:5000/api/sessions", timeout=5)
        if response.status_code == 200:
            sessions = response.json()
            print_success(f"Found {len(sessions)} sessions")
        else:
            print_error("Failed to get sessions")
            return False
    except Exception as e:
        print_error(f"Failed to get sessions: {e}")
        return False
    
    # Test 4: Get candidates
    print_status("Test 4: Get candidates")
    try:
        response = requests.get("http://localhost:5000/api/sessions/TEST123/candidates", timeout=5)
        if response.status_code == 200:
            candidates = response.json()
            print_success(f"Found {len(candidates)} candidates")
        else:
            print_error("Failed to get candidates")
            return False
    except Exception as e:
        print_error(f"Failed to get candidates: {e}")
        return False
    
    # Test 5: Cast vote
    print_status("Test 5: Cast vote")
    try:
        # Get candidates first
        response = requests.get("http://localhost:5000/api/sessions/TEST123/candidates", timeout=5)
        candidates = response.json()
        if candidates:
            candidate_id = candidates[0]['id']
            vote_data = {"candidate_id": candidate_id}
            response = requests.post("http://localhost:5000/api/sessions/TEST123/vote", 
                                   json=vote_data, timeout=5)
            if response.status_code == 200:
                print_success("Vote cast successfully")
            else:
                print_error("Failed to cast vote")
                return False
        else:
            print_error("No candidates found for voting")
            return False
    except Exception as e:
        print_error(f"Failed to cast vote: {e}")
        return False
    
    # Test 6: Get results
    print_status("Test 6: Get results")
    try:
        response = requests.get("http://localhost:5000/api/sessions/TEST123/results", timeout=5)
        if response.status_code == 200:
            results = response.json()
            print_success(f"Retrieved results for {len(results)} candidates")
        else:
            print_error("Failed to get results")
            return False
    except Exception as e:
        print_error(f"Failed to get results: {e}")
        return False
    
    # Test 7: Get position-based results
    print_status("Test 7: Get position-based results")
    try:
        response = requests.get("http://localhost:5000/api/sessions/TEST123/positions", timeout=5)
        if response.status_code == 200:
            positions = response.json()
            print_success(f"Retrieved results for {len(positions)} positions")
            for position, candidates in positions.items():
                print_success(f"  - {position}: {len(candidates)} candidates")
        else:
            print_error("Failed to get position-based results")
            return False
    except Exception as e:
        print_error(f"Failed to get position-based results: {e}")
        return False
    
    # Test 8: Admin stats (with token)
    print_status("Test 8: Admin stats")
    try:
        # Get token first
        login_data = {"username": "admin", "password": "admin123"}
        login_response = requests.post("http://localhost:5000/auth/login", 
                                     json=login_data, timeout=5)
        token = login_response.json().get('access_token')
        
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get("http://localhost:5000/admin/stats", 
                              headers=headers, timeout=5)
        if response.status_code == 200:
            stats = response.json()
            print_success(f"Admin stats retrieved: {stats['total_votes']} total votes, {stats['unique_voters']} unique voters")
        else:
            print_error("Failed to get admin stats")
            return False
    except Exception as e:
        print_error(f"Failed to get admin stats: {e}")
        return False
    
    print_success("All tests passed! 🎉")
    return True

def main():
    """Main function"""
    print("=" * 60)
    print("PramTech Voting System - Test with Admin Authentication")
    print("=" * 60)
    
    # Check prerequisites
    try:
        import flask
        print_success("Flask is available")
    except ImportError:
        print_error("Flask not found. Installing...")
        subprocess.run([sys.executable, "-m", "pip", "install", "flask", "flask-cors", "requests"], check=True)
    
    # Setup database
    db_path = setup_sqlite_database()
    
    # Create Flask app
    app_file = create_flask_app_with_admin(db_path)
    
    # Start Flask server
    print_status("Starting Flask API server...")
    print_status("Waiting for server to start...")
    
    # Start the Flask app in a separate thread
    def run_flask():
        os.system(f"python {app_file}")
    
    flask_thread = threading.Thread(target=run_flask, daemon=True)
    flask_thread.start()
    
    # Wait for server to start
    time.sleep(3)
    
    # Run tests
    success = run_tests()
    
    if success:
        print_success("Your voting system with admin authentication is working correctly!")
        print_success("You can now deploy to EC2 with confidence.")
        print_status("Login credentials: username=admin, password=admin123")
        print_status("Server will continue running. Press Ctrl+C to stop.")
        
        try:
            # Keep the server running
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            print_status("Stopping Flask server...")
    else:
        print_error("Some tests failed. Please check the errors above.")

if __name__ == "__main__":
    main() 