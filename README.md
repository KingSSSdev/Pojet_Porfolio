# Portfolio — Sibli Salomon SIBLI

Portfolio personnel d'un étudiant ingénieur (INPHB, Côte d'Ivoire). Le site public est en anglais et son contenu (textes, projets, CV, images) se gère depuis un tableau de bord d'administration, sans toucher au code.

**Site en ligne :** https://pojet-porfolio.vercel.app/

## Fonctionnalités

- Site vitrine : accueil, liste des projets, page de détail d'un projet
- Contenu dynamique chargé depuis l'API (`/api/*`)
- Tableau de bord `/admin/` protégé par connexion : édition des textes et liens, gestion des projets, remplacement du CV
- Upload d'images et du CV directement vers Vercel Blob
- Authentification par cookie JWT `httpOnly`, avec limitation des tentatives de connexion (anti brute force)
- En-têtes de sécurité sur `/admin` (CSP stricte, `X-Frame-Options: DENY`, `noindex`)

## Stack

| Couche | Technologie |
| --- | --- |
| Front | HTML / CSS / JavaScript vanilla (`public/`) |
| API | Express 5 (`src/app.js`), exposée sur Vercel via `api/index.js` |
| Base de données | PostgreSQL sur Neon (`@neondatabase/serverless`) |
| Auth | `jsonwebtoken` + `bcryptjs` |
| Fichiers | Vercel Blob (`@vercel/blob`) |
| Hébergement | Vercel (déploiement automatique à chaque push sur `main`) |

## Structure du projet

```
api/            Point d'entrée serverless Vercel
src/            App Express : routes (auth, content, cv, resources, upload) et lib (auth, crud, db, validate)
db/             schema.sql, migrate.js, seed.js
scripts/        create-admin.js (création du compte admin)
public/         Site statique + dashboard (public/admin)
admin-src/      Source du client Blob, compilé vers public/admin/vendor
dev.js          Serveur de développement local
vercel.json     Rewrites et en-têtes de sécurité
```

## Installation locale

Prérequis : Node.js 22.x, une base Neon et un store Vercel Blob.

```bash
npm install
cp .env.example .env     # puis renseigner les variables (voir ci-dessous)
npm run db:migrate       # crée les tables
npm run db:seed          # (optionnel) données initiales
npm run create-admin     # crée le compte administrateur
npm run dev              # lance le site en local
```

### Variables d'environnement

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Chaîne de connexion Neon |
| `JWT_SECRET` | Chaîne aléatoire longue pour signer les jetons de connexion |
| `BLOB_READ_WRITE_TOKEN` | Jeton du store Vercel Blob |

Le fichier `.env` est ignoré par git : ne le commitez jamais.

## Scripts npm

| Commande | Action |
| --- | --- |
| `npm run dev` | Serveur local (`dev.js`) avec `.env` |
| `npm run db:migrate` | Applique `db/schema.sql` (idempotent) |
| `npm run db:seed` | Insère les données initiales |
| `npm run create-admin` | Crée un utilisateur admin |
| `npm run build:admin` | Recompile le client Blob avec esbuild |

## Déploiement

1. Pousser le dépôt sur GitHub et l'importer dans Vercel.
2. Renseigner `DATABASE_URL`, `JWT_SECRET` et `BLOB_READ_WRITE_TOKEN` dans les variables d'environnement du projet.
3. Lancer `npm run db:migrate` et `npm run create-admin` une fois, contre la base de production.
4. Chaque push sur `main` redéploie le site.

`dev.js` porte volontairement ce nom (et non `server.js`) pour que Vercel ne le détecte pas comme point d'entrée.
