-- Suppliers, contract prices, and the price check on every invoice line.
-- Prices are per COUNTED unit (per case when cases are counted), the unit the app shows.

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  email text,
  created_at timestamptz not null default now()
);
create unique index suppliers_user_name_key on public.suppliers (user_id, lower(name));

alter table public.count_sessions
  add column supplier_id uuid references public.suppliers (id) on delete set null;
create index on public.count_sessions (supplier_id);

create table public.contract_prices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  unit_price numeric(10, 4) not null check (unit_price >= 0),
  updated_at timestamptz not null default now(),
  unique (supplier_id, product_id)
);
create index on public.contract_prices (product_id);

-- What was paid per counted unit, what it should have been, and where that came from.
alter table public.invoice_lines
  add column paid_price numeric(10, 4),
  add column reference_price numeric(10, 4),
  add column reference_source text check (reference_source in ('contract', 'last_paid'));

alter table public.suppliers enable row level security;
alter table public.contract_prices enable row level security;

create policy "own suppliers" on public.suppliers
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own contract prices" on public.contract_prices
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.suppliers s where s.id = supplier_id and s.user_id = (select auth.uid())));
