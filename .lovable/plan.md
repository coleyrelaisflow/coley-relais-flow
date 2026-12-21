# Nouvel accueil CRF, Colis Relais et inscription avec code PIN

## Ce que vous obtiendrez

### 1. Couleurs et en-tête
- Toute l'application passe au bleu marine #0F294A et au jaune-orange #F59E0B. Votre logo actuel est conservé.
- En-tête bleu marine : logo, « COLEY RELAIS FLOW », badge « Essai 7j » (le nombre de jours restants, ou « Actif » une fois abonné) et une icône de compte qui ouvre les Réglages.

### 2. Accueil, comme sur votre maquette
- « Bonjour [prénom] » puis « Que voulez-vous faire ? ».
- Trois gros boutons :
  - Vente en Magasin (Encaisser), orange
  - Livraison Client (Suivre), bleu marine
  - Colis Relais (Dépôt / Retrait), blanc avec bordure
- Carte « Recettes d'aujourd'hui » : le total encaissé, puis le détail Espèces, Orange Money et MTN MoMo.
- En dessous restent : argent à encaisser, alertes de stock faible et commandes du jour.

### 3. Les 5 onglets du bas
```text
Accueil | Relais & Magasin | (+) | Livraisons | Stock
```
- Relais & Magasin : ventes en magasin du jour et colis relais.
- (+) : choix rapide entre vente en magasin, livraison et colis relais.
- Livraisons : la liste actuelle des commandes avec les filtres par statut, et un accès aux comptes du jour par livreur et point relais (l'onglet « Comptes » actuel y est déplacé).
- Stock : inchangé.

### 4. Vente en magasin en 2 secondes
- En haut du formulaire, choix « Vente en magasin (Sur place) » ou « Livraison (Coursier / Point relais) ».
- En magasin : seulement le produit, la quantité et le mode de paiement (Espèces, MTN MoMo, Orange Money). La vente est marquée « Livrée / Encaissée » tout de suite et le stock baisse.
- Aujourd'hui ce choix n'existe pas encore dans le formulaire : il fait partie de ce plan.

### 5. Colis Relais (les deux usages)
- Colis d'autres vendeurs déposés chez vous :
  - Dépôt : nom du vendeur, nom et WhatsApp du client, montant à encaisser, votre commission. Un code de retrait à 4 chiffres est créé.
  - Message WhatsApp en 1 clic pour prévenir le client que son colis est arrivé, avec le code.
  - Retrait : vous saisissez le code, choisissez le mode de paiement, le colis passe à « Retiré ». Possibilité de le marquer « Retourné au vendeur ».
  - Votre commission entre dans les recettes du jour ; le reste apparaît comme « à reverser au vendeur ».
- Vos propres commandes envoyées en point relais : la même page liste celles qui attendent leur retrait, avec le bouton pour les marquer retirées.

### 6. Inscription et connexion
- Le compte se crée toujours avec un e-mail et un mot de passe, ou avec Google. L'inscription par numéro de téléphone seul n'est pas possible avec le système de comptes de l'application.
- Juste après, un écran de bienvenue demande : nom de la boutique, activité (liste : Vêtements, Cosmétiques, Alimentation, Téléphones et accessoires, Point relais, Autre), numéro WhatsApp et un code PIN à 4 chiffres.
- Ce code PIN est ensuite demandé à chaque ouverture de l'application (ou l'empreinte, au choix, comme aujourd'hui) et reste modifiable dans les Réglages.

### 7. Espace Administrateur (resté inachevé)
- Compteurs en haut : total des commerçants, actifs, en essai, chiffre d'affaires encaissé.
- Téléphone de chaque commerçant avec lien WhatsApp, paiements à valider, activation automatique, réinitialisation du code PIN d'un commerçant.
- L'activité de chaque boutique s'ajoute à la liste.

## Choix que j'ai faits
- Votre message était coupé après « PIN 4 chiffres, » : je m'arrête à ces quatre champs pour l'inscription.
- La liste des activités ci-dessus est une proposition, à corriger si besoin.
- Le code de retrait d'un colis a 4 chiffres.

## Détails techniques
- `src/styles.css` : tokens `--primary` (bleu marine) et `--highlight` (jaune-orange) en oklch ; `theme-color` et manifest alignés.
- Migration : colonne `activity` sur `seller_settings` ; nouvelle table `relay_parcels` (user_id, sender_name, customer_name, customer_whatsapp, amount_due, commission, pickup_code, status déposé/retiré/retourné, payment_method, deposited_at, picked_up_at) avec RLS par propriétaire et `has_access()`, index `(user_id, deposited_at desc)`.
- `src/lib/domain.ts` : répartition des recettes par mode de paiement, règles des colis relais (commission, net à reverser), message WhatsApp d'arrivée de colis ; tests dans `src/test/domain.test.ts`.
- `src/lib/data.ts` : hooks pour les colis relais.
- Routes : `index.tsx` (nouvel accueil), nouvelle `relais.tsx` (Relais & Magasin), `commandes.index.tsx` renommé « Livraisons » à l'écran (adresse inchangée), `commandes.nouvelle.tsx` (choix magasin/livraison via `type`), nouvelle `colis.nouveau.tsx`, `comptes.tsx` conservée et liée depuis Livraisons.
- `AppShell.tsx` : en-tête, badge d'essai, onglets, écran de bienvenue avec activité et PIN (réutilise `saveMyLock`).
- `administration.tsx` : réécriture avec les fonctions serveur déjà présentes.
- Vérification dans l'aperçu mobile, puis mise à jour des mémoires du projet.

## Idées en option
- Reçu de dépôt de colis à partager au vendeur par WhatsApp.
- Historique des reversements aux vendeurs de colis.
