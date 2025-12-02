-- 1. Create Indices
-- Papers: Use HNSW with Binary Quantization (Fastest Search)
-- Note: If this fails due to timeout, switch to IVFFlat.
drop index if exists papers_embedding_idx;
create index papers_embedding_idx on papers using hnsw ((binary_quantize(embedding)::bit(4096)) bit_hamming_ops);

-- Chunks: Use IVFFlat with Binary Quantization (Faster Build, Low Memory)
-- HNSW failed due to maintenance_work_mem limits on 200k+ rows.
drop index if exists paper_chunks_embedding_idx;
create index paper_chunks_embedding_idx on paper_chunks using ivfflat ((binary_quantize(embedding)::bit(4096)) bit_hamming_ops) with (lists = 450);

drop index if exists papers_fts_idx;
create index papers_fts_idx on papers using gin (fts);

-- 2. Update match_papers (Re-Ranking)
create or replace function match_papers (
  query_embedding vector(4096),
  query_text text,
  match_threshold float,
  match_count int,
  rrf_k int default 60
)
returns table (
  id text,
  title text,
  abstract text,
  authors text[],
  published_at timestamp with time zone,
  updated_at timestamp with time zone,
  pdf_url text,
  category text,
  categories text[],
  similarity float,
  is_ingested boolean
)
language plpgsql
as $$
begin
  return query
  with vector_candidates as (
    -- 1. Approximate Search using Binary Index (Hamming Distance)
    select
      p.id
    from papers p
    order by (binary_quantize(p.embedding)::bit(4096)) <~> (binary_quantize(query_embedding)::bit(4096))
    limit match_count * 20
  ),
  vector_results as (
    -- 2. Exact Re-Ranking of Candidates
    select
      p.id,
      1 - (p.embedding <=> query_embedding) as vector_score,
      row_number() over (order by p.embedding <=> query_embedding) as rank_vec
    from papers p
    join vector_candidates vc on p.id = vc.id
    where 1 - (p.embedding <=> query_embedding) > match_threshold
    order by vector_score desc
    limit match_count * 2
  ),
  fts_results as (
    select
      p.id,
      ts_rank(p.fts, websearch_to_tsquery('english', query_text)) as fts_score,
      row_number() over (order by ts_rank(p.fts, websearch_to_tsquery('english', query_text)) desc) as rank_fts
    from papers p
    where query_text is not null and query_text != '' 
      and p.fts @@ websearch_to_tsquery('english', query_text)
    order by fts_score desc
    limit match_count * 2
  ),
  combined_results as (
    select
      coalesce(v.id, f.id) as id,
      (
        coalesce(1.0 / (rrf_k + v.rank_vec), 0.0) +
        coalesce(1.0 / (rrf_k + f.rank_fts), 0.0)
      ) as rrf_score
    from vector_results v
    full outer join fts_results f on v.id = f.id
  )
  select
    papers.id,
    papers.title,
    papers.abstract,
    papers.authors,
    papers.published_at,
    papers.updated_at,
    papers.pdf_url,
    papers.category,
    papers.categories,
    c.rrf_score as similarity,
    papers.is_ingested
  from combined_results c
  join papers on papers.id = c.id
  order by c.rrf_score desc
  limit match_count;
end;
$$;

-- 3. Update match_paper_chunks (Re-Ranking)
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
  with candidates as (
    select
      pc.id
    from paper_chunks pc
    order by (binary_quantize(pc.embedding)::bit(4096)) <~> (binary_quantize(query_embedding)::bit(4096))
    limit match_count * 20
  )
  select
    pc.id,
    pc.paper_id,
    pc.content,
    1 - (pc.embedding <=> query_embedding) as similarity,
    p.title as paper_title,
    p.published_at as paper_published_at
  from paper_chunks pc
  join candidates c on pc.id = c.id
  join papers p on pc.paper_id = p.id
  where 1 - (pc.embedding <=> query_embedding) > match_threshold
  order by pc.embedding <=> query_embedding
  limit match_count;
end;
$$;