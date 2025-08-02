/*
  # Image Storage System for Candidate Profiles

  1. Storage Setup
    - Create storage buckets for candidate images and thumbnails
    - Set up proper RLS policies for secure access
    - Add file size and type restrictions

  2. Database Changes
    - Add thumbnail_url column to candidates table
    - Create helper functions for image management
    - Add cleanup triggers for deleted candidates

  3. Security
    - Authenticated users can upload/manage images
    - Public can view images (for voting interface)
    - Automatic cleanup when candidates are deleted
*/

-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('candidate-images', 'candidate-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('candidate-thumbnails', 'candidate-thumbnails', true, 1048576, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage policies for candidate-images bucket
CREATE POLICY "Authenticated users can upload candidate images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'candidate-images');

CREATE POLICY "Authenticated users can update candidate images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'candidate-images');

CREATE POLICY "Authenticated users can delete candidate images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'candidate-images');

CREATE POLICY "Public can view candidate images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'candidate-images');

-- Storage policies for candidate-thumbnails bucket
CREATE POLICY "Authenticated users can upload candidate thumbnails"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'candidate-thumbnails');

CREATE POLICY "Authenticated users can update candidate thumbnails"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'candidate-thumbnails');

CREATE POLICY "Authenticated users can delete candidate thumbnails"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'candidate-thumbnails');

CREATE POLICY "Public can view candidate thumbnails"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'candidate-thumbnails');

-- Add thumbnail_url column to candidates table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'candidates' AND column_name = 'thumbnail_url'
  ) THEN
    ALTER TABLE candidates ADD COLUMN thumbnail_url text;
  END IF;
END $$;

-- Function to extract filename from storage URL
CREATE OR REPLACE FUNCTION extract_storage_filename(url text)
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  IF url IS NULL OR url = '' THEN
    RETURN NULL;
  END IF;
  
  -- Extract filename from the end of the URL
  RETURN substring(url from '[^/]+$');
END;
$$;

-- Function to clean up old images when candidate is deleted
CREATE OR REPLACE FUNCTION cleanup_candidate_images()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  image_filename text;
  thumbnail_filename text;
BEGIN
  -- Extract and delete original image
  IF OLD.image_url IS NOT NULL AND OLD.image_url LIKE '%candidate-images%' THEN
    image_filename := extract_storage_filename(OLD.image_url);
    IF image_filename IS NOT NULL THEN
      DELETE FROM storage.objects 
      WHERE bucket_id = 'candidate-images' 
      AND name = image_filename;
    END IF;
  END IF;
  
  -- Extract and delete thumbnail
  IF OLD.thumbnail_url IS NOT NULL AND OLD.thumbnail_url LIKE '%candidate-thumbnails%' THEN
    thumbnail_filename := extract_storage_filename(OLD.thumbnail_url);
    IF thumbnail_filename IS NOT NULL THEN
      DELETE FROM storage.objects 
      WHERE bucket_id = 'candidate-thumbnails' 
      AND name = thumbnail_filename;
    END IF;
  END IF;
  
  RETURN OLD;
END;
$$;

-- Create trigger for image cleanup
DROP TRIGGER IF EXISTS cleanup_candidate_images_trigger ON candidates;
CREATE TRIGGER cleanup_candidate_images_trigger
  BEFORE DELETE ON candidates
  FOR EACH ROW
  EXECUTE FUNCTION cleanup_candidate_images();

-- Function to build storage URL (will be used by the frontend)
CREATE OR REPLACE FUNCTION build_storage_url(bucket_name text, filename text)
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  IF filename IS NULL OR filename = '' THEN
    RETURN NULL;
  END IF;
  
  -- Return a relative path that the frontend can construct the full URL from
  RETURN bucket_name || '/' || filename;
END;
$$;

-- Update vote_statistics view to handle image URLs properly
DROP VIEW IF EXISTS vote_statistics;
CREATE OR REPLACE VIEW vote_statistics AS
SELECT 
  v.session_code,
  v."position",
  v.candidate_id,
  c.name as candidate_name,
  c.course,
  c.image_url,
  c.thumbnail_url,
  COUNT(*) as vote_count
FROM votes v
JOIN candidates c ON v.candidate_id = c.id
GROUP BY v.session_code, v."position", v.candidate_id, c.name, c.course, c.image_url, c.thumbnail_url
ORDER BY v.session_code, v."position", vote_count DESC;

-- Secure the view with RLS
ALTER VIEW vote_statistics SET (security_barrier = true);

-- Grant access to the view for authenticated users
GRANT SELECT ON vote_statistics TO authenticated;

-- Grant access to storage functions
GRANT EXECUTE ON FUNCTION extract_storage_filename(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION build_storage_url(text, text) TO authenticated, anon;

-- Create indexes for better performance with image queries
CREATE INDEX IF NOT EXISTS idx_candidates_image_url ON candidates(image_url) WHERE image_url IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_candidates_thumbnail_url ON candidates(thumbnail_url) WHERE thumbnail_url IS NOT NULL;