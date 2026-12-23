/*
# Réglages admin : PIN, téléphone, compteurs d'activation

1. Tables modifiées
   - `seller_settings` : ajoute phone (numéro du vendeur, vide par défaut).
2. Nouvelles tables
   - `admin_settings` : réglages d'administration (une seule ligne, id fixé à true) —
     hash et sel du code PIN d'administration. Service_role uniquement (aucune
     politique RLS : invisible via l'API Data).
   - `merchant_locks` : hash et sel du code PIN personnel de chaque marchand,
     clé primaire user_id. Service_role uniquement.
3. Fonctions
   - `order_status_counts()` : nombre de commandes par statut (security invoker :
     la politique RLS de orders s'applique). Exécutée par authenticated.
4. Sécurité
   - EXECUTE de order_status_counts révoqué à public/anon, donné à authenticated
     et service_role. admin_settings et merchant_locks réservées à service_role.
*/

alter table public.seller_settings add column phone text not null default '';

create table public.admin_settings (
  id boolean primary key default true check (id),
  pin_hash text not null,
  pin_salt text not null,
  updated_at timestamptz not null default now()
);
grant all on public.admin_settings to service_role;
alter table public.admin_settings enable row level security;

create table public.merchant_locks (
  user_id uuid primary key,
  pin_hash text not null,
  pin_salt text not null,
  updated_at timestamptz not null default now()
);
grant all on public.merchant_locks to service_role;
alter table public.merchant_locks enable row level security;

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
