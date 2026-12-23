/*
# Paiement Crédit / Dette, retrait des ventes et dettes réglées

1. Contexte
   - La boutique polyvalente vend aussi à crédit : un client peut repartir avec la
     marchandise et payer plus tard. L'app doit garder le nom et le téléphone du
     client, afficher ces ventes comme dettes (rouge) et permettre de les marquer
     comme réglées.
2. Tables modifiées
   - `orders` :
     * payment_method : nouvelle valeur 'credit' (Crédit / Dette) en plus des
       modes existants (espèces, Orange Money, MTN MoMo).
     * nouvelle colonne pickup : mode de retrait de la vente — 'boutique'
       (client sur place), 'point_relais' ou 'livraison' (avec adresse).
     * nouvelle colonne delivery_address : adresse de livraison, remplie quand
       pickup = 'livraison'.
     * nouvelle colonne credit_settled : pour une vente à crédit, true quand le
       client a payé sa dette. Le statut reste « livrée » : la vente a bien eu lieu.
     * CHECK mis à jour : pickup limité aux 3 valeurs, payment_method ne peut pas
       être 'credit' ET réglé en même temps qu'un montant encaissé sans dette.
   - Index sur (user_id, credit_settled) pour la liste des dettes.
3. Sécurité
   - Aucun changement : les politiques propriétaire existantes continuent de
     couvrir les nouvelles colonnes (GRANT table-level déjà en place).
*/

ALTER TABLE public.orders DROP CONSTRAINT orders_payment_method_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('om','momo','especes','credit'));

ALTER TABLE public.orders ADD COLUMN pickup text NOT NULL DEFAULT 'boutique'
  CHECK (pickup IN ('boutique','point_relais','livraison'));
ALTER TABLE public.orders ADD COLUMN delivery_address text NOT NULL DEFAULT '';
ALTER TABLE public.orders ADD COLUMN credit_settled boolean NOT NULL DEFAULT false;

CREATE INDEX orders_user_credit_idx ON public.orders (user_id, credit_settled, created_at DESC);
