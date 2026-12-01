import { registerRequest } from './auth.js';
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function dashboardRequest(path, { token, method = 'GET', body, signal } = {}) {
  const file = body instanceof Blob;
  const response = await fetch(`${base}/api/${path}`, {
    method, signal,
    headers: { Accept: 'application/json', ...(body && { 'Content-Type': file ? body.type : 'application/json' }), ...(file && { 'X-File-Name': encodeURIComponent(body.name || 'file') }), ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: file ? body : JSON.stringify(body) }),
  });

  // Clear the session if the token is invalid or expired
  if (response.status === 401 && token) {
    localStorage.removeItem('aidconnect-session');
    sessionStorage.removeItem('aidconnect-session');

    sessionStorage.setItem('aidconnect-session-expired', 'true');

    window.location.replace('/login');

    throw new Error('Your session has expired. Please log in again.');
  }

  const result = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) throw new Error(result?.message || result?.error?.message || 'The API request failed. Please try again.');

  return result?.data;
}

export async function loadProfileFile(file, token, signal) {
  const response = await fetch(`${base}/api/${file.path}?v=${encodeURIComponent(file.version || '')}`, { signal, headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error('This file could not be loaded.');
  return response.blob();
}

export async function registerAccount(body) {
  const result = await registerRequest(body);
  return { ...result.user, token: result.token };
}
