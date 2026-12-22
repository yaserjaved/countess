-- Expiry dates: label close-ups are photos of kind 'label'; Claude reads the best-before date and
-- batch number into product_batches, which feeds the "use first" list.

alter table public.photos
  add column kind text not null default 'count' check (kind in ('count', 'label'));

create table public.product_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid references public.count_sessions (id) on delete cascade,
  photo_id uuid references public.photos (id) on delete set null,
  product_id uuid not null references public.products (id) on delete cascade,
  best_before date not null,
  batch text,
  quantity integer check (quantity >= 0),  -- units counted in that session, when known
  status text not null default 'open' check (status in ('open', 'used')),
  created_at timestamptz not null default now()
);

create index on public.product_batches (user_id, status, best_before);
create index on public.product_batches (session_id);
create index on public.product_batches (product_id);

alter table public.product_batches enable row level security;

create policy "own batches" on public.product_batches
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
