/*
  # Fix RLS policy for votes table

  1. Security Updates
    - Drop existing problematic INSERT policy for votes
    - Create new INSERT policy that properly validates active sessions
    - Ensure anonymous users can vote in active sessions only

  2. Policy Details
    - Allow INSERT for anonymous users when the session is active
    - Validate that the session_code exists and is_active = true
    - Validate that the candidate belongs to the same session
*/

-- Drop the existing INSERT policy that might be causing issues
DROP POLICY IF EXISTS "Public can submit votes for active sessions" ON votes;

-- Create a new, more explicit INSERT policy for votes
CREATE POLICY "Anonymous users can vote in active sessions"
  ON votes
  FOR INSERT
  TO anon
  WITH CHECK (
    -- Check that the session exists and is active
    EXISTS (
      SELECT 1 
      FROM voting_sessions 
      WHERE voting_sessions.session_code = votes.session_code 
      AND voting_sessions.is_active = true
    )
    AND
    -- Check that the candidate belongs to the same session
    EXISTS (
      SELECT 1 
      FROM candidates 
      WHERE candidates.id = votes.candidate_id 
      AND candidates.session_code = votes.session_code
    )
  );

-- Also ensure authenticated users can still insert votes (for admin testing)
CREATE POLICY "Authenticated users can insert votes"
  ON votes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);