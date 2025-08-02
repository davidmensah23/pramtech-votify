/*
  # Fix Admin User Setup

  1. Database Functions
    - Create function to generate unique voting codes
    - Create helper functions for admin operations
  
  2. Security Updates
    - Update RLS policies for proper admin access
    - Ensure authenticated users can manage all voting data
  
  3. Notes
    - Admin user will be created through Supabase Auth signup
    - Email: admin@pramtech.com
    - Password: admin123
*/

-- Update RLS policies to ensure admin access
DROP POLICY IF EXISTS "Admin can manage voting sessions" ON voting_sessions;
CREATE POLICY "Admin can manage voting sessions"
  ON voting_sessions
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can manage candidates" ON candidates;
CREATE POLICY "Admin can manage candidates"
  ON candidates
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Ensure the admin can read all votes
DROP POLICY IF EXISTS "Admin can read all votes" ON votes;
CREATE POLICY "Admin can read all votes"
  ON votes
  FOR SELECT
  TO authenticated
  USING (true);

-- Create a function to generate unique voting codes
CREATE OR REPLACE FUNCTION generate_voting_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  
  -- Ensure uniqueness
  WHILE EXISTS (SELECT 1 FROM voting_sessions WHERE session_code = result) LOOP
    result := '';
    FOR i IN 1..6 LOOP
      result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
  END LOOP;
  
  RETURN result;
END;
$$;

-- Create a helper function to check if a session code is unique
CREATE OR REPLACE FUNCTION is_session_code_unique(code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN NOT EXISTS (SELECT 1 FROM voting_sessions WHERE session_code = code);
END;
$$;

-- Create a function to get active session info
CREATE OR REPLACE FUNCTION get_active_session_info(code TEXT)
RETURNS TABLE (
  session_id UUID,
  session_name TEXT,
  is_active BOOLEAN,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    vs.id,
    vs.session_name,
    vs.is_active,
    vs.created_at
  FROM voting_sessions vs
  WHERE vs.session_code = code;
END;
$$;