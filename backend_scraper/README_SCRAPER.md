# Service Backend d'Importation Catalogue (`backend_scraper/`)

Ce dossier contient le microservice Python **FastAPI + Playwright + BeautifulSoup4 + yt-dlp** permettant d'extraire automatiquement les fiches produits (titres, prix, descriptions, photos HD et vidéos MP4/YouTube/Vimeo) depuis une boutique externe, puis de les importer dans votre back-office.

---

## 1. Déploiement rapide (Railway, Render ou Docker)

### Option A — Railway / Render (recommandé, en un clic)
1. Créez un nouveau service web depuis ce dépôt en définissant le **Root Directory** sur `backend_scraper`.
2. Railway / Render détecte automatiquement le `Dockerfile` (`mcr.microsoft.com/playwright/python`).
3. Ajoutez les **Variables d'environnement** suivantes dans les paramètres du service :
   - `SCRAPER_API_KEY` : choisissez un secret robuste (ex. généré aléatoirement, 32+ caractères).
   - `ALLOWED_ORIGINS` *(optionnel, recommandé en production)* : l'URL exacte de votre boutique (ex. `https://votre-domaine.com`), ou `*` pour les tests.
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` *(recommandé sur Render/Railway)* : permettent d'héberger automatiquement toutes les photos HD et vidéos extraites dans le dossier Cloudinary `coval_catalogue/` et de supprimer immédiatement les fichiers temporaires pour économiser la RAM.
4. Déployez et copiez l'URL publique générée (ex. `https://mon-scraper.up.railway.app`).

### Option B — Serveur VPS / Docker local
```bash
cd backend_scraper
docker build -t liberty-catalog-scraper .
docker run -d \
  -p 8000:8000 \
  -e SCRAPER_API_KEY="VOTRE_CLE_SECRETE_ICI" \
  -e ALLOWED_ORIGINS="*" \
  liberty-catalog-scraper
```

---

## 2. Connexion avec votre espace Administrateur

1. Connectez-vous au back-office de votre boutique (`/admin`).
2. Ouvrez l'onglet **"Importation Catalogue"** dans le menu d'administration.
3. Dans le panneau **Configuration du serveur API Python** :
   - Renseignez l'**URL du serveur API Python** (ex. `https://mon-scraper.up.railway.app`).
   - Renseignez votre **Clé API (`X-API-Key`)** identique à `SCRAPER_API_KEY`.
   - Cliquez sur **"Tester la connexion"** puis **"Enregistrer la config"**.
4. Saisissez l'URL d'une boutique externe (Shopify, WooCommerce ou sélecteurs CSS personnalisés), cliquez sur **"Lancer l'extraction"**, puis sur **"Importer dans ma boutique"** sur les produits souhaités.
