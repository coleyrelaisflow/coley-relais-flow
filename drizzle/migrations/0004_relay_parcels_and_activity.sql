ALTER TABLE public.seller_settings ADD COLUMN activity text NOT NULL DEFAULT '';

CREATE TABLE public.relay_parcels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  sender_name text NOT NULL,
  sender_phone text NOT NULL DEFAULT '',
  customer_name text NOT NULL,
  customer_whatsapp text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  amount_due integer NOT NULL DEFAULT 0,
  commission integer NOT NULL DEFAULT 0,
  pickup_code text NOT NULL,
  status text NOT NULL DEFAULT 'depose',
  payment_method text,
  deposited_at timestamptz NOT NULL DEFAULT now(),
  picked_up_at timestamptz,
  CONSTRAINT relay_parcels_status_check CHECK (status IN ('depose', 'retire', 'retourne')),
  CONSTRAINT relay_parcels_amounts_check CHECK (amount_due >= 0 AND commission >= 0)
);

CREATE INDEX relay_parcels_user_deposited_idx ON public.relay_parcels (user_id, deposited_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.relay_parcels TO authenticated;
GRANT ALL ON public.relay_parcels TO service_role;

ALTER TABLE public.relay_parcels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manages relay parcels" ON public.relay_parcels
  FOR ALL TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND (SELECT public.has_access()))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND (SELECT public.has_access()));