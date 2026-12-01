const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function apiUrl(path) {
  return apiBase + '/api/' + path;
}

export async function readApi(path, signal) {
  const response = await fetch(apiUrl(path), { signal, headers: { Accept: 'application/json' } });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || typeof body !== 'object' || !('data' in body)) {
    const error = new Error(body?.error?.message || 'The API could not load this page.');
    error.status = response.status;
    throw error;
  }
  return body;
}
