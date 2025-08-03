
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

DB_PATH = "local_test/voting_with_admin.db"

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
            return jsonify({"error": "Admin access required"}), 401
        return f(*args, **kwargs)
    return decorated_function

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "healthy", "message": "PramTech Voting API is running"})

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
            token = create_token(admin['id'])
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
        return jsonify({"error": "Session not found"}), 404
    
    session_id = session['id']
    
    # Insert vote
    cursor.execute("""
        INSERT INTO votes (session_id, candidate_id, voter_ip, voter_user_agent)
        VALUES (?, ?, ?, ?)
    """, (session_id, candidate_id, voter_ip, voter_user_agent))
    
    conn.commit()
    conn.close()
    
    return jsonify({"message": "Vote cast successfully"})

@app.route('/api/sessions/<session_code>/results', methods=['GET'])
def get_results(session_code):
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
        results.append({
            'candidate_id': row['candidate_id'],
            'candidate_name': row['candidate_name'],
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
    
    results = {}
    for row in cursor.fetchall():
        position = row['position']
        if position not in results:
            results[position] = []
        
        results[position].append({
            'candidate_id': row['candidate_id'],
            'candidate_name': row['candidate_name'],
            'description': row['description'],
            'image_url': row['image_url'],
            'vote_count': row['vote_count'],
            'rank': row['rank']
        })
    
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
    
    return jsonify({
        'total_votes': total_votes,
        'unique_voters': unique_voters,
        'active_sessions': active_sessions,
        'total_candidates': total_candidates
    })

if __name__ == '__main__':
    print("Starting PramTech Voting API on http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
