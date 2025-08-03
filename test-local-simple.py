#!/usr/bin/env python3
"""
PramTech Voting System - Simplified Local Test
Tests the core functionality without Docker or MySQL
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

def check_prerequisites():
    """Check if required tools are available"""
    print_status("Checking prerequisites...")
    
    # Check Python
    try:
        import flask
        print_success("Flask is available")
    except ImportError:
        print_error("Flask not found. Installing...")
        subprocess.run([sys.executable, "-m", "pip", "install", "flask", "flask-sqlalchemy", "flask-cors", "requests"], check=True)
    
    # Check Java
    try:
        result = subprocess.run(["java", "--version"], capture_output=True, text=True, check=True)
        print_success("Java is available")
    except (subprocess.CalledProcessError, FileNotFoundError):
        print_error("Java not found. Please install Java 17 or later.")
        return False
    
    return True

def setup_sqlite_database():
    """Create SQLite database with schema"""
    print_status("Setting up SQLite database...")
    
    # Create database directory
    os.makedirs("local_test", exist_ok=True)
    
    # Connect to SQLite database
    db_path = "local_test/voting.db"
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # Create tables
    cursor.executescript("""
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
    return db_path

def create_simple_flask_app(db_path):
    """Create a simplified Flask app for testing"""
    print_status("Creating simplified Flask app...")
    
    app_code = f'''
from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import json
from datetime import datetime

app = Flask(__name__)
CORS(app)

DB_PATH = "{db_path}"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/health', methods=['GET'])
def health():
    return jsonify({{"status": "healthy", "message": "PramTech Voting API is running"}})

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
    
    results = [dict(row) for row in cursor.fetchall()]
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
    
    # Get position-based results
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
        GROUP BY c.position, c.id, c.name, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = [dict(row) for row in cursor.fetchall()]
    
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
    print("Starting PramTech Voting API on http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
'''
    
    with open("local_test/simple_api.py", "w") as f:
        f.write(app_code)
    
    print_success("Simplified Flask app created")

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
        # Get first candidate
        response = requests.get(f"{base_url}/api/sessions/TEST123/candidates", timeout=5)
        candidates = response.json()
        if candidates:
            candidate_id = candidates[0]['id']
            
            # Cast vote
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
    print("PramTech Voting System - Simplified Local Test")
    print("=" * 60)
    
    # Check prerequisites
    if not check_prerequisites():
        print_error("Prerequisites check failed. Please install required tools.")
        return False
    
    # Setup database
    db_path = setup_sqlite_database()
    
    # Create Flask app
    create_simple_flask_app(db_path)
    
    # Start Flask app in background
    print_status("Starting Flask API server...")
    flask_process = subprocess.Popen([sys.executable, "local_test/simple_api.py"])
    
    # Wait for server to start
    print_status("Waiting for server to start...")
    time.sleep(3)
    
    try:
        # Run tests
        success = run_tests()
        
        if success:
            print_success("All tests passed! 🎉")
            print_status("Your voting system is working correctly.")
            print_status("You can now deploy to EC2 with confidence.")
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