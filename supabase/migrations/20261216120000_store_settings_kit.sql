-- Kit pricing: admin-editable multiplier + pack on order lines (additive)

create table if not exists public.store_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.store_settings enable row level security;

insert into public.store_settings (key, value)
values ('kit_multiplier', '4.25')
on conflict (key) do nothing;

alter table public.order_items
  add column if not exists pack text not null default 'single';

alter table public.order_items
  drop constraint if exists order_items_pack_valid;

alter table public.order_items
  add constraint order_items_pack_valid check (pack in ('single', 'kit'));
