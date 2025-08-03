-- PramtechVotify Database Schema
-- MySQL Database for School Voting Application

-- Create database
CREATE DATABASE IF NOT EXISTS pramtechvotify;
USE pramtechvotify;

-- Drop tables if they exist (for clean setup)
DROP TABLE IF EXISTS votes;
DROP TABLE IF EXISTS candidates;
DROP TABLE IF EXISTS voting_sessions;
DROP TABLE IF EXISTS admins;
DROP TABLE IF EXISTS vote_statistics;

-- Create admins table
CREATE TABLE admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('super_admin', 'admin', 'moderator') DEFAULT 'admin',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_email (email)
);

-- Create voting_sessions table
CREATE TABLE voting_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_code VARCHAR(20) UNIQUE NOT NULL,
    session_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    start_time TIMESTAMP NULL,
    end_time TIMESTAMP NULL,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL,
    INDEX idx_session_code (session_code),
    INDEX idx_is_active (is_active),
    INDEX idx_start_time (start_time),
    INDEX idx_end_time (end_time)
);

-- Create candidates table
CREATE TABLE candidates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    position VARCHAR(50) NOT NULL,
    course VARCHAR(50),
    year_level VARCHAR(20),
    image_url VARCHAR(255),
    thumbnail_url VARCHAR(255),
    session_code VARCHAR(20) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (session_code) REFERENCES voting_sessions(session_code) ON DELETE CASCADE,
    INDEX idx_session_code (session_code),
    INDEX idx_position (position),
    INDEX idx_is_active (is_active)
);

-- Create votes table
CREATE TABLE votes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    candidate_id INT NOT NULL,
    session_code VARCHAR(20) NOT NULL,
    position VARCHAR(50) NOT NULL,
    voter_ip VARCHAR(45),
    voter_user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE,
    FOREIGN KEY (session_code) REFERENCES voting_sessions(session_code) ON DELETE CASCADE,
    INDEX idx_candidate_id (candidate_id),
    INDEX idx_session_code (session_code),
    INDEX idx_position (position),
    INDEX idx_created_at (created_at)
);

-- Create vote_statistics view for real-time vote counting
CREATE VIEW vote_statistics AS
SELECT 
    c.id as candidate_id,
    c.name as candidate_name,
    c.position,
    c.course,
    c.year_level,
    c.image_url,
    c.thumbnail_url,
    v.session_code,
    vs.session_name,
    COUNT(v.id) as vote_count,
    c.created_at as candidate_created_at,
    vs.created_at as session_created_at
FROM candidates c
LEFT JOIN votes v ON c.id = v.candidate_id
LEFT JOIN voting_sessions vs ON c.session_code = vs.session_code
WHERE c.is_active = TRUE AND vs.is_active = TRUE
GROUP BY c.id, c.name, c.position, c.course, c.year_level, c.image_url, c.thumbnail_url, v.session_code, vs.session_name, c.created_at, vs.created_at
ORDER BY v.session_code, c.position, vote_count DESC;

-- Insert default admin user (password: admin123)
INSERT INTO admins (username, password_hash, email, full_name, role) VALUES 
('admin', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK2O', 'admin@pramtech.edu', 'System Administrator', 'super_admin');

-- Insert sample voting session
INSERT INTO voting_sessions (session_code, session_name, description, is_active, start_time, end_time, created_by) VALUES 
('ELEC2024', 'Student Council Election 2024', 'Annual student council election for the 2024-2025 academic year', TRUE, NOW(), DATE_ADD(NOW(), INTERVAL 7 DAY), 1);

-- Insert sample candidates
INSERT INTO candidates (name, position, course, year_level, image_url, thumbnail_url, session_code) VALUES 
('John Doe', 'President', 'Computer Science', '3rd Year', '/images/john-doe.jpg', '/images/john-doe-thumb.jpg', 'ELEC2024'),
('Jane Smith', 'Vice President', 'Business Administration', '2nd Year', '/images/jane-smith.jpg', '/images/jane-smith-thumb.jpg', 'ELEC2024'),
('Mike Johnson', 'Secretary', 'Engineering', '3rd Year', '/images/mike-johnson.jpg', '/images/mike-johnson-thumb.jpg', 'ELEC2024'),
('Sarah Wilson', 'Treasurer', 'Accounting', '2nd Year', '/images/sarah-wilson.jpg', '/images/sarah-wilson-thumb.jpg', 'ELEC2024');

-- Create indexes for better performance
CREATE INDEX idx_votes_candidate_session ON votes(candidate_id, session_code);
CREATE INDEX idx_candidates_session_position ON candidates(session_code, position);
CREATE INDEX idx_voting_sessions_active_time ON voting_sessions(is_active, start_time, end_time);

-- Create stored procedure for vote counting
DELIMITER //
CREATE PROCEDURE GetVoteCounts(IN session_code_param VARCHAR(20))
BEGIN
    SELECT 
        c.id,
        c.name,
        c.position,
        c.course,
        c.year_level,
        c.image_url,
        c.thumbnail_url,
        COUNT(v.id) as vote_count
    FROM candidates c
    LEFT JOIN votes v ON c.id = v.candidate_id AND v.session_code = session_code_param
    WHERE c.session_code = session_code_param AND c.is_active = TRUE
    GROUP BY c.id, c.name, c.position, c.course, c.year_level, c.image_url, c.thumbnail_url
    ORDER BY c.position, vote_count DESC;
END //
DELIMITER ;

-- Create trigger to update vote statistics
DELIMITER //
CREATE TRIGGER after_vote_insert
AFTER INSERT ON votes
FOR EACH ROW
BEGIN
    -- This trigger can be used for additional logging or notifications
    -- For now, we'll just log the vote
    INSERT INTO vote_log (candidate_id, session_code, action, created_at)
    VALUES (NEW.candidate_id, NEW.session_code, 'VOTE_CAST', NOW());
END //
DELIMITER ;

-- Create vote_log table for audit trail
CREATE TABLE vote_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    candidate_id INT,
    session_code VARCHAR(20),
    action VARCHAR(50),
    details JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_candidate_id (candidate_id),
    INDEX idx_session_code (session_code),
    INDEX idx_created_at (created_at)
); 