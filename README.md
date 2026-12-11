# Cosmetics frontend

Angular 21 cosmetics storefront. The storefront uses **Velora** as its temporary wordmark pending client approval of the brand identity.

## Run locally

Use a Node.js version supported by Angular 21 (this workspace was verified with Node.js 20.19). Start the separate Node.js/Express API with its MySQL database, then run:

```powershell
npm ci
npm start
```

Open `http://localhost:4200`. Development defaults to `http://localhost:5000/api`. To point development or production at a different backend, set the public runtime value in `public/api-config.js` before building, or edit the copied `api-config.js` at the deployment root:

```js
window.__COSMETICS_API_URL__ = 'https://api.example.com/api';
```

The production build defaults to same-origin `/api`. Configure the production host to proxy that path to the backend or set the public API URL explicitly. Serve `index.html` for storefront routes and configure the backend to allow the storefront origin for cross-origin requests. Use publicly reachable image URLs in the API catalogue. The runtime config is public and must contain no credentials.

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

Guests can browse, manage a bag, and use checkout. The account page shows login and registration before authentication. Saved addresses and order history require server-side authorization. The frontend stores the bearer token and customer summary in per-tab `sessionStorage` and removes them at sign-out or when the current session receives an unauthorized response. Passwords are sent with authentication requests and are never written to browser storage. A separate opaque guest-cart key preserves the bag for returning guests. Use HTTPS in production.

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for verification and the assets required for launch.
