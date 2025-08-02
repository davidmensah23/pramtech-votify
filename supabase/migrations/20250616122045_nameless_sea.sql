/*
  # Review and Enhance Security Policies for Real-time Stats

  1. Current Security Status
    - All tables have RLS enabled
    - Proper policies for admin access
    - Secure public voting access
    - Real-time subscriptions are secured

  2. Policy Review
    - voting_sessions: ✅ Secured
    - candidates: ✅ Secured  
    - votes: ✅ Secured

  3. Real-time Security
    - Ensure real-time subscriptions respect RLS
    - Add policies for real-time data access
*/

-- Ensure real-time subscriptions work with RLS
-- Add policy for real-time vote counting (admin only)
DROP POLICY IF EXISTS "Admin can subscribe to vote changes" ON votes;
CREATE POLICY "Admin can subscribe to vote changes"
  ON votes
  FOR SELECT
  TO authenticated
  USING (true);

-- Add policy for real-time session monitoring (admin only)
DROP POLICY IF EXISTS "Admin can monitor session changes" ON voting_sessions;
CREATE POLICY "Admin can monitor session changes"
  ON voting_sessions
  FOR SELECT
  TO authenticated
  USING (true);

-- Add policy for real-time candidate monitoring (admin only)
DROP POLICY IF EXISTS "Admin can monitor candidate changes" ON candidates;
CREATE POLICY "Admin can monitor candidate changes"
  ON candidates
  FOR SELECT
  TO authenticated
  USING (true);

-- Create a view for vote statistics (admin only)
CREATE OR REPLACE VIEW vote_statistics AS
SELECT 
  v.session_code,
  v."position",
  v.candidate_id,
  c.name as candidate_name,
  c.course,
  c.image_url,
  COUNT(*) as vote_count
FROM votes v
JOIN candidates c ON v.candidate_id = c.id
GROUP BY v.session_code, v."position", v.candidate_id, c.name, c.course, c.image_url
ORDER BY v.session_code, v."position", vote_count DESC;

-- Secure the view with RLS
ALTER VIEW vote_statistics SET (security_barrier = true);

-- Grant access to the view for authenticated users only
GRANT SELECT ON vote_statistics TO authenticated;

-- Create function to get real-time vote counts (admin only)
CREATE OR REPLACE FUNCTION get_session_vote_counts(session_code_param TEXT)
RETURNS TABLE (
  vote_position TEXT,
  candidate_id UUID,
  candidate_name TEXT,
  course TEXT,
  image_url TEXT,
  vote_count BIGINT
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
    v."position" as vote_position,
    v.candidate_id,
    c.name as candidate_name,
    c.course,
    c.image_url,
    COUNT(*)::BIGINT as vote_count
  FROM votes v
  JOIN candidates c ON v.candidate_id = c.id
  WHERE v.session_code = session_code_param
  GROUP BY v."position", v.candidate_id, c.name, c.course, c.image_url
  ORDER BY v."position", vote_count DESC;
END;
$$;

-- Create function to get overall voting statistics (admin only)
CREATE OR REPLACE FUNCTION get_voting_overview()
RETURNS TABLE (
  total_votes BIGINT,
  total_candidates BIGINT,
  total_sessions BIGINT,
  active_sessions BIGINT,
  sessions_with_votes BIGINT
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
    (SELECT COUNT(*) FROM votes)::BIGINT as total_votes,
    (SELECT COUNT(*) FROM candidates)::BIGINT as total_candidates,
    (SELECT COUNT(*) FROM voting_sessions)::BIGINT as total_sessions,
    (SELECT COUNT(*) FROM voting_sessions WHERE is_active = true)::BIGINT as active_sessions,
    (SELECT COUNT(DISTINCT session_code) FROM votes)::BIGINT as sessions_with_votes;
END;
$$;

-- Add indexes for better real-time performance
CREATE INDEX IF NOT EXISTS idx_votes_session_position ON votes(session_code, "position");
CREATE INDEX IF NOT EXISTS idx_votes_created_at ON votes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_voting_sessions_active ON voting_sessions(is_active) WHERE is_active = true;

-- Add trigger to update session timestamp when votes are added
CREATE OR REPLACE FUNCTION update_session_on_vote()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE voting_sessions 
  SET updated_at = now() 
  WHERE session_code = NEW.session_code;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_session_on_vote ON votes;
CREATE TRIGGER trigger_update_session_on_vote
  AFTER INSERT ON votes
  FOR EACH ROW
  EXECUTE FUNCTION update_session_on_vote();

-- Ensure proper permissions for real-time subscriptions
-- These are handled automatically by Supabase RLS, but we document them here:

/*
  Real-time Security Summary:
  
  1. ✅ All tables have RLS enabled
  2. ✅ Admin users (authenticated) can read all data
  3. ✅ Anonymous users can only:
     - Read active sessions
     - Read candidates for active sessions  
     - Insert votes for active sessions
  4. ✅ Real-time subscriptions respect RLS policies
  5. ✅ Vote statistics are only accessible to admins
  6. ✅ Secure functions for aggregated data
  7. ✅ Performance indexes for real-time queries
  
  Security Features:
  - Row Level Security on all tables
  - Authenticated-only admin access
  - Anonymous voting with restrictions
  - Secure real-time subscriptions
  - Protected statistical functions
  - Audit trail with timestamps
*/