# Book My Veg — New Customer Storefront (`storefront/`)

Standalone, **SEO-first (SSR)** customer web app built separately from `client/` so you can iterate on the new design and get client approval without affecting `/admin`, `/pos`, or the current live website.

## Local Preview (Port 3001)
Make sure `server/` is running on port `5000`, then:
```bash
cd storefront
npm install
npm run dev
```
Open `http://localhost:3001` to preview.

## Switching Production Traffic When Approved
1. Add `storefront` service in `docker-compose.yml` (port `3001:3001`, `INTERNAL_SERVER_URL=http://server:5000`).
2. Point Nginx customer routes (`/`, `/products`, `/categories`, `/category/*`, `/sitemap.xml`, `/robots.txt`) to `http://127.0.0.1:3001`, while keeping `/admin`, `/pos`, `/packer`, `/driver`, and `/api` on `client` (`:3000`) / `server` (`:5000`).
