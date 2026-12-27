# Publier l'appli sur Google Play

L'appli Android ouvre https://progression-carnet.vercel.app en plein écran, avec Chrome comme moteur.
Une mise à jour du site met donc l'appli à jour sans nouvel envoi à Google. Il faut renvoyer une version
seulement si le contenu du dossier `android/` change.

## 1. Mettre le site à jour

1. Exécuter [supabase/setup.sql](../supabase/setup.sql) dans Supabase > SQL Editor. Cette étape active la suppression de compte.
2. Fusionner le code dans `main` et attendre le déploiement Vercel.

## 2. Essayer l'appli

1. Dans GitHub > Actions > « Application Android », ouvrir la dernière exécution et télécharger `carnet-test`.
2. Installer `app-debug.apk` sur un téléphone Android.

Une barre d'adresse reste visible en haut : c'est normal, elle disparaît après l'étape 5.

## 3. Créer la clé de signature

Sur un ordinateur avec Java :

```
keytool -genkeypair -keystore carnet.jks -alias carnet -keyalg RSA -keysize 4096 -validity 10000
```

Garder `carnet.jks` et son mot de passe dans un endroit sûr, jamais dans le dépôt : il est public.

Dans GitHub > Settings > Secrets and variables > Actions, créer deux secrets :

| Nom | Valeur |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | résultat de `base64 -w0 carnet.jks` (sur Mac : `base64 -i carnet.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | mot de passe de la clé |

Relancer « Application Android » avec « Run workflow ». Le fichier `carnet-google-play` contient l'`app-release.aab` à envoyer à Google.

## 4. Créer l'appli dans la Play Console

1. Ouvrir un compte sur https://play.google.com/console (25 $ une seule fois, pièce d'identité demandée, 18 ans minimum).
2. Créer l'appli « Carnet de Progression », en français, gratuite.
3. Dans les tests internes, envoyer `app-release.aab`.

L'identifiant `app.vercel.progression_carnet` devient définitif à ce moment-là. Pour en choisir un autre, le changer avant
dans `android/app/build.gradle` et dans `public/.well-known/assetlinks.json`.

## 5. Relier l'appli au site

Google signe l'appli avec sa propre clé. Le site doit connaître deux empreintes SHA-256 :

- celle de Google : Play Console, page « Signature d'application » ;
- celle de la clé d'envoi : résumé de l'exécution dans GitHub > Actions.

Les ajouter dans [assetlinks.json](../public/.well-known/assetlinks.json), puis pousser sur `main` :

```json
"sha256_cert_fingerprints": ["AA:BB:…", "CC:DD:…"]
```

Réinstaller l'appli depuis Google Play : la barre d'adresse a disparu.

## 6. Remplir la fiche

- **Icône et bannière** : `store/icone-512.png` et `store/banniere-1024x500.png`.
- **Captures d'écran** : au moins deux, prises sur un téléphone avec un compte de démonstration.
- **Politique de confidentialité** : https://progression-carnet.vercel.app/confidentialite

**Description courte**

> Notez vos matchs de badminton et d'échecs, même sans réseau, et progressez.

**Description complète**

> Après chaque match ou entraînement, notez vos impressions, vos points forts, vos points faibles et ce que vous voulez travailler. Carnet de Progression garde tout et vous montre votre évolution.
>
> • Matchs, tournois et entraînements, en badminton et aux échecs
> • Scores par set, résultat et classement de l'adversaire
> • Préparation d'un match : plan de jeu et objectifs, puis bilan
> • Graphique de progression, points récurrents et taux de victoire
> • Objectif de classement en simple, double et mixte
> • Échiquier pour saisir, importer et rejouer vos parties
> • Consultation et saisie sans réseau : vos entrées partent au retour de la connexion
>
> Application indépendante, sans lien avec la FFBaD, BadNet ou la FFE.

## 7. Répondre aux déclarations

- **Accès à l'appli** : tout demande une connexion. Fournir l'e-mail et le mot de passe d'un compte de démonstration, sinon la validation échoue.
- **Publicité** : non.
- **Public cible** : ne pas cocher les moins de 13 ans, qui imposent les règles des applis familiales.
- **Sécurité des données** :

| Question | Réponse |
| --- | --- |
| Données collectées | nom, adresse e-mail, identifiant utilisateur, âge (autres informations), contenu saisi par l'utilisateur |
| Finalité | fonctionnement de l'appli et gestion du compte |
| Données partagées | non : Supabase et Vercel sont des prestataires |
| Données chiffrées pendant le transfert | oui |
| Suppression du compte | https://progression-carnet.vercel.app/suppression-compte |

À relire avant l'envoi : ces réponses engagent le titulaire du compte et doivent rester vraies si l'appli évolue.

## 8. Passer en production

Avec un compte personnel créé après le 13 novembre 2023, Google exige un test fermé avec au moins 12 testeurs inscrits
pendant 14 jours d'affilée. Mieux vaut en prévoir une quinzaine. Ensuite, demander l'accès à la production dans la Play Console.
