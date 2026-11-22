import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { previewAuthRequest } from './auth-logic';

export function useDemoSubmission() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);

  useFocusEffect(useCallback(() => () => {
    pending.current?.abort();
    pending.current = null;
    setStatus('idle');
    setError('');
  }, []));

  const submit = async (fail: boolean) => {
    if (pending.current) return false;
    const controller = new AbortController();
    pending.current = controller;
    setError('');
    setStatus('loading');
    try {
      await previewAuthRequest(controller.signal, fail);
      if (controller.signal.aborted) return false;
      setStatus('success');
      return true;
    } catch (cause) {
      if (controller.signal.aborted) return false;
      setError(cause instanceof Error ? cause.message : 'The demo could not finish. Please try again.');
      setStatus('error');
      return false;
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  };

  return { status, error, submit };
}
