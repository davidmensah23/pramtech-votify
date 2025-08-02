/*
  # School Voting System Database Schema

  1. New Tables
    - `voting_sessions`
      - `id` (uuid, primary key)
      - `session_code` (text, unique) - The voting ID students will enter
      - `session_name` (text) - Descriptive name for the session
      - `is_active` (boolean) - Whether voting is currently allowed
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
    
    - `candidates`
      - `id` (uuid, primary key)
      - `name` (text) - Candidate's full name
      - `position` (text) - Position they're running for (President, Vice President, etc.)
      - `course` (text) - Academic course/program
      - `image_url` (text, nullable) - Profile picture URL
      - `session_code` (text) - Links to voting session
      - `created_at` (timestamp)
    
    - `votes`
      - `id` (uuid, primary key)
      - `session_code` (text) - Links to voting session
      - `candidate_id` (uuid) - Links to candidate
      - `position` (text) - Position voted for (for easy querying)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated admin access
    - Add policies for public voting access (read-only for candidates, insert-only for votes)
*/

-- Create voting_sessions table
CREATE TABLE IF NOT EXISTS voting_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_code text UNIQUE NOT NULL,
  session_name text NOT NULL,
  is_active boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create candidates table
CREATE TABLE IF NOT EXISTS candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  position text NOT NULL,
  course text NOT NULL,
  image_url text,
  session_code text NOT NULL REFERENCES voting_sessions(session_code) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

-- Create votes table
CREATE TABLE IF NOT EXISTS votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_code text NOT NULL REFERENCES voting_sessions(session_code) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  position text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE voting_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;

-- Policies for voting_sessions
CREATE POLICY "Admin can manage voting sessions"
  ON voting_sessions
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Public can read active sessions"
  ON voting_sessions
  FOR SELECT
  TO anon
  USING (is_active = true);

-- Policies for candidates
CREATE POLICY "Admin can manage candidates"
  ON candidates
  FOR ALL
  TO authenticated
  USING (true);

CREATE POLICY "Public can read candidates for active sessions"
  ON candidates
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM voting_sessions 
      WHERE voting_sessions.session_code = candidates.session_code 
      AND voting_sessions.is_active = true
    )
  );

-- Policies for votes
CREATE POLICY "Admin can read all votes"
  ON votes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Public can submit votes for active sessions"
  ON votes
  FOR INSERT
  TO anon
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM voting_sessions 
      WHERE voting_sessions.session_code = votes.session_code 
      AND voting_sessions.is_active = true
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_candidates_session_code ON candidates(session_code);
CREATE INDEX IF NOT EXISTS idx_candidates_position ON candidates(position);
CREATE INDEX IF NOT EXISTS idx_votes_session_code ON votes(session_code);
CREATE INDEX IF NOT EXISTS idx_votes_candidate_id ON votes(candidate_id);
CREATE INDEX IF NOT EXISTS idx_votes_position ON votes(position);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for voting_sessions
CREATE TRIGGER update_voting_sessions_updated_at 
    BEFORE UPDATE ON voting_sessions 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();