// Backend-issued dashboard session (see lucira-backend lib/adminAuth.js).
// The token is required by backend admin routes such as /api/dgrp/admin/*.

const TOKEN_KEY = 'lucira_admin_token';
const EXPIRES_KEY = 'lucira_admin_token_expires';

export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';

/** Sign in against the backend. Returns { token, role, username, expires_at } or null. */
export async function backendLogin(username, password) {
  try {
    const res = await fetch(`${BACKEND_URL}/api/admin-auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.token ? data : null;
  } catch {
    return null;
  }
}

export function saveAdminToken(token, expiresAt) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(EXPIRES_KEY, expiresAt || '');
}

/** The stored token, or '' when missing or expired. */
export function getAdminToken() {
  if (typeof window === 'undefined') return '';
  const token = localStorage.getItem(TOKEN_KEY) || '';
  const expires = Date.parse(localStorage.getItem(EXPIRES_KEY) || '');
  if (!token || (Number.isFinite(expires) && expires < Date.now())) return '';
  return token;
}

/** Headers for backend admin calls. */
export function adminAuthHeaders(extra = {}) {
  const token = getAdminToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

export function clearAdminToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_KEY);
}
