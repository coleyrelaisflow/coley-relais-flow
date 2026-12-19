alter table public.orders add column sale_type text not null default 'livraison';

alter table public.products alter column low_stock_threshold set default 5;
update public.products set low_stock_threshold = greatest(low_stock_threshold + 1, 5) where id is not null;

alter table public.merchants add column activations_count integer not null default 0;
update public.merchants set activations_count = 1 where paid_until is not null;

alter table public.admin_settings add column auto_activate boolean not null default false;

create table public.merchant_locks (
  user_id uuid primary key,
  pin_hash text not null,
  pin_salt text not null,
  updated_at timestamptz not null default now()
);
grant all on public.merchant_locks to service_role;
alter table public.merchant_locks enable row level security;

create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  operator text not null,
  transaction_ref text not null,
  amount integer not null default 5000,
  status text not null default 'en_attente',
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create unique index payment_requests_ref_key on public.payment_requests (lower(transaction_ref));
create index payment_requests_user_idx on public.payment_requests (user_id, created_at desc);
create index payment_requests_status_idx on public.payment_requests (status, created_at desc);
grant all on public.payment_requests to service_role;
alter table public.payment_requests enable row level security;