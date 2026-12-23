/*
# Colis des points relais et activité du vendeur

1. Tables modifiées
   - `seller_settings` : ajoute activity (libre, ex. « boutique polyvalente »).
2. Nouvelles tables
   - `relay_parcels` : colis déposés chez un point relais ou livreur — référence,
     client et son WhatsApp, zone, montant à encaisser, statut (en_transit,
     livre, retourne), relais concerné, date de livraison.
   - Les user_id ont DEFAULT auth.uid() et les politiques sont limitées au
     propriétaire, comme pour les autres tables.
3. Sécurité
   - RLS activé, GRANT CRUD à authenticated et ALL à service_role, politique
     "Owner manages relay parcels".
*/

ALTER TABLE public.seller_settings ADD COLUMN activity text NOT NULL DEFAULT '';

CREATE TABLE public.relay_parcels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  reference text NOT NULL DEFAULT '',
  customer_name text NOT NULL DEFAULT '',
  customer_whatsapp text NOT NULL DEFAULT '',
  zone text NOT NULL DEFAULT '',
  amount_to_collect integer NOT NULL DEFAULT 0 CHECK (amount_to_collect >= 0),
  status text NOT NULL DEFAULT 'en_transit' CHECK (status IN ('en_transit','livre','retourne')),
  relay_id uuid REFERENCES public.relays(id) ON DELETE SET NULL,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX relay_parcels_user_status_idx ON public.relay_parcels (user_id, status);
CREATE INDEX relay_parcels_relay_id_idx ON public.relay_parcels (relay_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.relay_parcels TO authenticated;
GRANT ALL ON public.relay_parcels TO service_role;

ALTER TABLE public.relay_parcels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages relay parcels" ON public.relay_parcels FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
