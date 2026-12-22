-- An invoice is claimed ('reading') before Claude reads it, so concurrent requests for the same
-- invoice can't each read it and insert their own copy of the lines.
alter table public.invoices drop constraint invoices_status_check;
alter table public.invoices
  add constraint invoices_status_check check (status in ('pending', 'reading', 'read', 'failed'));

-- Remove duplicate lines left by concurrent reads before the claim existed: keep the first copy of
-- each position per invoice.
delete from public.invoice_lines l
using public.invoice_lines k
where l.invoice_id = k.invoice_id
  and l.position = k.position
  and l.id > k.id;

alter table public.invoice_lines
  add constraint invoice_lines_invoice_position_key unique (invoice_id, position);
