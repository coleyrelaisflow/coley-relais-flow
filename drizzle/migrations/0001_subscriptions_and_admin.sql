create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.merchants (
  user_id uuid primary key,
  name text not null default '',
  email text not null default '',
  trial_ends_at timestamptz not null default (now() + interval '7 days'),
  paid_until timestamptz,
  created_at timestamptz not null default now()
);
create index merchants_created_at_idx on public.merchants (created_at desc, user_id);
grant select on public.merchants to authenticated;
grant all on public.merchants to service_role;
alter table public.merchants enable row level security;
create policy "Merchant reads own subscription" on public.merchants
  for select to authenticated using (user_id = (select auth.uid()));

-- Accès ouvert pendant l'essai ou l'abonnement ; l'administrateur garde toujours l'accès.
create or replace function public.has_access()
returns boolean
language sql
stable
set search_path = public
as $$
  select public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.merchants m
      where m.user_id = auth.uid()
        and greatest(m.trial_ends_at, coalesce(m.paid_until, m.trial_ends_at)) > now()
    )
$$;
revoke execute on function public.has_access() from public, anon;
grant execute on function public.has_access() to authenticated, service_role;

alter policy "Owner manages orders" on public.orders
  using (user_id = (select auth.uid()) and (select public.has_access()))
  with check (user_id = (select auth.uid()) and (select public.has_access()));
alter policy "Owner manages products" on public.products
  using (user_id = (select auth.uid()) and (select public.has_access()))
  with check (user_id = (select auth.uid()) and (select public.has_access()));
alter policy "Owner manages relays" on public.relays
  using (user_id = (select auth.uid()) and (select public.has_access()))
  with check (user_id = (select auth.uid()) and (select public.has_access()));
alter policy "Owner manages settings" on public.seller_settings
  using (user_id = (select auth.uid()) and (select public.has_access()))
  with check (user_id = (select auth.uid()) and (select public.has_access()));
alter policy "Owner manages settlements" on public.settlements
  using (user_id = (select auth.uid()) and (select public.has_access()))
  with check (user_id = (select auth.uid()) and (select public.has_access()));

insert into public.user_roles (user_id, role)
values ('27f11cf9-0c42-455d-aeb5-483b451bc4e2', 'admin')
on conflict (user_id, role) do nothing;