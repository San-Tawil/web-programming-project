import { useEffect, useState } from 'react';
import { dashboardRequest } from '../api/dashboard.js';

export default function useHomeApi() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    dashboardRequest('home', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult({ data, attempt }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ error: error.message, attempt }); });
    return () => controller.abort();
  }, [attempt]);
  const current = result?.attempt === attempt ? result : null;
  return { data: current?.data, error: current?.error, retry: () => setAttempt(value => value + 1) };
}
