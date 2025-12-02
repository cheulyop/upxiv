-- Fix type mismatch in match_papers function (numeric vs float) again.
-- The previous update (20251202000000) accidentally removed the ::float cast.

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
      )::float as rrf_score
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
