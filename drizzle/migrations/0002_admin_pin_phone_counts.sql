alter table public.seller_settings add column phone text not null default '';

create table public.admin_settings (
  id boolean primary key default true check (id),
  pin_hash text not null,
  pin_salt text not null,
  updated_at timestamptz not null default now()
);
grant all on public.admin_settings to service_role;
alter table public.admin_settings enable row level security;

insert into public.admin_settings (id, pin_hash, pin_salt) values (true, '232af517da5c7d2e0a7abace41848edc8ceaf6a4b22fecb07a4eb5b10b3362bc', '94ef7a861ab453fea6a11140ddfc29b7');

create or replace function public.order_status_counts()
returns table (status text, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select o.status, count(*) from public.orders o group by o.status
$$;
revoke execute on function public.order_status_counts() from public, anon;
grant execute on function public.order_status_counts() to authenticated, service_role;
