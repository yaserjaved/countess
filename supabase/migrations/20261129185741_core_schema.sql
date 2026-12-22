-- Countess core schema: catalogue, count sessions, photos, results, invoices, corrections.
-- Feature tables (suppliers, contract_prices, damage_reports, ...) get their own migrations later.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  pack_type text not null default 'single' check (pack_type in ('single', 'case', 'crate')),
  units_per_pack integer check (units_per_pack > 0),
  barcode text,
  unit_price numeric(10, 2) check (unit_price >= 0),
  reference_image_path text,
  created_at timestamptz not null default now()
);

create table public.count_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('receiving', 'stocktake')),
  status text not null default 'open' check (status in ('open', 'processing', 'review', 'confirmed')),
  supplier text,
  created_at timestamptz not null default now()
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.count_sessions (id) on delete cascade,
  storage_path text not null,
  width integer,
  height integer,
  quality_flags jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.count_lines (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.count_sessions (id) on delete cascade,
  product_id uuid not null references public.products (id),
  claude_count integer,
  sam_count integer,
  final_count integer,
  confidence real check (confidence between 0 and 1),
  flagged boolean not null default false,
  created_at timestamptz not null default now(),
  unique (session_id, product_id)
);

create table public.detections (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos (id) on delete cascade,
  product_id uuid references public.products (id),
  polygon jsonb not null,
  score real,
  source text not null check (source in ('sam', 'yolo', 'user')),
  created_at timestamptz not null default now()
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.count_sessions (id) on delete cascade,
  supplier text,
  storage_path text not null,
  parsed jsonb,
  created_at timestamptz not null default now()
);

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  product_id uuid references public.products (id),
  description text not null,
  quantity numeric(10, 2) not null,
  unit_price numeric(10, 2)
);

-- Every user correction becomes YOLO training data.
create table public.corrections (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos (id) on delete cascade,
  product_id uuid references public.products (id),
  action text not null check (action in ('added', 'removed')),
  polygon jsonb not null,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index on public.count_sessions (user_id, created_at desc);
create index on public.photos (session_id);
create index on public.count_lines (session_id);
create index on public.count_lines (product_id);
create index on public.detections (photo_id);
create index on public.invoices (session_id);
create index on public.invoice_lines (invoice_id);
create index on public.corrections (photo_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: users see only their own sessions and everything under them.
-- The backend uses the service role key, which bypasses RLS.
-- ---------------------------------------------------------------------------

alter table public.products enable row level security;
alter table public.count_sessions enable row level security;
alter table public.photos enable row level security;
alter table public.count_lines enable row level security;
alter table public.detections enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.corrections enable row level security;

-- Shared catalogue: readable by signed-in users, written by the backend only.
create policy "products readable" on public.products
  for select to authenticated using (true);

create policy "own sessions" on public.count_sessions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own photos" on public.photos
  for all to authenticated
  using (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())));

create policy "own count lines" on public.count_lines
  for all to authenticated
  using (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())));

create policy "own detections" on public.detections
  for all to authenticated
  using (exists (
    select 1 from public.photos p join public.count_sessions s on s.id = p.session_id
    where p.id = photo_id and s.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.photos p join public.count_sessions s on s.id = p.session_id
    where p.id = photo_id and s.user_id = (select auth.uid())));

create policy "own invoices" on public.invoices
  for all to authenticated
  using (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())));

create policy "own invoice lines" on public.invoice_lines
  for all to authenticated
  using (exists (
    select 1 from public.invoices i join public.count_sessions s on s.id = i.session_id
    where i.id = invoice_id and s.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.invoices i join public.count_sessions s on s.id = i.session_id
    where i.id = invoice_id and s.user_id = (select auth.uid())));

create policy "own corrections" on public.corrections
  for all to authenticated
  using (created_by = (select auth.uid()))
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.photos p join public.count_sessions s on s.id = p.session_id
      where p.id = photo_id and s.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Storage: private buckets. Objects live under <user_id>/<session_id>/<file>.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('photos', 'photos', false, 20971520, array['image/jpeg', 'image/heic', 'image/heif', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
  ('invoices', 'invoices', false, 20971520, array['image/jpeg', 'image/heic', 'image/heif', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy "own files read" on storage.objects
  for select to authenticated
  using (bucket_id in ('photos', 'invoices') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own files upload" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('photos', 'invoices') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own files delete" on storage.objects
  for delete to authenticated
  using (bucket_id in ('photos', 'invoices') and (storage.foldername(name))[1] = (select auth.uid())::text);
