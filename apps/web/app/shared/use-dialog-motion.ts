import { useEffect, useRef, useState } from 'react';

// Keep the native dialog modal (and the page locked) until the exit finishes.
export function useDialogMotion() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const pending = useRef<null | (() => void)>(null);
  function dismiss(after: () => void = () => {}) {
    if (!dialog.current?.open || pending.current) return;
    pending.current = after;
    setClosing(true);
  }
  useEffect(() => {
    if (!closing) return;
    const node = dialog.current!;
    let cancelled = false;
    const exit = node
      .getAnimations()
      .find((a) => a instanceof CSSAnimation && a.animationName === 'dismiss');
    function finish() {
      if (cancelled) return;
      const after = pending.current;
      pending.current = null;
      node.close();
      setClosing(false);
      after?.();
    }
    if (exit) exit.finished.then(finish, finish);
    else finish();
    return () => {
      cancelled = true;
    };
  }, [closing]);
  const motion = closing
    ? 'pointer-events-none motion-safe:animate-dismiss motion-safe:backdrop:animate-dim '
    : 'motion-safe:animate-popup motion-safe:backdrop:animate-fade ';
  return { dialog, closing, dismiss, motion };
}
