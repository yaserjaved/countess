-- Faster review: the processing screen shows real progress and hears about changes instantly
-- (realtime instead of polling); photos get a small preview for the review screen.

alter table public.count_sessions add column progress jsonb;
alter table public.photos add column preview_path text;

-- Push row changes to the app (row-level security still applies to what each user receives).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'count_sessions') then
    alter publication supabase_realtime add table public.count_sessions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'invoices') then
    alter publication supabase_realtime add table public.invoices;
  end if;
end $$;
