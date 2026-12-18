import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../shared/request';

export function useAttemptAutosave(
  id: string,
  deadline: string,
  initial: string[][],
  onDone: () => void,
) {
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState('Ready');
  const [error, setError] = useState('');
  const latest = useRef(initial);
  const revision = useRef(0);
  const acknowledged = useRef(0);
  const inFlight = useRef<Promise<void> | undefined>(undefined);
  const mounted = useRef(false);
  const paused = useRef(false);
  const retryDelay = useRef(1000);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = () => revision.current !== acknowledged.current;

  const clear = useCallback(() => clearTimeout(timer.current), []);
  const flush = useCallback(
    function save(): Promise<void> {
      clear();
      if (!mounted.current || paused.current || !dirty() || Date.now() >= Date.parse(deadline))
        return Promise.resolve();
      if (inFlight.current) return inFlight.current;
      if (navigator.onLine === false) {
        setStatus('Offline');
        setError('Answers are pending in this tab. Keep it open and reconnect before the timer ends.');
        return Promise.resolve();
      }
      const sentRevision = revision.current;
      const answers = latest.current;
      setStatus('Saving…');
      const request = api<{ done?: boolean }>('papers/attempt', 'POST', { action: 'save', id, answers })
        .then((result) => {
          if (!mounted.current) return;
          if (result.done) {
            paused.current = true;
            onDoneRef.current();
            return;
          }
          acknowledged.current = sentRevision;
          retryDelay.current = 1000;
          setError('');
          setStatus(dirty() ? 'Saving…' : 'Saved');
          if (dirty() && !paused.current) timer.current = setTimeout(save, 0);
        })
        .catch(() => {
          if (!mounted.current) return;
          setStatus(navigator.onLine === false ? 'Offline' : 'Unsaved');
          setError(
            'Answers are pending in this tab. Keep it open while we retry, or select Retry save.',
          );
          if (!paused.current && navigator.onLine !== false) {
            timer.current = setTimeout(save, retryDelay.current);
            retryDelay.current = Math.min(8000, retryDelay.current * 2);
          }
        })
        .finally(() => {
          inFlight.current = undefined;
        });
      inFlight.current = request;
      return request;
    },
    [clear, deadline, id],
  );

  useEffect(() => {
    mounted.current = true;
    const online = () => {
      void flush();
    };
    const offline = () => {
      if (!dirty() || paused.current) return;
      setStatus('Offline');
      setError('Answers are pending in this tab. Keep it open and reconnect before the timer ends.');
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty() && Date.now() < Date.parse(deadline)) event.preventDefault();
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      mounted.current = false;
      clear();
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [clear, deadline, flush]);

  function change(index: number, answer: string[]) {
    if (paused.current || Date.now() >= Date.parse(deadline)) return;
    latest.current = latest.current.map((value, i) => (i === index ? answer : value));
    revision.current++;
    setValues(latest.current);
    if (navigator.onLine === false) {
      void flush();
      return;
    }
    setStatus('Saving…');
    clear();
    timer.current = setTimeout(flush, 250);
  }

  async function submit() {
    paused.current = true;
    clear();
    try {
      await inFlight.current;
      await api('papers/attempt', 'POST', { action: 'submit', id, answers: latest.current });
      acknowledged.current = revision.current;
    } catch (error) {
      paused.current = false;
      void flush();
      throw error;
    }
  }

  async function saveBeforeLeaving() {
    await inFlight.current;
    await flush();
    return !dirty();
  }

  return { values, status, error, change, flush, submit, saveBeforeLeaving };
}
