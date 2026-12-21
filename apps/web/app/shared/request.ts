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
    const header = r.headers.get('X-Request-ID');
    const requestId = header && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(header) ? header : undefined;
    let safeServiceMessage = false;
    try {
      const e = await r.json();
      msg = Array.isArray(e.message) ? e.message.join(', ') : e.message || msg;
      safeServiceMessage = !!requestId && e.requestId === requestId && typeof e.message === 'string';
    } catch {}
    if (r.status >= 500) {
      const detail = (r.status === 502 || r.status === 503) && safeServiceMessage
        ? msg
        : 'The server could not complete your request. Please try again.';
      throw Error(requestId ? `${detail} Reference ${requestId}.` : detail);
    }
    throw Error(
      r.status === 403 ? 'You do not have permission to perform this action.' : msg,
    );
  }
  return r.json();
}
