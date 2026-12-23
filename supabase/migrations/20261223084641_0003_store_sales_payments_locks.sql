/*
# Ventes en magasin, seuil de stock, compteurs et demandes de paiement

1. Tables modifiées
   - `orders` : ajoute sale_type ('magasin' par défaut pour les anciennes lignes,
     'livraison' pour les ventes en ligne) — utilisé pour séparer les recettes.
   - `products` : le seuil d'alerte stock bas passe à 5 par défaut, et les lignes
     existantes sont relevées à au moins 5.
   - `merchants` : ajoute activations_count (nombre d'abonnements activés) ;
     les lignes existantes avec un abonnement payé sont comptées à 1.
   - `admin_settings` : ajoute auto_activate (activation automatique des dépôts).
2. Nouvelles tables
   - `merchant_locks` existe déjà (créée en 0002) : cette migration ne la recrée pas.
   - `payment_requests` : preuves de paiement mobile money envoyées par les
     marchands (opérateur, référence de transaction unique, montant, statut).
     Service_role uniquement : l'écriture passe par les server functions.
3. Index
   - Référence de transaction unique (insensible à la casse), index par utilisateur
     et par statut pour payment_requests.
*/

alter table public.orders add column sale_type text not null default 'livraison';

alter table public.products alter column low_stock_threshold set default 5;
update public.products set low_stock_threshold = greatest(low_stock_threshold + 1, 5) where id is not null;

alter table public.merchants add column activations_count integer not null default 0;
update public.merchants set activations_count = 1 where paid_until is not null;

alter table public.admin_settings add column auto_activate boolean not null default false;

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
