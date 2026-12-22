-- Core flow: processing state on sessions, review fields on count lines, invoice detail and
-- matching, and per-user stock levels for stock-take suggestions.

-- ---------------------------------------------------------------------------
-- Sessions: a failed state with a reason, and when processing finished.
-- ---------------------------------------------------------------------------
alter table public.count_sessions drop constraint count_sessions_status_check;
alter table public.count_sessions
  add constraint count_sessions_status_check
    check (status in ('open', 'processing', 'review', 'confirmed', 'failed')),
  add column error text,
  add column processed_at timestamptz,
  add column confirmed_at timestamptz;

-- ---------------------------------------------------------------------------
-- Count lines: why a line is flagged, and the count staff set on review.
-- The displayed count is coalesce(user_count, final_count).
-- ---------------------------------------------------------------------------
alter table public.count_lines
  add column flag_reason text,
  add column user_count integer check (user_count >= 0),
  add column photo_ids uuid[] not null default '{}';

-- Photos: set once the backend has counted them.
alter table public.photos add column processed_at timestamptz;

-- ---------------------------------------------------------------------------
-- Invoices: what Claude read, and how each line maps onto what was counted.
-- ---------------------------------------------------------------------------
alter table public.invoices
  add column status text not null default 'pending' check (status in ('pending', 'read', 'failed')),
  add column error text,
  add column invoice_number text,
  add column invoice_date date,
  add column currency text not null default 'EUR';

alter table public.invoice_lines
  add column position integer not null default 0,
  add column unit text,
  add column units_per_pack integer check (units_per_pack > 0),
  add column line_total numeric(10, 2),
  -- The invoice quantity expressed in the unit that was counted (e.g. 2 cases of 24 -> 2 when
  -- cases were counted, 48 when single cans were counted). Null until matched.
  add column expected_count numeric(10, 2),
  add column match_note text;

create index on public.invoice_lines (product_id);

-- Catalogue names are unique ignoring case, so the backend can reuse products across sessions.
create unique index products_name_lower_key on public.products (lower(name));

-- ---------------------------------------------------------------------------
-- Stock levels: each user's minimum and par level per product (set from the Stock tab).
-- ---------------------------------------------------------------------------
create table public.stock_levels (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  min_level integer not null default 0 check (min_level >= 0),
  par_level integer not null default 0 check (par_level >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index on public.stock_levels (product_id);

alter table public.stock_levels enable row level security;

create policy "own stock levels" on public.stock_levels
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
