# 🏸 Carnet de Progression

Journal de progression pour le badminton et les échecs : après chaque match ou entraînement, on note ses impressions, 3 points forts, 3 points faibles et 3 axes de progression, puis on suit son évolution dans le temps.

**En ligne :** https://progression-carnet.vercel.app

## Fonctionnalités

- Connexion par email (Supabase Auth)
- Création du profil joueur après inscription ou première connexion
- Entrées match / entraînement, modifiables et supprimables
- Échecs : saisir les coups sur un échiquier, importer un PGN et enregistrer ses parties pour les rejouer coup par coup (ligne principale uniquement)
- Import des matchs BadNet (mêmes données qu'eBad) : fournir le lien public ou le message partagé du tournoi et son nom ou sa licence, puis sélectionner les matchs à ajouter ; les forfaits et scores ou dates non reconnus sont ignorés et signalés
  - Les variations de points affichées par BadNet sont importées quand elles sont disponibles ; leur validation officielle reste à vérifier.
  - Pour activer l'import sur une base existante, exécuter la mise à jour de `progression_entries` et l'index BadNet dans [supabase/setup.sql](./supabase/setup.sql).
- Pour les matchs : note sur 10, résultat (victoire / défaite, + nulle aux échecs) et classement de l'adversaire (NC, P12 → N1 au badminton)
- Graphique de progression et page d'analyse (points récurrents, taux de victoire)
- Profil joueur avec classement actuel et prochain palier
- Paliers badminton par discipline : dans le profil, choisir la catégorie MyFFBaD puis utiliser « Mettre à jour les seuils » et enregistrer ; la cote reste à saisir et la courbe est une estimation, pas un classement officiel
  - Les anciens matchs avec variations de points sont reconstitués à rebours depuis la cote de référence : leurs variations jusqu'au jour de référence sont supposées déjà comprises dans cette cote.
  - Si MyFFBaD est indisponible, la mise à jour utilise les valeurs approximatives publiées par Badmania, qui peuvent différer des seuils officiels ou ne pas être à jour.
- Mode sombre
- Suggestions : les joueurs connectés peuvent envoyer une idée depuis le tableau de bord ; les administrateurs autorisés voient les 100 plus récentes dans une boîte privée, sans notification e-mail.
- [Politique de confidentialité](./app/confidentialite/page.tsx), notamment pour les noms d'adversaires
- Hors ligne : consulter son carnet, ajouter un match, un tournoi, un entraînement ou une préparation ; les entrées restent sur l'appareil et partent au retour du réseau. Modifier ou supprimer une entrée déjà envoyée demande une connexion.
- Suppression du compte et de toutes ses données depuis le profil
- Installable sur téléphone (Android : menu Chrome > « Installer l'application » ; iPhone : Safari > Partager > « Sur l'écran d'accueil »)

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Recharts · Supabase (Postgres + Auth + RLS) · Vercel

## Lancer en local

1. `npm install`
2. Créer `.env.local` :
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```
3. Dans Supabase > SQL Editor, exécuter [supabase/setup.sql](./supabase/setup.sql). Le script peut être relancé sans risque après chaque mise à jour.
4. `npm run dev`, puis ouvrir http://localhost:3000

## Déploiement

Chaque push sur `main` est déployé automatiquement sur Vercel. Les deux variables d'environnement ci-dessus doivent être définies dans le projet Vercel.

### Activer la boîte à suggestions

Exécuter [supabase/setup.sql](./supabase/setup.sql) dans Supabase SQL Editor, puis autoriser les deux comptes déjà inscrits en remplaçant les adresses ci-dessous :

```sql
INSERT INTO public.site_suggestion_admins (user_id)
SELECT id FROM auth.users
WHERE lower(email) IN (lower('premier-compte@example.com'), lower('deuxieme-compte@example.com'))
ON CONFLICT DO NOTHING;
```

Sans cette autorisation, personne ne peut lire la boîte. Pour retirer un accès, supprimer la ligne correspondante de `site_suggestion_admins` depuis SQL Editor.

### Appli Android

Le dossier [android/](./android) contient l'appli destinée à Google Play. Elle est compilée par GitHub Actions. Voir [android/PUBLICATION.md](./android/PUBLICATION.md).

### Mode hors ligne

[public/sw.js](./public/sw.js) garde une copie des pages, et [lib/offlineEntries.ts](./lib/offlineEntries.ts) garde les entrées en attente. Le mode hors ligne n'est actif qu'en production : pour l'essayer, lancer `npm run build && npm start`. Une nouvelle page utilisable sans réseau doit être ajoutée à `APP_PAGES` dans `sw.js`.

## Structure

```
app/
  api/entries/          CRUD des entrées + stats
  api/player-profile/   profil joueur
  auth/                 connexion / inscription
  dashboard/            tableau de bord + analyse
  profile/              profil joueur
  info/                 crédits
  confidentialite/      politique de confidentialité
  suppression-compte/   suppression du compte
android/                appli Android
components/             formulaires, liste, graphique, profil
lib/                    types, classements, thème
supabase/setup.sql      schéma, RLS, vues
```

## Sécurité

Toutes les routes API transmettent le token de l'utilisateur à Supabase. La Row Level Security garantit que chacun ne lit et ne modifie que ses propres données. Aucune clé `service_role` n'est utilisée.
