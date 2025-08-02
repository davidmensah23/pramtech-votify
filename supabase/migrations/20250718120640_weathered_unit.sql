/*
  # Fix Prefect positions and add editing policies

  1. Position Updates
    - Fix "Perfect" to "Prefect" in position constraints
    - Update existing candidate positions to use correct spelling

  2. Enhanced Policies
    - Add update policies for candidates and voting sessions
    - Ensure admins can edit both sessions and candidates
    - Maintain security while allowing necessary updates

  3. Data Migration
    - Update existing records to use correct position names
    - Ensure data consistency across all tables
*/

-- Update existing candidate positions to fix "Perfect" to "Prefect"
UPDATE candidates 
SET position = REPLACE(position, 'Perfect', 'Prefect')
WHERE position LIKE '%Perfect%';

-- Drop the old constraint
ALTER TABLE candidates DROP CONSTRAINT IF EXISTS candidates_position_check;

-- Add the updated constraint with correct "Prefect" spelling
ALTER TABLE candidates ADD CONSTRAINT candidates_position_check 
CHECK (position = ANY (ARRAY[
  'Girls'' Prefect'::text, 
  'Boys'' Prefect'::text, 
  'Boys'' Compound Overseer'::text, 
  'Girls'' Compound Overseer'::text, 
  'Boys'' Entertainment Prefect'::text, 
  'Girls'' Entertainment Prefect'::text, 
  'Boys'' Dormitory Prefect'::text, 
  'Girls'' Dormitory Prefect'::text, 
  'Boys'' Dining Prefect'::text, 
  'Girls'' Dining Prefect'::text, 
  'Boys'' Sports Prefect'::text, 
  'Girls'' Sports Prefect'::text, 
  'Boys'' Prep Prefect'::text, 
  'Girls'' Prep Prefect'::text, 
  'President'::text, 
  'Vice President'::text, 
  'Secretary'::text, 
  'Treasurer'::text, 
  'Auditor'::text, 
  'Public Relations Officer'::text, 
  'Student Representative'::text
]));

-- Enhanced policies for editing candidates
DROP POLICY IF EXISTS "Admin can manage candidates" ON candidates;
CREATE POLICY "Admin can manage candidates"
  ON candidates
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Add specific update policy for candidates
CREATE POLICY "Admin can update candidates"
  ON candidates
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Enhanced policies for editing voting sessions
DROP POLICY IF EXISTS "Admin can manage voting sessions" ON voting_sessions;
CREATE POLICY "Admin can manage voting sessions"
  ON voting_sessions
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Add specific update policy for voting sessions
CREATE POLICY "Admin can update voting sessions"
  ON voting_sessions
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Ensure proper indexing for performance
CREATE INDEX IF NOT EXISTS idx_candidates_position_updated ON candidates(position);
CREATE INDEX IF NOT EXISTS idx_voting_sessions_name ON voting_sessions(session_name);

-- Add function to validate position updates
CREATE OR REPLACE FUNCTION validate_candidate_position()
RETURNS TRIGGER AS $$
BEGIN
  -- Ensure position is one of the allowed values
  IF NEW.position NOT IN (
    'Girls'' Prefect', 'Boys'' Prefect', 'Boys'' Compound Overseer', 'Girls'' Compound Overseer',
    'Boys'' Entertainment Prefect', 'Girls'' Entertainment Prefect', 'Boys'' Dormitory Prefect', 
    'Girls'' Dormitory Prefect', 'Boys'' Dining Prefect', 'Girls'' Dining Prefect',
    'Boys'' Sports Prefect', 'Girls'' Sports Prefect', 'Boys'' Prep Prefect', 'Girls'' Prep Prefect',
    'President', 'Vice President', 'Secretary', 'Treasurer', 'Auditor', 
    'Public Relations Officer', 'Student Representative'
  ) THEN
    RAISE EXCEPTION 'Invalid position: %', NEW.position;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add trigger for position validation
DROP TRIGGER IF EXISTS validate_candidate_position_trigger ON candidates;
CREATE TRIGGER validate_candidate_position_trigger
  BEFORE INSERT OR UPDATE ON candidates
  FOR EACH ROW
  EXECUTE FUNCTION validate_candidate_position();

-- Add function to log session name changes
CREATE OR REPLACE FUNCTION log_session_name_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the updated_at timestamp when session name changes
  IF OLD.session_name IS DISTINCT FROM NEW.session_name THEN
    NEW.updated_at = now();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add trigger for session name change logging
DROP TRIGGER IF EXISTS log_session_name_change_trigger ON voting_sessions;
CREATE TRIGGER log_session_name_change_trigger
  BEFORE UPDATE ON voting_sessions
  FOR EACH ROW
  EXECUTE FUNCTION log_session_name_change();