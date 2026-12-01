import { apiUrl } from './client.js';

export async function dashboardRequest(path, { token, method = 'GET', body, signal } = {}) {
  const response = await fetch(apiUrl(path), {
    method, signal,
    headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || result?.error?.message || 'The API request failed. Please try again.');
  return result?.data;
}
