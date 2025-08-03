
from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import json
from datetime import datetime

app = Flask(__name__)
CORS(app)

DB_PATH = "local_test/voting.db"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "healthy", "message": "PramTech Voting API is running"})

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
        return jsonify({"error": "Session not found"}), 404
    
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
    positions = {}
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
