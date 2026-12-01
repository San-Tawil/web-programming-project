import { useEffect, useState } from 'react';
import { readApi } from '../api/client.js';

export function useCatalogRead(path, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    readApi(path, controller.signal).then(body => {
      if (!controller.signal.aborted) setResult({ path, attempt, body });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, attempt, error: error.message, status: error.status });
    });
    return () => controller.abort();
  }, [path, attempt, enabled]);
  const current = result?.path === path && result.attempt === attempt ? result : null;
  return { body: current?.body, error: current?.error, status: current?.status, retry: () => setAttempt(n => n + 1) };
}
