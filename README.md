# Cosmetics Frontend

Angular 21 storefront for the Velora cosmetics shop.

## Requirements

- Node.js 22.12 or later
- The cosmetics backend running at `http://localhost:5000`

## Install and run

```powershell
npm ci
npm start
```

The storefront runs at `http://localhost:4200`. Its API base URL is centralized in `src/app/core/config/api.config.ts`. Start the independent backend and configure its MySQL database before using database-backed features.

## Verification

```powershell
npm run build
npm test
```

The product catalogue, homepage content, cart, account, addresses, and orders are loaded from the backend API. Frontend credentials and local environment files must not be committed.
