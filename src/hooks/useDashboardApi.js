import { useCallback, useEffect, useRef, useState } from 'react';
import { dashboardRequest } from '../api/dashboard.js';

export default function useDashboardApi(account) {
  const token = account?.token;
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const refresh = useCallback(async (signal) => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await dashboardRequest('dashboard', { token, signal });
      if (!signal?.aborted) { setResult({ token, data }); setError(''); }
    } finally { if (!signal?.aborted) setLoading(false); }
  }, [token]);
  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [refresh]);
  async function mutate(path, method, body, { refreshAfter = true } = {}) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await dashboardRequest(path, { token, method, body });
      if (refreshAfter) await refresh();
      return true;
    } catch (cause) { setError(cause.message); return false; }
    finally { pending.current = false; setBusy(false); }
  }
  return { data: result && result.token === token ? result.data : null, error, loading, busy, mutate,
    unsupported: () => { setError('This action could not be completed. Refresh the dashboard and try again.'); return false; },
    retry: () => refresh().catch(cause => setError(cause.message)) };
}
