-- Add FTS column and 'content' column for future-proofing
alter table papers
add column if not exists content text, -- Future use: Full text of the paper
add column if not exists fts tsvector;

-- Create function to update FTS column
create or replace function papers_fts_update()
returns trigger as $$
begin
  -- Combine Title, Abstract, and Content (if available)
  new.fts = to_tsvector('english', 
    coalesce(new.title, '') || ' ' || 
    coalesce(new.abstract, '') || ' ' || 
    coalesce(new.content, '')
  );
  return new;
end;
$$ language plpgsql;

-- Create trigger to keep FTS updated
drop trigger if exists papers_fts_update on papers;
create trigger papers_fts_update
before insert or update on papers
for each row
execute function papers_fts_update();

-- Index the FTS column for performance
create index if not exists papers_fts_idx on papers using gin (fts);

-- Backfill existing data
update papers set fts = to_tsvector('english', coalesce(title, '') || ' ' || coalesce(abstract, ''));

-- Updated match_papers function using RRF (Reciprocal Rank Fusion)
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
  similarity float -- This will now represent the RRF score
)
language plpgsql
as $$
begin
  return query
  with vector_results as (
    select
      p.id,
      1 - (p.embedding <=> query_embedding) as vector_score,
      row_number() over (order by p.embedding <=> query_embedding) as rank_vec
    from papers p
    where 1 - (p.embedding <=> query_embedding) > match_threshold
    order by p.embedding <=> query_embedding
    limit match_count * 2 -- Fetch more to allow for intersection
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
    c.rrf_score as similarity
  from combined_results c
  join papers on papers.id = c.id
  order by c.rrf_score desc
  limit match_count;
end;
$$;
