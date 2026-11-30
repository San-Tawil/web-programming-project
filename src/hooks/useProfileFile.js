import { useEffect, useState } from 'react';
import { useDashboardDemo } from '../context/DashboardDemoContext.jsx';
import { loadProfileFile } from '../api/dashboard.js';

export default function useProfileFile(file) {
  const { fileToken } = useDashboardDemo();
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!file) return;
    const controller = new AbortController();
    let url;
    const load = file instanceof Blob ? Promise.resolve(file) : loadProfileFile(file, fileToken, controller.signal);
    load.then(blob => {
      if (!controller.signal.aborted) { url = URL.createObjectURL(blob); setResult({ file, url }); }
    }).catch(error => { if (!controller.signal.aborted) setResult({ file, error: error.message }); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [file, fileToken]);
  return result?.file === file ? result : null;
}
