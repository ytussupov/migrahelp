-- Keyword RAG fallback so MigraAI can retrieve reviewed sources without a paid embedding API.
alter table public.knowledge_chunks
  add column if not exists search_vector tsvector
  generated always as (
    setweight(to_tsvector('simple', coalesce(source_title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(topic, '')), 'B') ||
    to_tsvector('simple', coalesce(content, ''))
  ) stored;

create index if not exists knowledge_chunks_search_vector_idx
  on public.knowledge_chunks using gin (search_vector);

create or replace function public.search_knowledge_chunks(
  p_query text,
  p_jurisdiction char(2),
  p_match_count integer default 6
)
returns table (
  id uuid,
  source_title text,
  source_url text,
  content text,
  effective_from date,
  effective_to date,
  similarity real
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with query as (
    select websearch_to_tsquery('simple', left(coalesce(p_query, ''), 1000)) as terms
  )
  select k.id, k.source_title, k.source_url, k.content, k.effective_from, k.effective_to,
    ts_rank_cd(k.search_vector, query.terms)::real as similarity
  from public.knowledge_chunks k, query
  where p_jurisdiction ~ '^[A-Z]{2}$'
    and k.jurisdiction = p_jurisdiction
    and k.reviewed_at is not null
    and (k.effective_from is null or k.effective_from <= current_date)
    and (k.effective_to is null or k.effective_to >= current_date)
    and numnode(query.terms) > 0
    and k.search_vector @@ query.terms
  order by ts_rank_cd(k.search_vector, query.terms) desc, k.source_title
  limit least(greatest(p_match_count, 1), 10);
$$;

revoke all on function public.search_knowledge_chunks(text, char, integer) from public, anon, authenticated;
grant execute on function public.search_knowledge_chunks(text, char, integer) to service_role;
