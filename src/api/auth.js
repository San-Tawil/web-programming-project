const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function registerRequest(payload) {
  const body = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value instanceof File) body.append(key, value);
    else if (value !== undefined && value !== null && value !== '') body.append(key, String(value));
  });

  // no Content-Type header: the browser adds the multipart boundary itself
  const response = await fetch(`${base}/api/auth/register`, { method: 'POST', body });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(response.status >= 500
      ? 'The server could not create your account. Please try again shortly.'
      : result?.message || 'Could not create your account. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}
