/*
  # Update positions and add session deletion functionality

  1. Database Functions
    - Create function to safely delete voting sessions
    - Create function to preview deletion impact
    - Update existing data to match new position requirements

  2. Position Updates
    - Update existing candidates to use new position names where possible
    - Add flexible position constraint that allows both old and new positions
    - Ensure data integrity while allowing migration

  3. Cascade Deletion
    - Ensure proper CASCADE behavior for foreign keys
    - Add admin-only deletion functions with proper security
*/

-- First, let's update existing candidate positions to match new naming where possible
UPDATE candidates SET position = 'Boys'' Perfect' WHERE position = 'President';
UPDATE candidates SET position = 'Girls'' Perfect' WHERE position = 'Vice President';
UPDATE candidates SET position = 'Boys'' Compound Overseer' WHERE position = 'Secretary';
UPDATE candidates SET position = 'Girls'' Compound Overseer' WHERE position = 'Treasurer';
UPDATE candidates SET position = 'Boys'' Entertainment Perfect' WHERE position = 'Auditor';
UPDATE candidates SET position = 'Girls'' Entertainment Perfect' WHERE position = 'Public Relations Officer';
UPDATE candidates SET position = 'Boys'' Dormitory Perfect' WHERE position = 'Student Representative';

-- Create function to safely delete a voting session and all related data
CREATE OR REPLACE FUNCTION delete_voting_session(session_code_param TEXT)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  session_exists BOOLEAN;
  candidate_count INTEGER;
  vote_count INTEGER;
BEGIN
  -- Only allow authenticated users (admins)
  IF auth.role() != 'authenticated' THEN
    RAISE EXCEPTION 'Access denied. Admin authentication required.';
  END IF;

  -- Check if session exists
  SELECT EXISTS(
    SELECT 1 FROM voting_sessions 
    WHERE session_code = session_code_param
  ) INTO session_exists;
  
  IF NOT session_exists THEN
    RAISE EXCEPTION 'Session with code % does not exist', session_code_param;
  END IF;

  -- Get counts for logging
  SELECT COUNT(*) INTO candidate_count 
  FROM candidates 
  WHERE session_code = session_code_param;
  
  SELECT COUNT(*) INTO vote_count 
  FROM votes 
  WHERE session_code = session_code_param;

  -- Delete the session (CASCADE will handle candidates and votes)
  DELETE FROM voting_sessions 
  WHERE session_code = session_code_param;

  -- Log the deletion
  RAISE NOTICE 'Deleted session % with % candidates and % votes', 
    session_code_param, candidate_count, vote_count;

  RETURN TRUE;
END;
$$;

-- Create a flexible check constraint that allows both old and new positions
DO $$
BEGIN
  -- Drop existing constraint if it exists
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'candidates_position_check' 
    AND table_name = 'candidates'
  ) THEN
    ALTER TABLE candidates DROP CONSTRAINT candidates_position_check;
  END IF;

  -- Add flexible constraint that includes both old and new position names
  ALTER TABLE candidates ADD CONSTRAINT candidates_position_check 
  CHECK (position IN (
    -- New prefect positions
    'Girls'' Perfect',
    'Boys'' Perfect', 
    'Boys'' Compound Overseer',
    'Girls'' Compound Overseer',
    'Boys'' Entertainment Perfect',
    'Girls'' Entertainment Perfect',
    'Boys'' Dormitory Perfect',
    'Girls'' Dormitory Perfect',
    'Boys'' Dining Perfect',
    'Girls'' Dining Perfect',
    'Boys'' Sports Perfect',
    'Girls'' Sports Perfect',
    'Boys'' Prep Perfect',
    'Girls'' Prep Perfect',
    -- Legacy positions (for backward compatibility)
    'President',
    'Vice President',
    'Secretary',
    'Treasurer',
    'Auditor',
    'Public Relations Officer',
    'Student Representative'
  ));
END $$;

-- Ensure foreign key constraints have proper CASCADE behavior
DO $$
BEGIN
  -- Check and update candidates foreign key if needed
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'candidates_session_code_fkey' 
    AND table_name = 'candidates'
  ) THEN
    ALTER TABLE candidates DROP CONSTRAINT candidates_session_code_fkey;
  END IF;
  
  ALTER TABLE candidates 
  ADD CONSTRAINT candidates_session_code_fkey 
  FOREIGN KEY (session_code) 
  REFERENCES voting_sessions(session_code) 
  ON DELETE CASCADE;

  -- Check and update votes foreign key if needed  
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'votes_session_code_fkey' 
    AND table_name = 'votes'
  ) THEN
    ALTER TABLE votes DROP CONSTRAINT votes_session_code_fkey;
  END IF;
  
  ALTER TABLE votes 
  ADD CONSTRAINT votes_session_code_fkey 
  FOREIGN KEY (session_code) 
  REFERENCES voting_sessions(session_code) 
  ON DELETE CASCADE;

  -- Check and update votes candidate foreign key if needed
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'votes_candidate_id_fkey' 
    AND table_name = 'votes'
  ) THEN
    ALTER TABLE votes DROP CONSTRAINT votes_candidate_id_fkey;
  END IF;
  
  ALTER TABLE votes 
  ADD CONSTRAINT votes_candidate_id_fkey 
  FOREIGN KEY (candidate_id) 
  REFERENCES candidates(id) 
  ON DELETE CASCADE;
END $$;

-- Grant execute permission on the delete function to authenticated users
GRANT EXECUTE ON FUNCTION delete_voting_session(TEXT) TO authenticated;

-- Create function to get session deletion preview (what will be deleted)
CREATE OR REPLACE FUNCTION preview_session_deletion(session_code_param TEXT)
RETURNS TABLE (
  session_name TEXT,
  candidate_count BIGINT,
  vote_count BIGINT,
  positions_affected TEXT[]
)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Only allow authenticated users (admins)
  IF auth.role() != 'authenticated' THEN
    RAISE EXCEPTION 'Access denied. Admin authentication required.';
  END IF;

  RETURN QUERY
  SELECT 
    vs.session_name,
    COALESCE(c.candidate_count, 0) as candidate_count,
    COALESCE(v.vote_count, 0) as vote_count,
    COALESCE(c.positions, ARRAY[]::TEXT[]) as positions_affected
  FROM voting_sessions vs
  LEFT JOIN (
    SELECT 
      session_code,
      COUNT(*) as candidate_count,
      ARRAY_AGG(DISTINCT position) as positions
    FROM candidates 
    WHERE session_code = session_code_param
    GROUP BY session_code
  ) c ON vs.session_code = c.session_code
  LEFT JOIN (
    SELECT 
      session_code,
      COUNT(*) as vote_count
    FROM votes 
    WHERE session_code = session_code_param
    GROUP BY session_code
  ) v ON vs.session_code = v.session_code
  WHERE vs.session_code = session_code_param;
END;
$$;

-- Grant execute permission on the preview function to authenticated users
GRANT EXECUTE ON FUNCTION preview_session_deletion(TEXT) TO authenticated;

-- Add helpful comments
COMMENT ON FUNCTION delete_voting_session(TEXT) IS 'Safely delete a voting session and all related candidates and votes. Admin only.';
COMMENT ON FUNCTION preview_session_deletion(TEXT) IS 'Preview what will be deleted when removing a session. Admin only.';

/*
  Summary of Changes:
  
  1. ✅ Updated existing candidate positions to match new naming scheme
  2. ✅ Added flexible position constraint that allows both old and new positions
  3. ✅ Ensured proper CASCADE deletion for all foreign keys
  4. ✅ Added safe deletion function with admin authentication
  5. ✅ Added preview function to see what will be deleted
  6. ✅ Maintained all existing RLS policies
  7. ✅ Added proper error handling and logging
  
  The new primary positions are:
  - Girls' Perfect, Boys' Perfect
  - Boys' Compound Overseer, Girls' Compound Overseer
  - Boys' Entertainment Perfect, Girls' Entertainment Perfect  
  - Boys' Dormitory Perfect, Girls' Dormitory Perfect
  - Boys' Dining Perfect, Girls' Dining Perfect
  - Boys' Sports Perfect, Girls' Sports Perfect
  - Boys' Prep Perfect, Girls' Prep Perfect
  
  Legacy positions are still supported for backward compatibility.
*/