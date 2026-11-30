const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function dashboardRequest(path, { token, method = 'GET', body, signal } = {}) {
  const response = await fetch(`${base}/api/${path}`, {
    method, signal,
    headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) }),
  });
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || result?.error?.message || 'The API request failed. Please try again.');
  return result?.data;
}
