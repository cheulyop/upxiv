drop function if exists match_papers(vector, float, int, text);
drop function if exists match_papers(vector, float, int);

create or replace function match_papers (
  query_embedding vector(4096),
  match_threshold float,
  match_count int,
  query_text text default ''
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
    1 - (papers.embedding <=> query_embedding) as similarity,
    papers.is_ingested
  from papers
  where 1 - (papers.embedding <=> query_embedding) > match_threshold
  order by papers.embedding <=> query_embedding
  limit match_count;
end;
$$;