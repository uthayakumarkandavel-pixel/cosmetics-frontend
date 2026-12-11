# Cosmetics frontend

Angular 21 cosmetics storefront. The storefront uses **Velora** as its temporary wordmark pending client approval of the brand identity.

## Run locally

Use Node.js 22.12+ in the 22.x line or Node.js 24.x. Start the separate Express API and MySQL first. For a fresh demo, follow the backend README to configure a dedicated development schema and run `npm run seed:db`. That command installs the schema, six demo products and 20 image BLOBs. The backend's `npm run import:demo-images` can safely be rerun in the same demo schema.

```powershell
npm ci
npm start
```

Open `http://localhost:4200`. Development uses the matching loopback hostname on port 5000. Open both services as `localhost` or both as `127.0.0.1`. Allow the exact frontend origins in the backend's `CORS_ORIGIN`. To point development or production at another backend, set the public runtime value in `public/api-config.js` before building, or edit the copied `api-config.js` at the deployment root:

```js
window.__COSMETICS_API_URL__ = 'https://api.example.com/api';
```

The production build defaults to same-origin `/api`. For that deployment, proxy both `/api` and `/uploads` to Express and serve `index.html` for storefront routes. With a separate API on the same site, set the API URL explicitly. Angular resolves root-relative image paths against the API origin. The runtime config is public and must contain no credentials.

## Checks

```powershell
npm run format
npm run format:check
npm test
npm run build
```

The production output is in `dist/shop/browser`. The repository has no lint script.

## Shopping and account behavior

Catalogue data, banners, external catalogue links, delivery settings, and cart totals come from the API. Customers choose a variant when a product has multiple options. The backend validates stock and prices before creating an order. Checkout prepares an order request and opens WhatsApp for manual follow-up.

Guests can browse the catalogue and product details. Choosing variants, adding products, and checking out require an account in the storefront. Registration signs the customer in and returns them to the product or checkout. Existing guest bags are transferred when the customer signs in.

The frontend keeps the short-lived access token in memory and restores customer sessions through the API's persistent, HTTP-only refresh cookie. Deploy the frontend and API on the same site over HTTPS, preferably with a same-origin `/api` proxy. Run the backend database migration before deploying the authentication changes. The opaque guest-cart key is separate from authentication and is stored in per-tab `sessionStorage`.

## Troubleshooting

- Empty catalogue on a fresh database: run the backend demo seed and set `DEMO_CATALOG_ENABLED=true` in development. Production requires approved inventory.
- Missing demo artwork: rerun `npm run import:demo-images` in the backend. For hosted builds, verify that the API can serve `/uploads` through the configured origin.
- Login resets on reload: use matching loopback hostnames locally, or HTTPS and a same-site API in production. Check credentialed CORS when using separate origins.
- Checkout is unavailable: the backend needs an approved recipient in `WHATSAPP_STORE_NUMBER` or the existing store setting. See the backend `API_DOCUMENTATION.md` for API contracts.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for verification and the assets required for launch.
