// Techla Vehicles API Configuration
// Production: https://techlavehicles.techla.lk -> https://techlavehiclesback.techla.lk/api
// Local dev: http://localhost:3000 -> http://localhost:5000/api
const isProd =
  typeof window !== 'undefined' &&
  !window.location.hostname.includes('localhost') &&
  !window.location.hostname.includes('127.0.0.1');

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (isProd ? 'https://techlavehiclesback.techla.lk/api' : 'http://localhost:5000/api');

export const SITE_URL = isProd ? window.location.origin : 'http://localhost:3000';

export function getAuthToken() {
  try {
    return localStorage.getItem('techla_vehicles_token') || null;
  } catch {
    return null;
  }
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body:
      options.body && typeof options.body === 'object' && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
