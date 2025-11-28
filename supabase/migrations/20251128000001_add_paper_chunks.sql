-- Paper Chunks Table
create table if not exists paper_chunks (
  id uuid default gen_random_uuid() primary key,
  paper_id text references papers(id) on delete cascade not null,
  content text not null,
  embedding vector(4096), -- Solar Embedding Dimension
  chunk_index int,
  metadata jsonb, -- Stores context like headers: {"h1": "Introduction", "page": 1}
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- Index for vector search
-- Note: HNSW supports max 2000 dims. Solar uses 4096. 
-- Using exact search (no index) for MVP or switch to IVFFlat later.
-- create index on paper_chunks using hnsw (embedding vector_cosine_ops);

-- Hybrid Search Function for Chunks (RAG)
create or replace function match_paper_chunks (
  query_embedding vector(4096),
  match_threshold float,
  match_count int
)
returns table (
  id uuid,
  paper_id text,
  content text,
  similarity float,
  paper_title text,
  paper_published_at timestamp with time zone
)
language plpgsql
as $$
begin
  return query
  select
    pc.id,
    pc.paper_id,
    pc.content,
    1 - (pc.embedding <=> query_embedding) as similarity,
    p.title as paper_title,
    p.published_at as paper_published_at
  from paper_chunks pc
  join papers p on pc.paper_id = p.id
  where 1 - (pc.embedding <=> query_embedding) > match_threshold
  order by pc.embedding <=> query_embedding
  limit match_count;
end;
$$;
