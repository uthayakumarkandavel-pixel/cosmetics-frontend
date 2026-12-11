import { API_DEFAULT_URL } from './api-default';

declare global {
  interface Window {
    __COSMETICS_API_URL__?: string;
  }
}

export const API_BASE_URL = (window.__COSMETICS_API_URL__?.trim() || API_DEFAULT_URL).replace(
  /\/+$/,
  '',
);
