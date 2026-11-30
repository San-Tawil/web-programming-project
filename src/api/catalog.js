const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function readApi(path, signal) {
  const response = await fetch(apiBase + '/api/' + path, { signal, headers: { Accept: 'application/json' } });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !('data' in body)) {
    throw new Error(body?.error?.message || 'The API could not load this page.');
  }
  return body;
}
