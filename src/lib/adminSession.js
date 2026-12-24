// Backend-issued dashboard session (see lucira-backend lib/adminAuth.js).
// The token is required by backend admin routes such as /api/dgrp/admin/*.

const TOKEN_KEY = 'lucira_admin_token';
const EXPIRES_KEY = 'lucira_admin_token_expires';
// Set when an admin signed in while the backend had no admin login set up (no token exists then).
const NO_TOKEN_KEY = 'lucira_admin_no_token';

export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';

/**
 * Sign in against the backend. Returns { session, status, error }: session is
 * { token, role, username, expires_at } or null; status is 0 when it could not be reached.
 */
export async function backendSignIn(username, password) {
  try {
    const res = await fetch(`${BACKEND_URL}/api/admin-auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => null);
    return { session: res.ok && data?.token ? data : null, status: res.status, error: data?.error || '' };
  } catch {
    return { session: null, status: 0, error: '' };
  }
}

/** Sign in against the backend. Returns the session, or null when it failed. */
export async function backendLogin(username, password) {
  return (await backendSignIn(username, password)).session;
}

export function saveAdminToken(token, expiresAt) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(EXPIRES_KEY, expiresAt || '');
  localStorage.removeItem(NO_TOKEN_KEY);
}

/** Remember an admin sign-in made while the backend's admin login is not set up. */
export function allowAdminWithoutToken() {
  localStorage.setItem(NO_TOKEN_KEY, 'true');
}

/** True when an admin is signed in here but holds no valid backend token (old or expired sign-in). */
export function adminMustSignInAgain() {
  const role = localStorage.getItem('lucira_admin_role') || 'admin';
  return role === 'admin' && !getAdminToken() && localStorage.getItem(NO_TOKEN_KEY) !== 'true';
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
  localStorage.removeItem(NO_TOKEN_KEY);
}
