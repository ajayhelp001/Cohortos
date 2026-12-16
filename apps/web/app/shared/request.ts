export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const r = await fetch('/backend/' + path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    credentials: 'same-origin',
  }).catch(() => {
    throw Error('Unable to connect. Check your connection and try again.');
  });
  if (!r.ok) {
    let msg = `Request failed (${r.status})`;
    try {
      const e = await r.json();
      msg = Array.isArray(e.message) ? e.message.join(', ') : e.message || msg;
    } catch {}
    throw Error(
      r.status === 502 || r.status === 503
        ? msg
        : r.status >= 500
          ? 'The server could not complete your request. Please try again.'
          : r.status === 403
            ? 'You do not have permission to perform this action.'
            : msg,
    );
  }
  return r.json();
}
