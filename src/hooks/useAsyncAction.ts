'use client';

import { useCallback, useRef, useState } from 'react';

/** Prevents the same async action from running twice concurrently. */
export function useAsyncAction<T extends (...args: never[]) => Promise<unknown> | unknown>(
  action: T
) {
  const lockRef = useRef(false);
  const actionRef = useRef(action);
  actionRef.current = action;
  const [loading, setLoading] = useState(false);

  const run = useCallback(async (...args: Parameters<T>) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setLoading(true);
    try {
      return await actionRef.current(...args);
    } finally {
      lockRef.current = false;
      setLoading(false);
    }
  }, []) as (...args: Parameters<T>) => Promise<Awaited<ReturnType<T>> | void>;

  return { run, loading, disabled: loading };
}
