#!/usr/bin/env python3
"""
Complete PramTech Voting System API
Supports admin authentication, session management, candidate management, and voting
"""

import os
import sqlite3
import json
import hashlib
import secrets
import string
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import uuid

app = Flask(__name__)
CORS(app)

# Configuration
DB_PATH = "voting_system.db"
UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database with schema"""
    conn = get_db()
    cursor = conn.cursor()
    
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
            course TEXT,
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
    
    # Create default admin user if not exists
    admin_password_hash = hash_password("admin123")
    cursor.execute("""
        INSERT OR IGNORE INTO admins (username, password_hash, email, full_name) 
        VALUES (?, ?, ?, ?)
    """, ("admin", admin_password_hash, "admin@pramtech.edu", "System Administrator"))
    
    conn.commit()
    conn.close()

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

def generate_session_code():
    """Generate a unique 6-character session code"""
    chars = string.ascii_uppercase + string.digits
    while True:
        code = ''.join(secrets.choice(chars) for _ in range(6))
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM sessions WHERE code = ?", (code,))
        if not cursor.fetchone():
            conn.close()
            return code
        conn.close()

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not verify_token(token):
            return jsonify({"error": "Admin access required"}), 401
        return f(*args, **kwargs)
    return decorated_function

def verify_token(token):
    """Verify admin token (simplified)"""
    # In a real app, you'd store tokens in database with expiration
    return token and len(token) > 20

# Health check
@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "healthy", "message": "PramTech Voting API is running"})

# Admin authentication
@app.route('/auth/login', methods=['POST'])
def login():
    """Admin login endpoint"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM admins WHERE username = ? AND is_active = 1", (username,))
        admin = cursor.fetchone()
        conn.close()
        
        if admin and verify_password(password, admin['password_hash']):
            token = secrets.token_urlsafe(32)
            return jsonify({
                'access_token': token,
                'admin': {
                    'id': admin['id'],
                    'username': admin['username'],
                    'email': admin['email'],
                    'full_name': admin['full_name']
                }
            })
        else:
            return jsonify({'error': 'Invalid credentials'}), 401
            
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Session management
@app.route('/api/sessions', methods=['GET'])
def get_sessions():
    """Get all sessions"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sessions ORDER BY created_at DESC")
    sessions = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(sessions)

@app.route('/api/sessions/<session_code>', methods=['GET'])
def get_session(session_code):
    """Get specific session"""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sessions WHERE code = ?", (session_code,))
    session = cursor.fetchone()
    conn.close()
    
    if not session:
        return jsonify({"error": "Session not found"}), 404
    
    return jsonify(dict(session))

@app.route('/admin/sessions', methods=['POST'])
@admin_required
def create_session():
    """Create new voting session"""
    try:
        data = request.get_json()
        name = data.get('name')
        description = data.get('description', '')
        
        if not name:
            return jsonify({'error': 'Session name is required'}), 400
        
        code = generate_session_code()
        
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO sessions (code, name, description) 
            VALUES (?, ?, ?)
        """, (code, name, description))
        
        session_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return jsonify({
            'id': session_id,
            'code': code,
            'name': name,
            'description': description,
            'is_active': True,
            'created_at': datetime.now().isoformat()
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/admin/sessions/<session_code>/toggle', methods=['POST'])
@admin_required
def toggle_session(session_code):
    """Toggle session active status"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Get current status
        cursor.execute("SELECT is_active FROM sessions WHERE code = ?", (session_code,))
        session = cursor.fetchone()
        
        if not session:
            conn.close()
            return jsonify({"error": "Session not found"}), 404
        
        # Toggle status
        new_status = not session['is_active']
        cursor.execute("UPDATE sessions SET is_active = ? WHERE code = ?", (new_status, session_code))
        conn.commit()
        conn.close()
        
        return jsonify({"message": "Session status updated", "is_active": new_status})
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Candidate management
@app.route('/api/sessions/<session_code>/candidates', methods=['GET'])
def get_candidates(session_code):
    """Get candidates for a session"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({"error": "Session not found"}), 404
    
    session_id = session['id']
    
    cursor.execute("""
        SELECT * FROM candidates 
        WHERE session_id = ? AND is_active = 1 
        ORDER BY position, name
    """, (session_id,))
    candidates = [dict(row) for row in cursor.fetchall()]
    conn.close()
    
    return jsonify(candidates)

@app.route('/admin/sessions/<session_code>/candidates', methods=['POST'])
@admin_required
def add_candidate(session_code):
    """Add candidate to session"""
    try:
        # Get session_id
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
        session = cursor.fetchone()
        if not session:
            conn.close()
            return jsonify({"error": "Session not found"}), 404
        
        session_id = session['id']
        
        # Handle form data
        name = request.form.get('name')
        course = request.form.get('course')
        position = request.form.get('position')
        description = request.form.get('description', '')
        
        if not name or not course or not position:
            conn.close()
            return jsonify({'error': 'Name, course, and position are required'}), 400
        
        # Handle image upload
        image_url = None
        if 'image' in request.files:
            file = request.files['image']
            if file and file.filename:
                filename = f"{uuid.uuid4()}_{file.filename}"
                filepath = os.path.join(UPLOAD_FOLDER, filename)
                file.save(filepath)
                image_url = f"/uploads/{filename}"
        
        # Insert candidate
        cursor.execute("""
            INSERT INTO candidates (session_id, name, course, position, description, image_url) 
            VALUES (?, ?, ?, ?, ?, ?)
        """, (session_id, name, course, position, description, image_url))
        
        candidate_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return jsonify({
            'id': candidate_id,
            'session_id': session_id,
            'name': name,
            'course': course,
            'position': position,
            'description': description,
            'image_url': image_url,
            'is_active': True,
            'created_at': datetime.now().isoformat()
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/admin/candidates/<int:candidate_id>', methods=['DELETE'])
@admin_required
def delete_candidate(candidate_id):
    """Delete candidate"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("UPDATE candidates SET is_active = 0 WHERE id = ?", (candidate_id,))
        conn.commit()
        conn.close()
        
        return jsonify({"message": "Candidate deleted successfully"})
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Voting
@app.route('/api/sessions/<session_code>/vote', methods=['POST'])
def cast_vote(session_code):
    """Cast a vote"""
    try:
        data = request.get_json()
        candidate_id = data.get('candidate_id')
        
        if not candidate_id:
            return jsonify({"error": "Candidate ID is required"}), 400
        
        conn = get_db()
        cursor = conn.cursor()
        
        # Get session_id and verify session is active
        cursor.execute("SELECT id, is_active FROM sessions WHERE code = ?", (session_code,))
        session = cursor.fetchone()
        if not session:
            conn.close()
            return jsonify({"error": "Session not found"}), 404
        
        if not session['is_active']:
            conn.close()
            return jsonify({"error": "Voting session is not active"}), 400
        
        session_id = session['id']
        
        # Verify candidate exists and belongs to this session
        cursor.execute("""
            SELECT id FROM candidates 
            WHERE id = ? AND session_id = ? AND is_active = 1
        """, (candidate_id, session_id))
        candidate = cursor.fetchone()
        
        if not candidate:
            conn.close()
            return jsonify({"error": "Invalid candidate"}), 400
        
        # Insert vote
        voter_ip = request.remote_addr
        voter_user_agent = request.headers.get('User-Agent', '')
        
        cursor.execute("""
            INSERT INTO votes (session_id, candidate_id, voter_ip, voter_user_agent)
            VALUES (?, ?, ?, ?)
        """, (session_id, candidate_id, voter_ip, voter_user_agent))
        
        conn.commit()
        conn.close()
        
        return jsonify({"message": "Vote cast successfully"})
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Results
@app.route('/api/sessions/<session_code>/results', methods=['GET'])
def get_results(session_code):
    """Get voting results"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({"error": "Session not found"}), 404
    
    session_id = session['id']
    
    # Get results with rankings
    cursor.execute("""
        SELECT 
            c.id as candidate_id,
            c.name as candidate_name,
            c.course,
            c.position,
            c.description,
            c.image_url,
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as rank
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = ? AND c.is_active = 1
        GROUP BY c.id, c.name, c.course, c.position, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = []
    for row in cursor.fetchall():
        results.append({
            'candidate_id': row['candidate_id'],
            'candidate_name': row['candidate_name'],
            'course': row['course'],
            'position': row['position'],
            'description': row['description'],
            'image_url': row['image_url'],
            'vote_count': row['vote_count'],
            'rank': row['rank']
        })
    
    conn.close()
    return jsonify(results)

@app.route('/api/sessions/<session_code>/positions', methods=['GET'])
def get_position_results(session_code):
    """Get results grouped by position"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Get session_id
    cursor.execute("SELECT id FROM sessions WHERE code = ?", (session_code,))
    session = cursor.fetchone()
    if not session:
        conn.close()
        return jsonify({"error": "Session not found"}), 404
    
    session_id = session['id']
    
    # Get results grouped by position
    cursor.execute("""
        SELECT 
            c.position,
            c.id as candidate_id,
            c.name as candidate_name,
            c.course,
            c.description,
            c.image_url,
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as rank
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = ? AND c.is_active = 1
        GROUP BY c.id, c.name, c.course, c.position, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
    """, (session_id,))
    
    results = {}
    for row in cursor.fetchall():
        position = row['position']
        if position not in results:
            results[position] = []
        
        results[position].append({
            'candidate_id': row['candidate_id'],
            'candidate_name': row['candidate_name'],
            'course': row['course'],
            'description': row['description'],
            'image_url': row['image_url'],
            'vote_count': row['vote_count'],
            'rank': row['rank']
        })
    
    conn.close()
    return jsonify(results)

# Admin statistics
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
    
    return jsonify({
        'total_votes': total_votes,
        'unique_voters': unique_voters,
        'active_sessions': active_sessions,
        'total_candidates': total_candidates
    })

# File serving
@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

if __name__ == '__main__':
    init_db()
    print("Starting PramTech Voting API on http://localhost:5000")
    print("Default admin credentials: username=admin, password=admin123")
    app.run(host='0.0.0.0', port=5000, debug=True) 