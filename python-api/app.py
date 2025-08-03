#!/usr/bin/env python3
"""
PramtechVotify - Flask API Server
Main application file for the voting system API
"""

import os
import bcrypt
import redis
import json
from datetime import datetime, timedelta
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from flask_sqlalchemy import SQLAlchemy
from marshmallow import Schema, fields, ValidationError
import cx_Oracle

# Load environment variables
load_dotenv()

# Initialize Oracle client
cx_Oracle.init_oracle_client(lib_dir=None, config_dir=None)

app = Flask(__name__)
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'your-secret-key-change-in-production')
app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'your-jwt-secret-key-change-in-production')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)

# Oracle Database Configuration
app.config['SQLALCHEMY_DATABASE_URI'] = os.getenv('DATABASE_URL', 
    'oracle+cx_oracle://votify_user:SecurePassword123!@localhost:1521/XE')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {
    'pool_size': 10,
    'pool_recycle': 3600,
    'pool_pre_ping': True
}

# Initialize extensions
CORS(app)
jwt = JWTManager(app)
db = SQLAlchemy(app)

# Redis configuration
redis_client = redis.Redis(
    host=os.getenv('REDIS_HOST', 'localhost'),
    port=int(os.getenv('REDIS_PORT', 6379)),
    db=0,
    decode_responses=True
)

# Database Models
class Admin(db.Model):
    __tablename__ = 'admins'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    email = db.Column(db.String(100), unique=True, nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class VotingSession(db.Model):
    __tablename__ = 'voting_sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    session_code = db.Column(db.String(20), unique=True, nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    start_time = db.Column(db.DateTime, nullable=False)
    end_time = db.Column(db.DateTime, nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    max_votes_per_voter = db.Column(db.Integer, default=1)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Candidate(db.Model):
    __tablename__ = 'candidates'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('voting_sessions.id', ondelete='CASCADE'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    position = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    image_url = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Vote(db.Model):
    __tablename__ = 'votes'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('voting_sessions.id', ondelete='CASCADE'), nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey('candidates.id', ondelete='CASCADE'), nullable=False)
    voter_ip = db.Column(db.String(45))
    voter_user_agent = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class VoteLog(db.Model):
    __tablename__ = 'vote_log'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('voting_sessions.id', ondelete='CASCADE'), nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey('candidates.id', ondelete='CASCADE'), nullable=False)
    action = db.Column(db.String(20), nullable=False)  # 'CAST', 'DELETE', 'MODIFY'
    voter_ip = db.Column(db.String(45))
    voter_user_agent = db.Column(db.String(500))
    admin_id = db.Column(db.Integer, db.ForeignKey('admins.id', ondelete='SET NULL'))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

# Marshmallow Schemas
class AdminSchema(Schema):
    id = fields.Int(dump_only=True)
    username = fields.Str(required=True)
    email = fields.Str(required=True)
    full_name = fields.Str(required=True)
    is_active = fields.Bool(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class VotingSessionSchema(Schema):
    id = fields.Int(dump_only=True)
    session_code = fields.Str(required=True)
    title = fields.Str(required=True)
    description = fields.Str()
    start_time = fields.DateTime(required=True)
    end_time = fields.DateTime(required=True)
    is_active = fields.Bool(dump_only=True)
    max_votes_per_voter = fields.Int()
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class CandidateSchema(Schema):
    id = fields.Int(dump_only=True)
    session_id = fields.Int(required=True)
    name = fields.Str(required=True)
    position = fields.Str(required=True)
    description = fields.Str()
    image_url = fields.Str()
    is_active = fields.Bool(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class VoteSchema(Schema):
    id = fields.Int(dump_only=True)
    session_id = fields.Int(required=True)
    candidate_id = fields.Int(required=True)
    voter_ip = fields.Str()
    voter_user_agent = fields.Str()
    created_at = fields.DateTime(dump_only=True)

# Utility functions
def hash_password(password):
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password, hashed):
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def get_vote_counts(session_id):
    """Get vote counts for a session with Redis caching"""
    cache_key = f"vote_counts:{session_id}"
    
    # Try to get from cache first
    cached_data = redis_client.get(cache_key)
    if cached_data:
        return json.loads(cached_data)
    
    # Query database
    query = """
    SELECT 
        c.id as candidate_id,
        c.name as candidate_name,
        c.position,
        COUNT(v.id) as vote_count
    FROM candidates c
    LEFT JOIN votes v ON c.id = v.candidate_id
    WHERE c.session_id = :session_id
    GROUP BY c.id, c.name, c.position
    ORDER BY c.position, vote_count DESC
    """
    
    result = db.session.execute(query, {'session_id': session_id})
    vote_counts = []
    
    for row in result:
        vote_counts.append({
            'candidate_id': row.candidate_id,
            'candidate_name': row.candidate_name,
            'position': row.position,
            'vote_count': row.vote_count
        })
    
    # Cache for 5 minutes
    redis_client.setex(cache_key, 300, json.dumps(vote_counts))
    return vote_counts

# API Routes
@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    try:
        # Test database connection
        db.session.execute('SELECT 1 FROM DUAL')
        db_status = 'healthy'
    except Exception as e:
        db_status = f'unhealthy: {str(e)}'
    
    try:
        # Test Redis connection
        redis_client.ping()
        redis_status = 'healthy'
    except Exception as e:
        redis_status = f'unhealthy: {str(e)}'
    
    return jsonify({
        'status': 'ok',
        'timestamp': datetime.utcnow().isoformat(),
        'database': db_status,
        'redis': redis_status
    })

@app.route('/auth/login', methods=['POST'])
def login():
    """Admin login endpoint"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        admin = Admin.query.filter_by(username=username, is_active=True).first()
        
        if admin and verify_password(password, admin.password_hash):
            access_token = create_access_token(identity=admin.id)
            return jsonify({
                'access_token': access_token,
                'admin': {
                    'id': admin.id,
                    'username': admin.username,
                    'email': admin.email,
                    'full_name': admin.full_name
                }
            })
        else:
            return jsonify({'error': 'Invalid credentials'}), 401
            
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/sessions', methods=['GET'])
def get_sessions():
    """Get all voting sessions"""
    try:
        sessions = VotingSession.query.filter_by(is_active=True).all()
        schema = VotingSessionSchema(many=True)
        return jsonify(schema.dump(sessions))
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/sessions/<session_code>', methods=['GET'])
def get_session(session_code):
    """Get a specific voting session"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        # Check if session is currently active
        now = datetime.utcnow()
        is_currently_active = session.start_time <= now <= session.end_time
        
        schema = VotingSessionSchema()
        session_data = schema.dump(session)
        session_data['is_currently_active'] = is_currently_active
        
        return jsonify(session_data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/sessions', methods=['POST'])
@jwt_required()
def create_session():
    """Create a new voting session"""
    try:
        admin_id = get_jwt_identity()
        data = request.get_json()
        
        schema = VotingSessionSchema()
        session_data = schema.load(data)
        
        # Check if session code already exists
        existing = VotingSession.query.filter_by(session_code=session_data['session_code']).first()
        if existing:
            return jsonify({'error': 'Session code already exists'}), 400
        
        new_session = VotingSession(**session_data)
        db.session.add(new_session)
        db.session.commit()
        
        return jsonify(schema.dump(new_session)), 201
    except ValidationError as e:
        return jsonify({'error': e.messages}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/candidates/<session_code>', methods=['GET'])
def get_candidates(session_code):
    """Get candidates for a voting session"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        candidates = Candidate.query.filter_by(session_id=session.id, is_active=True).all()
        schema = CandidateSchema(many=True)
        return jsonify(schema.dump(candidates))
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/candidates', methods=['POST'])
@jwt_required()
def create_candidate():
    """Create a new candidate"""
    try:
        data = request.get_json()
        schema = CandidateSchema()
        candidate_data = schema.load(data)
        
        new_candidate = Candidate(**candidate_data)
        db.session.add(new_candidate)
        db.session.commit()
        
        return jsonify(schema.dump(new_candidate)), 201
    except ValidationError as e:
        return jsonify({'error': e.messages}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/vote', methods=['POST'])
def cast_vote():
    """Cast a vote"""
    try:
        data = request.get_json()
        session_code = data.get('session_code')
        candidate_id = data.get('candidate_id')
        
        if not session_code or not candidate_id:
            return jsonify({'error': 'Session code and candidate ID are required'}), 400
        
        # Get session
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        # Check if session is currently active
        now = datetime.utcnow()
        if not (session.start_time <= now <= session.end_time):
            return jsonify({'error': 'Voting session is not currently active'}), 400
        
        # Get candidate
        candidate = Candidate.query.filter_by(id=candidate_id, session_id=session.id, is_active=True).first()
        if not candidate:
            return jsonify({'error': 'Candidate not found'}), 404
        
        # Check for duplicate votes from same IP (basic rate limiting)
        voter_ip = request.remote_addr
        existing_vote = Vote.query.filter_by(
            session_id=session.id,
            voter_ip=voter_ip
        ).first()
        
        if existing_vote:
            return jsonify({'error': 'You have already voted in this session'}), 400
        
        # Create vote
        new_vote = Vote(
            session_id=session.id,
            candidate_id=candidate_id,
            voter_ip=voter_ip,
            voter_user_agent=request.headers.get('User-Agent', '')
        )
        
        db.session.add(new_vote)
        
        # Log the vote
        vote_log = VoteLog(
            session_id=session.id,
            candidate_id=candidate_id,
            action='CAST',
            voter_ip=voter_ip,
            voter_user_agent=request.headers.get('User-Agent', '')
        )
        db.session.add(vote_log)
        
        db.session.commit()
        
        # Clear cache for this session
        cache_key = f"vote_counts:{session.id}"
        redis_client.delete(cache_key)
        
        return jsonify({'message': 'Vote cast successfully'}), 201
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/results/<session_code>', methods=['GET'])
def get_results(session_code):
    """Get voting results for a session"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        vote_counts = get_vote_counts(session.id)
        
        return jsonify({
            'session': {
                'id': session.id,
                'session_code': session.session_code,
                'title': session.title,
                'start_time': session.start_time.isoformat(),
                'end_time': session.end_time.isoformat()
            },
            'results': vote_counts
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/admin/stats', methods=['GET'])
@jwt_required()
def admin_stats():
    """Get admin statistics"""
    try:
        # Get total sessions
        total_sessions = VotingSession.query.count()
        active_sessions = VotingSession.query.filter_by(is_active=True).count()
        
        # Get total candidates
        total_candidates = Candidate.query.count()
        active_candidates = Candidate.query.filter_by(is_active=True).count()
        
        # Get total votes
        total_votes = Vote.query.count()
        
        # Get recent votes (last 24 hours)
        yesterday = datetime.utcnow() - timedelta(days=1)
        recent_votes = Vote.query.filter(Vote.created_at >= yesterday).count()
        
        # Get top sessions by vote count
        query = """
        SELECT 
            vs.session_code,
            vs.title,
            COUNT(v.id) as vote_count
        FROM voting_sessions vs
        LEFT JOIN votes v ON vs.id = v.session_id
        GROUP BY vs.id, vs.session_code, vs.title
        ORDER BY vote_count DESC
        FETCH FIRST 5 ROWS ONLY
        """
        
        result = db.session.execute(query)
        top_sessions = []
        for row in result:
            top_sessions.append({
                'session_code': row.session_code,
                'title': row.title,
                'vote_count': row.vote_count
            })
        
        return jsonify({
            'total_sessions': total_sessions,
            'active_sessions': active_sessions,
            'total_candidates': total_candidates,
            'active_candidates': active_candidates,
            'total_votes': total_votes,
            'recent_votes': recent_votes,
            'top_sessions': top_sessions
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/results/<session_code>/positions', methods=['GET'])
def get_position_results(session_code):
    """Get voting results grouped by position with rankings"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        # Get all positions and candidates with vote counts
        query = """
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
        WHERE c.session_id = :session_id AND c.is_active = 1
        GROUP BY c.id, c.name, c.position, c.description, c.image_url
        ORDER BY c.position, vote_count DESC
        """
        
        result = db.session.execute(query, {'session_id': session.id})
        
        # Group by position
        positions = {}
        for row in result:
            position = row.position
            if position not in positions:
                positions[position] = []
            
            positions[position].append({
                'candidate_id': row.candidate_id,
                'candidate_name': row.candidate_name,
                'position': row.position,
                'description': row.description,
                'image_url': row.image_url,
                'vote_count': row.vote_count,
                'rank': row.rank
            })
        
        # Calculate position statistics
        position_stats = {}
        for position, candidates in positions.items():
            total_votes = sum(c['vote_count'] for c in candidates)
            position_stats[position] = {
                'total_candidates': len(candidates),
                'total_votes': total_votes,
                'candidates': candidates
            }
        
        return jsonify({
            'session': {
                'id': session.id,
                'session_code': session.session_code,
                'title': session.title,
                'start_time': session.start_time.isoformat(),
                'end_time': session.end_time.isoformat()
            },
            'positions': position_stats
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/results/<session_code>/candidates/<int:candidate_id>', methods=['GET'])
def get_candidate_details(session_code, candidate_id):
    """Get detailed information about a specific candidate"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        candidate = Candidate.query.filter_by(id=candidate_id, session_id=session.id, is_active=True).first()
        if not candidate:
            return jsonify({'error': 'Candidate not found'}), 404
        
        # Get candidate's vote count and rank
        vote_query = """
        SELECT 
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as rank,
            COUNT(*) OVER (PARTITION BY c.position) as total_candidates_in_position
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = :session_id AND c.position = :position
        GROUP BY c.id, c.position
        HAVING c.id = :candidate_id
        """
        
        vote_result = db.session.execute(vote_query, {
            'session_id': session.id,
            'position': candidate.position,
            'candidate_id': candidate_id
        }).first()
        
        if not vote_result:
            return jsonify({'error': 'Vote data not found'}), 404
        
        # Get recent votes for this candidate
        recent_votes_query = """
        SELECT 
            v.created_at,
            v.voter_ip,
            v.voter_user_agent
        FROM votes v
        WHERE v.candidate_id = :candidate_id
        ORDER BY v.created_at DESC
        FETCH FIRST 10 ROWS ONLY
        """
        
        recent_votes_result = db.session.execute(recent_votes_query, {'candidate_id': candidate_id})
        recent_votes = []
        for row in recent_votes_result:
            recent_votes.append({
                'created_at': row.created_at.isoformat(),
                'voter_ip': row.voter_ip,
                'voter_user_agent': row.voter_user_agent
            })
        
        # Get vote trend (hourly for last 24 hours)
        trend_query = """
        SELECT 
            TO_CHAR(v.created_at, 'YYYY-MM-DD HH24') as hour,
            COUNT(v.id) as vote_count
        FROM votes v
        WHERE v.candidate_id = :candidate_id 
        AND v.created_at >= SYSTIMESTAMP - INTERVAL '1' DAY
        GROUP BY TO_CHAR(v.created_at, 'YYYY-MM-DD HH24')
        ORDER BY hour
        """
        
        trend_result = db.session.execute(trend_query, {'candidate_id': candidate_id})
        vote_trend = []
        for row in trend_result:
            vote_trend.append({
                'hour': row.hour,
                'vote_count': row.vote_count
            })
        
        return jsonify({
            'candidate': {
                'id': candidate.id,
                'name': candidate.name,
                'position': candidate.position,
                'description': candidate.description,
                'image_url': candidate.image_url
            },
            'vote_stats': {
                'vote_count': vote_result.vote_count,
                'rank': vote_result.rank,
                'total_candidates_in_position': vote_result.total_candidates_in_position,
                'percentage_of_position_votes': round((vote_result.vote_count / max(1, vote_result.total_candidates_in_position)) * 100, 2)
            },
            'recent_votes': recent_votes,
            'vote_trend': vote_trend
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/results/<session_code>/voters', methods=['GET'])
def get_voter_analytics(session_code):
    """Get voter participation analytics"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        # Get total unique voters
        unique_voters_query = """
        SELECT COUNT(DISTINCT voter_ip) as unique_voters
        FROM votes
        WHERE session_id = :session_id
        """
        
        unique_voters_result = db.session.execute(unique_voters_query, {'session_id': session.id}).first()
        unique_voters = unique_voters_result.unique_voters if unique_voters_result else 0
        
        # Get total votes
        total_votes_query = """
        SELECT COUNT(*) as total_votes
        FROM votes
        WHERE session_id = :session_id
        """
        
        total_votes_result = db.session.execute(total_votes_query, {'session_id': session.id}).first()
        total_votes = total_votes_result.total_votes if total_votes_result else 0
        
        # Get votes per hour for the last 24 hours
        hourly_votes_query = """
        SELECT 
            TO_CHAR(created_at, 'YYYY-MM-DD HH24') as hour,
            COUNT(*) as vote_count
        FROM votes
        WHERE session_id = :session_id 
        AND created_at >= SYSTIMESTAMP - INTERVAL '1' DAY
        GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD HH24')
        ORDER BY hour
        """
        
        hourly_result = db.session.execute(hourly_votes_query, {'session_id': session.id})
        hourly_votes = []
        for row in hourly_result:
            hourly_votes.append({
                'hour': row.hour,
                'vote_count': row.vote_count
            })
        
        # Get top voting IPs (for analysis)
        top_voters_query = """
        SELECT 
            voter_ip,
            COUNT(*) as vote_count
        FROM votes
        WHERE session_id = :session_id
        GROUP BY voter_ip
        ORDER BY vote_count DESC
        FETCH FIRST 10 ROWS ONLY
        """
        
        top_voters_result = db.session.execute(top_voters_query, {'session_id': session.id})
        top_voters = []
        for row in top_voters_result:
            top_voters.append({
                'voter_ip': row.voter_ip,
                'vote_count': row.vote_count
            })
        
        return jsonify({
            'session': {
                'id': session.id,
                'session_code': session.session_code,
                'title': session.title
            },
            'voter_stats': {
                'unique_voters': unique_voters,
                'total_votes': total_votes,
                'average_votes_per_voter': round(total_votes / max(1, unique_voters), 2)
            },
            'hourly_votes': hourly_votes,
            'top_voters': top_voters
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/admin/sessions/<session_code>/export', methods=['GET'])
@jwt_required()
def export_session_data(session_code):
    """Export complete session data for analysis"""
    try:
        session = VotingSession.query.filter_by(session_code=session_code, is_active=True).first()
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        # Get all candidates with their vote counts and rankings
        candidates_query = """
        SELECT 
            c.id,
            c.name,
            c.position,
            c.description,
            COUNT(v.id) as vote_count,
            ROW_NUMBER() OVER (PARTITION BY c.position ORDER BY COUNT(v.id) DESC) as rank
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = :session_id AND c.is_active = 1
        GROUP BY c.id, c.name, c.position, c.description
        ORDER BY c.position, vote_count DESC
        """
        
        candidates_result = db.session.execute(candidates_query, {'session_id': session.id})
        candidates = []
        for row in candidates_result:
            candidates.append({
                'id': row.id,
                'name': row.name,
                'position': row.position,
                'description': row.description,
                'vote_count': row.vote_count,
                'rank': row.rank
            })
        
        # Get all votes with details
        votes_query = """
        SELECT 
            v.id,
            c.name as candidate_name,
            c.position,
            v.voter_ip,
            v.voter_user_agent,
            v.created_at
        FROM votes v
        JOIN candidates c ON v.candidate_id = c.id
        WHERE v.session_id = :session_id
        ORDER BY v.created_at
        """
        
        votes_result = db.session.execute(votes_query, {'session_id': session.id})
        votes = []
        for row in votes_result:
            votes.append({
                'id': row.id,
                'candidate_name': row.candidate_name,
                'position': row.position,
                'voter_ip': row.voter_ip,
                'voter_user_agent': row.voter_user_agent,
                'created_at': row.created_at.isoformat()
            })
        
        return jsonify({
            'session': {
                'id': session.id,
                'session_code': session.session_code,
                'title': session.title,
                'description': session.description,
                'start_time': session.start_time.isoformat(),
                'end_time': session.end_time.isoformat(),
                'created_at': session.created_at.isoformat()
            },
            'candidates': candidates,
            'votes': votes,
            'exported_at': datetime.utcnow().isoformat()
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(host='0.0.0.0', port=5000, debug=False) 