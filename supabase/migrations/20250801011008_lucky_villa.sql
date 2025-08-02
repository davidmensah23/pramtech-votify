/*
  # Fix SECURITY DEFINER View Issue

  This migration removes the SECURITY DEFINER property from the vote_statistics view
  and ensures proper RLS policies are in place for secure access.

  ## Changes
  1. Drop and recreate vote_statistics view without SECURITY DEFINER
  2. Ensure proper RLS policies are applied to underlying tables
  3. Add proper permissions for the view
*/

-- Drop the existing view with SECURITY DEFINER
DROP VIEW IF EXISTS public.vote_statistics;

-- Recreate the view without SECURITY DEFINER (uses SECURITY INVOKER by default)
CREATE VIEW public.vote_statistics AS
SELECT 
  v.session_code,
  v.position,
  v.candidate_id,
  c.name as candidate_name,
  c.course,
  c.image_url,
  c.thumbnail_url,
  COUNT(v.id) as vote_count
FROM votes v
INNER JOIN candidates c ON v.candidate_id = c.id
GROUP BY 
  v.session_code, 
  v.position, 
  v.candidate_id, 
  c.name, 
  c.course, 
  c.image_url, 
  c.thumbnail_url
ORDER BY 
  v.session_code, 
  v.position, 
  COUNT(v.id) DESC;

-- Enable RLS on the view (inherits from underlying tables)
ALTER VIEW public.vote_statistics SET (security_invoker = true);

-- Grant appropriate permissions
GRANT SELECT ON public.vote_statistics TO authenticated;
GRANT SELECT ON public.vote_statistics TO anon;

-- Ensure RLS policies are properly set on underlying tables
-- (These should already exist, but let's make sure)

-- Votes table policies
DO $$
BEGIN
  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Admin can read all votes" ON votes;
  DROP POLICY IF EXISTS "Public can read votes for active sessions" ON votes;
  
  -- Create comprehensive RLS policies for votes
  CREATE POLICY "Admin can read all votes"
    ON votes
    FOR SELECT
    TO authenticated
    USING (true);
    
  CREATE POLICY "Public can read votes for active sessions"
    ON votes
    FOR SELECT
    TO anon
    USING (
      EXISTS (
        SELECT 1 FROM voting_sessions 
        WHERE voting_sessions.session_code = votes.session_code 
        AND voting_sessions.is_active = true
      )
    );
END $$;

-- Candidates table policies (ensure they exist)
DO $$
BEGIN
  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Public can read candidates for active sessions" ON candidates;
  
  -- Create policy for public access to candidates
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
END $$;

-- Add comment explaining the security model
COMMENT ON VIEW public.vote_statistics IS 
'Vote statistics view using SECURITY INVOKER (default) - respects RLS policies of the querying user rather than the view creator. Access is controlled through RLS policies on underlying tables.';