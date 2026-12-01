const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function registerRequest(payload) {
  const response = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.message || 'Could not create your account. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}