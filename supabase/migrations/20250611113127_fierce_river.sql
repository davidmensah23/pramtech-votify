/*
  # Add INSERT policy for anonymous users on voting_sessions

  1. Security Changes
    - Add policy to allow anonymous users to insert voting sessions
    - This enables the admin dashboard to create new sessions without authentication
    
  Note: This is for admin functionality. In production, consider implementing 
  proper authentication and restricting this to authenticated admin users.
*/

-- Add policy to allow anonymous users to insert voting sessions
CREATE POLICY "Anonymous can create voting sessions"
  ON voting_sessions
  FOR INSERT
  TO anon
  WITH CHECK (true);