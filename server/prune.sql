-- 1. Remove redundancy: Clear full_text from papers table (since chunks exist or text is retrievable)
-- This clears text storage but keeps metadata.
UPDATE papers 
SET full_text = NULL 
WHERE full_text IS NOT NULL;

-- 2. Prune Vectors: Delete chunks for papers older than 30 days
-- This frees up the majority of space (vectors are heavy).
DELETE FROM paper_chunks 
WHERE paper_id IN (
    SELECT id FROM papers 
    WHERE published_at < (NOW() - INTERVAL '30 days')
);

-- 3. (Optional) Vacuum to reclaim disk space immediately
-- Note: VACUUM FULL locks tables. Standard VACUUM is usually enough for Postgres to reuse space, 
-- but to see the "Database Size" metric drop in Supabase immediately, VACUUM FULL is often needed.
-- VACUUM FULL; 
