/*
  # Update Perfect to Prefect for Prefectship Positions

  1. Database Changes
    - Update check constraint to use "Prefect" instead of "Perfect"
    - Update existing candidate records to use correct spelling
    - Maintain all other position names unchanged

  2. Data Migration
    - Convert all existing "Perfect" positions to "Prefect"
    - Preserve all vote records and relationships
    - Update constraint to allow new spelling

  3. Security
    - Maintain existing RLS policies
    - No changes to permissions or access control
*/

-- First, update existing candidate records to use "Prefect" spelling
UPDATE candidates 
SET position = REPLACE(position, ' Perfect', ' Prefect')
WHERE position LIKE '% Perfect';

-- Drop the existing check constraint
ALTER TABLE candidates DROP CONSTRAINT IF EXISTS candidates_position_check;

-- Add the updated check constraint with "Prefect" spelling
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