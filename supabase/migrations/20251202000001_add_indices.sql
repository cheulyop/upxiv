CREATE INDEX IF NOT EXISTS papers_published_at_idx ON papers (published_at);
CREATE INDEX IF NOT EXISTS papers_is_ingested_idx ON papers (is_ingested);
