-- Function to find papers that are marked 'ingested' but have suspiciously short content.
-- This indicates an HTML error page was saved as the full text.
CREATE OR REPLACE FUNCTION find_suspicious_papers(min_length int DEFAULT 500)
RETURNS TABLE (id text, text_len int)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT p.id, length(p.full_text)
  FROM papers p
  WHERE p.is_ingested = true
    AND (p.full_text IS NULL OR length(p.full_text) < min_length);
END;
$$;
