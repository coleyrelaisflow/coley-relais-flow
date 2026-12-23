/*
# Création des tables de base de Coley Relais Flow

1. Contexte
   - La base Supabase du projet est vide : ce projet a été dupliqué ou recréé, mais les
     migrations locales (dossier drizzle/migrations) n'avaient jamais été appliquées.
   - Cette migration recrée le schéma initial complet attendu par l'application.
2. Nouvelles tables
   - `seller_settings` : réglages du vendeur (nom de la boutique, indicatif, téléphone),
     clé primaire = user_id (un réglage par compte), rempli par défaut avec auth.uid().
   - `relays` : livreurs et points relais du vendeur (nom, type, téléphone, zone).
   - `products` : produits du stock (nom, prix, stock, seuil d'alerte stock bas).
   - `orders` : commandes/ventes (client, WhatsApp, zone, article, quantité, montant,
     frais de livraison, relais, statut, mode de paiement, montant encaissé, date de
     livraison, note). Le statut est limité aux valeurs connues de l'app.
   - `settlements` : argent remis par un livreur ou point relais pour un jour donné
     (unique par couple relais + jour).
3. Sécurité
   - RLS activé sur les 5 tables.
   - Politiques "Owner manages ..." : un utilisateur connecté ne voit et ne modifie
     que ses propres lignes (user_id = auth.uid()).
   - GRANT SELECT/INSERT/UPDATE/DELETE à authenticated, ALL à service_role.
4. Déclencheur
   - `orders_sync_stock` : à l'insertion ou modification d'une commande liée à un
     produit, décrémente le stock du produit ; annule la décrémentation si la
     commande passe à « annulée » ; met à jour updated_at.
5. Notes
   - Toutes les colonnes user_id ont DEFAULT auth.uid() pour que les inserts du
     client (qui n'envoie pas user_id) passent la politique RLS.
*/

CREATE TABLE public.seller_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  shop_name text NOT NULL DEFAULT '',
  dial_code text NOT NULL DEFAULT '237',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.relays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'livreur' CHECK (kind IN ('livreur','point_relais')),
  phone text NOT NULL DEFAULT '',
  zone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX relays_user_id_idx ON public.relays (user_id, created_at DESC);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
  stock integer NOT NULL DEFAULT 0,
  low_stock_threshold integer NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_user_id_idx ON public.products (user_id, name);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  customer_name text NOT NULL,
  customer_whatsapp text NOT NULL DEFAULT '',
  zone text NOT NULL DEFAULT '',
  item text NOT NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  total_amount integer NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  delivery_fee integer NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  relay_id uuid REFERENCES public.relays(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'en_attente' CHECK (status IN ('en_attente','confirmee','en_transit','livree','reportee','annulee')),
  payment_method text CHECK (payment_method IN ('om','momo','especes')),
  amount_collected integer CHECK (amount_collected >= 0),
  delivered_at timestamptz,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_created_idx ON public.orders (user_id, created_at DESC);
CREATE INDEX orders_user_status_idx ON public.orders (user_id, status);
CREATE INDEX orders_user_delivered_idx ON public.orders (user_id, delivered_at);
CREATE INDEX orders_relay_id_idx ON public.orders (relay_id);
CREATE INDEX orders_product_id_idx ON public.orders (product_id);

CREATE TABLE public.settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  relay_id uuid NOT NULL REFERENCES public.relays(id) ON DELETE CASCADE,
  day date NOT NULL,
  amount_received integer NOT NULL DEFAULT 0 CHECK (amount_received >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (relay_id, day)
);
CREATE INDEX settlements_user_day_idx ON public.settlements (user_id, day);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.seller_settings, public.relays, public.products, public.orders, public.settlements TO authenticated;
GRANT ALL ON public.seller_settings, public.relays, public.products, public.orders, public.settlements TO service_role;

ALTER TABLE public.seller_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages settings" ON public.seller_settings FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner manages relays" ON public.relays FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner manages products" ON public.products FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner manages orders" ON public.orders FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner manages settlements" ON public.settlements FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.orders_sync_stock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    IF OLD.product_id IS NOT NULL AND OLD.status <> 'annulee' THEN
      UPDATE public.products SET stock = stock + OLD.quantity WHERE id = OLD.product_id;
    END IF;
  END IF;
  IF NEW.product_id IS NOT NULL AND NEW.status <> 'annulee' THEN
    UPDATE public.products SET stock = stock - NEW.quantity WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER orders_sync_stock_trg
BEFORE INSERT OR UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.orders_sync_stock();
