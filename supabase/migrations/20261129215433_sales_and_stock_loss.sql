-- Sales (till exports; for the demo they are SIMULATED and marked source = 'simulated') and the
-- stock-loss calculation: expected = previous stock-take + deliveries − sales, against the latest
-- stock-take. Quantities are in the product's counted unit.

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  sold_on date not null,
  quantity numeric(12, 3) not null check (quantity >= 0),
  net_sales numeric(12, 2),
  source text not null check (source in ('simulated', 'import')),
  created_at timestamptz not null default now()
);

create index on public.sales (user_id, product_id, sold_on);

alter table public.sales enable row level security;

create policy "own sales" on public.sales
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Runs as the caller (security invoker), so row-level security limits it to their own data.
create or replace function public.stock_loss()
returns table (
  product_id uuid,
  name text,
  pack_type text,
  previous_count numeric,
  previous_at timestamptz,
  delivered numeric,
  sold numeric,
  expected numeric,
  counted numeric,
  counted_at timestamptz,
  gap numeric,
  unit_price numeric,
  gap_value numeric,
  simulated boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  with takes as (
    select cl.product_id, s.created_at,
           coalesce(cl.user_count, cl.final_count)::numeric as qty,
           row_number() over (partition by cl.product_id order by s.created_at desc) as rn
    from count_lines cl
    join count_sessions s on s.id = cl.session_id
    where s.kind = 'stocktake' and s.status in ('review', 'confirmed') and s.user_id = (select auth.uid())
  ),
  pairs as (
    select l.product_id, p.qty as previous_count, p.created_at as previous_at, l.qty as counted, l.created_at as counted_at
    from takes l
    join takes p on p.product_id = l.product_id and p.rn = 2
    where l.rn = 1
  ),
  delivered as (
    select pr.product_id,
           sum(coalesce(cl.user_count, cl.final_count) - coalesce((
             select sum(dr.units) from damage_reports dr
             where dr.session_id = s.id and dr.product_id = pr.product_id and dr.status = 'open'), 0))::numeric as qty
    from pairs pr
    join count_sessions s on s.user_id = (select auth.uid()) and s.kind = 'receiving'
      and s.status in ('review', 'confirmed') and s.created_at > pr.previous_at and s.created_at <= pr.counted_at
    join count_lines cl on cl.session_id = s.id and cl.product_id = pr.product_id
    group by pr.product_id
  ),
  sold as (
    select pr.product_id, sum(sa.quantity)::numeric as qty, bool_or(sa.source = 'simulated') as simulated
    from pairs pr
    join sales sa on sa.product_id = pr.product_id and sa.user_id = (select auth.uid())
      and sa.sold_on >= pr.previous_at::date and sa.sold_on < pr.counted_at::date
    group by pr.product_id
  ),
  price as (
    select distinct on (il.product_id) il.product_id, il.paid_price
    from invoice_lines il
    join invoices i on i.id = il.invoice_id
    join count_sessions s on s.id = i.session_id
    where s.user_id = (select auth.uid()) and il.paid_price is not null
    order by il.product_id, i.created_at desc
  )
  select pr.product_id, p.name, p.pack_type,
         pr.previous_count, pr.previous_at,
         coalesce(d.qty, 0), coalesce(so.qty, 0),
         pr.previous_count + coalesce(d.qty, 0) - coalesce(so.qty, 0) as expected,
         pr.counted, pr.counted_at,
         pr.counted - (pr.previous_count + coalesce(d.qty, 0) - coalesce(so.qty, 0)) as gap,
         coalesce(pc.paid_price, p.unit_price) as unit_price,
         (pr.counted - (pr.previous_count + coalesce(d.qty, 0) - coalesce(so.qty, 0))) * coalesce(pc.paid_price, p.unit_price) as gap_value,
         coalesce(so.simulated, false)
  from pairs pr
  join products p on p.id = pr.product_id
  left join delivered d on d.product_id = pr.product_id
  left join sold so on so.product_id = pr.product_id
  left join price pc on pc.product_id = pr.product_id
  order by (pr.counted - (pr.previous_count + coalesce(d.qty, 0) - coalesce(so.qty, 0))) * coalesce(pc.paid_price, p.unit_price, 1) asc;
$$;

grant execute on function public.stock_loss() to authenticated;
