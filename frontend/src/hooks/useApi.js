import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet } from '../lib/api';

/**
 * Small data-fetching helper: keeps loading / error / data state and exposes
 * a `refetch` function used after mutations.
 */
export function useApi(path, { params, skip = false, deps = [] } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const fetchData = useCallback(async ({ silent = false } = {}) => {
    if (skip || !path) return null;
    if (!silent) setLoading(true);
    try {
      const result = await apiGet(path, paramsRef.current);
      setData(result);
      setError(null);
      return result;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [path, skip]);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, skip, JSON.stringify(params), ...deps]);

  return { data, loading, error, refetch: fetchData, setData };
}

export function useDebounced(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
