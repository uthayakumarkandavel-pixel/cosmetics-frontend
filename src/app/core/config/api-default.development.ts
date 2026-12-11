// Match the storefront's loopback host so refresh cookies remain same-site.
const apiHost = window.location.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost';
export const API_DEFAULT_URL = `http://${apiHost}:5000/api`;
