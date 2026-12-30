import { useCallback, useEffect, useRef, useState } from 'react';
import { V3_KEY as STORAGE_KEY } from './v3state.js';
import { createV3Session as createPersistentSession } from './v3storage.js';

export function useV3State() {
  const session = useRef(null);
  if (!session.current) session.current = createPersistentSession(() => window.localStorage);
  const [state, setState] = useState(() => session.current.getState());
  const [storageError, setStorageError] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [syncRevision, setSyncRevision] = useState(0);

  useEffect(() => {
    function inspect(event) {
      if (event?.type === 'storage' && event.key !== STORAGE_KEY && event.key !== null) return;
      setConflict(session.current.hasConflict());
    }
    window.addEventListener('storage', inspect);
    window.addEventListener('focus', inspect);
    document.addEventListener('visibilitychange', inspect);
    inspect();
    return () => {
      window.removeEventListener('storage', inspect);
      window.removeEventListener('focus', inspect);
      document.removeEventListener('visibilitychange', inspect);
    };
  }, []);

  const update = useCallback((action, options) => {
    // Synchronous save before the handler returns, including external links.
    const result = session.current.update(action, options);
    if (result.status === 'conflict') {
      setConflict(true);
      return false;
    }
    if (result.status === 'failed') {
      return false;
    }
    setConflict(false);
    setStorageError(result.dirty);
    setState(result.state);
    return true;
  }, []);

  function reloadLatest() {
    const result = session.current.reload();
    if (result.status !== 'saved') return false;
    setState(result.state);
    setConflict(false);
    setStorageError(false);
    setSyncRevision((n) => n + 1);
    return true;
  }
  return { state, update, storageError, conflict, syncRevision, reloadLatest };
}
