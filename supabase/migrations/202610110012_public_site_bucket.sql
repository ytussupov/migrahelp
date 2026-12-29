-- Public bucket for the Privacy Policy, Terms of Use and Support pages required by App Store Connect.
-- Content is published with scripts/publish-legal.sh; only text files are allowed.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('public-site', 'public-site', true, array['text/plain'])
on conflict (id) do update set public = true, allowed_mime_types = excluded.allowed_mime_types;
