-- Damage found on delivery photos. Damaged units are subtracted from the accepted count and the
-- photo is evidence for the claim. Staff can dismiss a report that isn't real damage.
create table public.damage_reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.count_sessions (id) on delete cascade,
  photo_id uuid not null references public.photos (id) on delete cascade,
  product_id uuid references public.products (id),
  damage_type text not null check (damage_type in ('dented', 'broken', 'crushed', 'leaking', 'torn', 'wilted', 'bruised', 'other')),
  description text,
  units integer not null default 1 check (units > 0),
  box jsonb not null,            -- [x1, y1, x2, y2] in photo pixels
  polygon jsonb,                 -- outline pieces in photo pixels (SAM), when one matched
  confidence real check (confidence between 0 and 1),
  status text not null default 'open' check (status in ('open', 'dismissed')),
  created_at timestamptz not null default now()
);

create index on public.damage_reports (session_id);
create index on public.damage_reports (photo_id);

alter table public.damage_reports enable row level security;

create policy "own damage reports" on public.damage_reports
  for all to authenticated
  using (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.count_sessions s where s.id = session_id and s.user_id = (select auth.uid())));
