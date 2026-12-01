import { apiUrl } from './client.js';

export async function dashboardRequest(path, { token, method = 'GET', body, signal } = {}) {
  const response = await fetch(apiUrl(path), {
    method, signal,
    headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) }),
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