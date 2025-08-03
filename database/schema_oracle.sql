-- Oracle Database Schema for PramTech Voting System
-- Production-ready with proper Oracle syntax and features

-- Create tablespace for the application (run as SYSDBA)
-- CREATE TABLESPACE votify_data
--   DATAFILE 'votify_data01.dbf' SIZE 100M
--   AUTOEXTEND ON NEXT 10M MAXSIZE 1G;

-- Create user (run as SYSDBA)
-- CREATE USER votify_user IDENTIFIED BY "SecurePassword123!"
--   DEFAULT TABLESPACE votify_data
--   QUOTA UNLIMITED ON votify_data;
-- GRANT CONNECT, RESOURCE, CREATE VIEW, CREATE PROCEDURE TO votify_user;

-- Connect as votify_user and run the following:

-- Drop existing objects if they exist
BEGIN
  EXECUTE IMMEDIATE 'DROP TABLE vote_log CASCADE CONSTRAINTS';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP TABLE votes CASCADE CONSTRAINTS';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP TABLE candidates CASCADE CONSTRAINTS';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP TABLE voting_sessions CASCADE CONSTRAINTS';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP TABLE admins CASCADE CONSTRAINTS';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP VIEW vote_statistics';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP SEQUENCE admin_seq';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP SEQUENCE session_seq';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP SEQUENCE candidate_seq';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP SEQUENCE vote_seq';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'DROP SEQUENCE log_seq';
EXCEPTION
  WHEN OTHERS THEN NULL;
END;
/

-- Create sequences for auto-incrementing IDs
CREATE SEQUENCE admin_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE session_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE candidate_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE vote_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE log_seq START WITH 1 INCREMENT BY 1;

-- Create admins table
CREATE TABLE admins (
    id NUMBER(10) PRIMARY KEY,
    username VARCHAR2(50) UNIQUE NOT NULL,
    password_hash VARCHAR2(255) NOT NULL,
    email VARCHAR2(100) UNIQUE NOT NULL,
    full_name VARCHAR2(100) NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP
);

-- Create voting_sessions table
CREATE TABLE voting_sessions (
    id NUMBER(10) PRIMARY KEY,
    session_code VARCHAR2(20) UNIQUE NOT NULL,
    title VARCHAR2(200) NOT NULL,
    description CLOB,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CHECK (is_active IN (0, 1)),
    max_votes_per_voter NUMBER(5) DEFAULT 1,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP
);

-- Create candidates table
CREATE TABLE candidates (
    id NUMBER(10) PRIMARY KEY,
    session_id NUMBER(10) NOT NULL,
    name VARCHAR2(100) NOT NULL,
    position VARCHAR2(100) NOT NULL,
    description CLOB,
    image_url VARCHAR2(500),
    is_active NUMBER(1) DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT fk_candidates_session FOREIGN KEY (session_id) REFERENCES voting_sessions(id) ON DELETE CASCADE
);

-- Create votes table
CREATE TABLE votes (
    id NUMBER(10) PRIMARY KEY,
    session_id NUMBER(10) NOT NULL,
    candidate_id NUMBER(10) NOT NULL,
    voter_ip VARCHAR2(45),
    voter_user_agent VARCHAR2(500),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT fk_votes_session FOREIGN KEY (session_id) REFERENCES voting_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_votes_candidate FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE
);

-- Create vote_log table for audit trail
CREATE TABLE vote_log (
    id NUMBER(10) PRIMARY KEY,
    session_id NUMBER(10) NOT NULL,
    candidate_id NUMBER(10) NOT NULL,
    action VARCHAR2(20) NOT NULL, -- 'CAST', 'DELETE', 'MODIFY'
    voter_ip VARCHAR2(45),
    voter_user_agent VARCHAR2(500),
    admin_id NUMBER(10),
    notes CLOB,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT fk_vote_log_session FOREIGN KEY (session_id) REFERENCES voting_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_vote_log_candidate FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE,
    CONSTRAINT fk_vote_log_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
);

-- Create indexes for better performance
CREATE INDEX idx_votes_session_id ON votes(session_id);
CREATE INDEX idx_votes_candidate_id ON votes(candidate_id);
CREATE INDEX idx_votes_created_at ON votes(created_at);
CREATE INDEX idx_candidates_session_id ON candidates(session_id);
CREATE INDEX idx_candidates_position ON candidates(position);
CREATE INDEX idx_voting_sessions_code ON voting_sessions(session_code);
CREATE INDEX idx_voting_sessions_active ON voting_sessions(is_active);
CREATE INDEX idx_vote_log_session_id ON vote_log(session_id);
CREATE INDEX idx_vote_log_created_at ON vote_log(created_at);

-- Create vote_statistics view
CREATE VIEW vote_statistics AS
SELECT 
    vs.id as session_id,
    vs.session_code,
    vs.title as session_title,
    c.id as candidate_id,
    c.name as candidate_name,
    c.position,
    COUNT(v.id) as vote_count,
    vs.start_time,
    vs.end_time,
    vs.is_active as session_active,
    c.is_active as candidate_active
FROM voting_sessions vs
LEFT JOIN candidates c ON vs.id = c.session_id
LEFT JOIN votes v ON c.id = v.candidate_id
GROUP BY vs.id, vs.session_code, vs.title, c.id, c.name, c.position, 
         vs.start_time, vs.end_time, vs.is_active, c.is_active;

-- Create stored procedure for getting vote counts
CREATE OR REPLACE PROCEDURE GetVoteCounts(
    p_session_id IN NUMBER,
    p_cursor OUT SYS_REFCURSOR
) AS
BEGIN
    OPEN p_cursor FOR
        SELECT 
            c.id as candidate_id,
            c.name as candidate_name,
            c.position,
            COUNT(v.id) as vote_count
        FROM candidates c
        LEFT JOIN votes v ON c.id = v.candidate_id
        WHERE c.session_id = p_session_id
        GROUP BY c.id, c.name, c.position
        ORDER BY c.position, vote_count DESC;
END GetVoteCounts;
/

-- Create trigger for updating updated_at timestamp
CREATE OR REPLACE TRIGGER admins_update_trigger
    BEFORE UPDATE ON admins
    FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER sessions_update_trigger
    BEFORE UPDATE ON voting_sessions
    FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER candidates_update_trigger
    BEFORE UPDATE ON candidates
    FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

-- Create trigger for auto-incrementing IDs
CREATE OR REPLACE TRIGGER admins_id_trigger
    BEFORE INSERT ON admins
    FOR EACH ROW
BEGIN
    SELECT admin_seq.NEXTVAL INTO :NEW.id FROM DUAL;
END;
/

CREATE OR REPLACE TRIGGER sessions_id_trigger
    BEFORE INSERT ON voting_sessions
    FOR EACH ROW
BEGIN
    SELECT session_seq.NEXTVAL INTO :NEW.id FROM DUAL;
END;
/

CREATE OR REPLACE TRIGGER candidates_id_trigger
    BEFORE INSERT ON candidates
    FOR EACH ROW
BEGIN
    SELECT candidate_seq.NEXTVAL INTO :NEW.id FROM DUAL;
END;
/

CREATE OR REPLACE TRIGGER votes_id_trigger
    BEFORE INSERT ON votes
    FOR EACH ROW
BEGIN
    SELECT vote_seq.NEXTVAL INTO :NEW.id FROM DUAL;
END;
/

CREATE OR REPLACE TRIGGER vote_log_id_trigger
    BEFORE INSERT ON vote_log
    FOR EACH ROW
BEGIN
    SELECT log_seq.NEXTVAL INTO :NEW.id FROM DUAL;
END;
/

-- Insert sample data
INSERT INTO admins (username, password_hash, email, full_name) VALUES 
('admin', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iQeO', 'admin@pramtech.com', 'System Administrator');

INSERT INTO voting_sessions (session_code, title, description, start_time, end_time, max_votes_per_voter) VALUES 
('SCHOOL2024', 'School Election 2024', 'Annual school student council election', 
 SYSTIMESTAMP, SYSTIMESTAMP + INTERVAL '7' DAY, 1);

INSERT INTO candidates (session_id, name, position, description) VALUES 
(1, 'John Smith', 'President', 'Experienced leader with great communication skills'),
(1, 'Sarah Johnson', 'President', 'Dedicated student with innovative ideas'),
(1, 'Mike Davis', 'Vice President', 'Organized and detail-oriented'),
(1, 'Emily Wilson', 'Vice President', 'Creative problem solver'),
(1, 'David Brown', 'Secretary', 'Excellent record keeper'),
(1, 'Lisa Garcia', 'Secretary', 'Strong organizational skills');

-- Create function to check if session is active
CREATE OR REPLACE FUNCTION IsSessionActive(p_session_id IN NUMBER) 
RETURN NUMBER AS
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM voting_sessions 
    WHERE id = p_session_id 
    AND is_active = 1 
    AND SYSTIMESTAMP BETWEEN start_time AND end_time;
    
    RETURN CASE WHEN v_count > 0 THEN 1 ELSE 0 END;
END IsSessionActive;
/

-- Create function to get total votes for a session
CREATE OR REPLACE FUNCTION GetTotalVotesForSession(p_session_id IN NUMBER) 
RETURN NUMBER AS
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM votes v
    JOIN candidates c ON v.candidate_id = c.id
    WHERE c.session_id = p_session_id;
    
    RETURN v_count;
END GetTotalVotesForSession;
/

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON admins TO votify_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON voting_sessions TO votify_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON candidates TO votify_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON votes TO votify_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON vote_log TO votify_user;
GRANT SELECT ON vote_statistics TO votify_user;
GRANT EXECUTE ON GetVoteCounts TO votify_user;
GRANT EXECUTE ON IsSessionActive TO votify_user;
GRANT EXECUTE ON GetTotalVotesForSession TO votify_user;

-- Create synonyms for easier access
CREATE SYNONYM admins_syn FOR admins;
CREATE SYNONYM voting_sessions_syn FOR voting_sessions;
CREATE SYNONYM candidates_syn FOR candidates;
CREATE SYNONYM votes_syn FOR votes;
CREATE SYNONYM vote_log_syn FOR vote_log;
CREATE SYNONYM vote_statistics_syn FOR vote_statistics;

COMMIT; 