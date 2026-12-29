-- Never expose draft or stale directory records to app users.
alter table public.places add column if not exists verified_at timestamptz;
comment on column public.places.verified_at is 'Set only after a human checks the record and its source; clear when the listing goes stale.';

drop policy if exists "active places are readable" on public.places;
create policy "verified active places are readable" on public.places
  for select to anon, authenticated using (is_active and verified_at is not null and source_url is not null);

create or replace function public.search_places_nearby(
  p_latitude double precision,
  p_longitude double precision,
  p_radius_meters integer default 10000,
  p_category public.place_category default null,
  p_limit integer default 100
)
returns setof public.places
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select p.* from public.places p
  where p.is_active and p.verified_at is not null and p.source_url is not null
    and p_latitude between -90 and 90
    and p_longitude between -180 and 180
    and (p_category is null or p.category = p_category)
    and extensions.st_dwithin(
      p.location,
      extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography,
      least(greatest(p_radius_meters, 250), 50000)
    )
  order by p.location <-> extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
  limit least(greatest(p_limit, 1), 200);
$$;
revoke all on function public.search_places_nearby(double precision, double precision, integer, public.place_category, integer) from public;
grant execute on function public.search_places_nearby(double precision, double precision, integer, public.place_category, integer) to anon, authenticated;
