# Ghaith Decor

Site vitrine, catalogue et panier WhatsApp. L’administration se trouve à `/admin/` sur le même domaine que la boutique.

## Activer l’administration sur Cloudflare Pages

1. Dans Cloudflare, créez une base **D1** nommée `ghaith-decor`.
2. Le premier accès avec le bon mot de passe initialise une base vide et ajoute les sept produits d’origine. Pour initialiser la base avant la connexion, vous pouvez exécuter `db/schema.sql`. Le fichier peut être rejoué sans écraser les modifications. Avec Wrangler connecté, la commande est `npx wrangler d1 execute ghaith-decor --remote --file db/schema.sql`.
3. Dans le projet **Pages** relié à ce dépôt, sous **Settings → Bindings**, ajoutez une liaison **D1 database** appelée `DB` qui pointe vers cette base. Utilisez une base distincte pour les aperçus si vous configurez le même accès en Preview.
4. Sous **Settings → Variables and Secrets**, ajoutez un secret **Production** nommé `ADMIN_PASSWORD` et donnez-lui une phrase de passe privée, longue et unique. Gardez cette valeur hors de Git. Un changement de mot de passe invalide les sessions précédentes.
5. Relancez un déploiement Git de `main`. La racine du projet reste celle du dépôt, le répertoire publié reste `dist` et aucune commande de build n’est nécessaire. Cloudflare compile les fonctions depuis `functions/` à la racine.
6. Ouvrez `/admin/` sur votre site et entrez ce mot de passe.

## Gestion du site

- **Statistiques** présente les pages vues sur les 30 derniers jours, les demandes par statut, les produits visibles et les produits les plus demandés. Une ouverture de la boutique compte comme une page vue, pas comme un visiteur unique. La collecte commence à l’activation de D1.
- **Demandes** permet de rechercher par client, téléphone ou ville, de filtrer par statut et d’afficher les articles avec leurs photos. Le panier et les coordonnées sont enregistrés à la confirmation. Le client ouvre ensuite WhatsApp pour envoyer son message. Le site ne reçoit pas de confirmation de livraison de WhatsApp et n’importe pas les anciennes conversations.
- **Produits** permet de créer, modifier ou masquer des fiches. Choisissez jusqu’à six photos par produit depuis votre appareil. Les formats pris en charge par le navigateur, ainsi que HEIC/HEIF et TIFF, sont convertis en WebP et enregistrés dans D1. La première photo de la galerie sert de couverture. Chaque photo peut avoir sa propre description en français et en arabe. La fiche affiche la description de la photo sélectionnée, ou la description générale si elle est vide. Indiquez le prix de vente et, facultativement, un prix du marché supérieur pour afficher un prix barré. Les fiches masquées restent disponibles pour l’administration. Les champs arabes facultatifs permettent de traduire les produits ajoutés ou modifiés. Les sept produits d’origine sont déjà traduits dans la boutique.
- **Paramètres** change le nom, la localisation, le numéro international, Instagram et les trois lignes de services. Le mot de passe se gère dans Cloudflare.

Le catalogue d’origine et le lien WhatsApp restent disponibles si l’API n’est pas configurée ou si la configuration publique ne peut pas être chargée. Les confirmations effectuées dans ce mode ne sont pas enregistrées dans le tableau de bord.
