import { useEffect, useState, useCallback } from 'react';

const STORAGE_KEY = 'hsd_auth';

export function getStoredAuth() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

export function saveAuth(token, user) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
  window.dispatchEvent(new Event('hsd-auth-changed'));
}

export function clearAuth() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event('hsd-auth-changed'));
}

// React hook: returns { token, user, loading, logout }
// Re-reads localStorage whenever auth changes (login/logout in this tab).
export function useAuth() {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuth(getStoredAuth());
    setLoading(false);

    const handler = () => setAuth(getStoredAuth());
    window.addEventListener('hsd-auth-changed', handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener('hsd-auth-changed', handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  const logout = useCallback(() => {
    clearAuth();
  }, []);

  return {
    token: auth ? auth.token : null,
    user: auth ? auth.user : null,
    loading,
    logout,
  };
}

// Helper for making authenticated fetch calls.
export async function apiFetch(url, options = {}) {
  const auth = getStoredAuth();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (auth && auth.token) {
    headers.Authorization = `Bearer ${auth.token}`;
  }
  const res = await fetch(url, { ...options, headers });
  let data = null;
  try {
    data = await res.json();
  } catch (err) {
    data = null;
  }
  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}
