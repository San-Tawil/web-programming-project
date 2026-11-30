const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function dashboardRequest(path, { token, method = 'GET', body, signal } = {}) {
  const file = body instanceof Blob;
  const response = await fetch(`${base}/api/${path}`, {
    method, signal,
    headers: { Accept: 'application/json', ...(body && { 'Content-Type': file ? body.type : 'application/json' }), ...(file && { 'X-File-Name': encodeURIComponent(body.name || 'file') }), ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: file ? body : JSON.stringify(body) }),
  });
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
  const response = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || 'Registration failed.');
  return { ...result.user, token: result.token };
}
