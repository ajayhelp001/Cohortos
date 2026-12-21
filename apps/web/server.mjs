import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

// Next's runtime proxy errors can include complete URLs, including search queries.
// Keep build tooling diagnostics separate and emit only fixed runtime events here.
const output = console.log.bind(console);
const errorOutput = console.error.bind(console);
console.error = () => errorOutput(JSON.stringify({ event: 'web_framework_error' }));
console.warn = () => errorOutput(JSON.stringify({ event: 'web_framework_warning' }));
console.log = console.info = console.debug = console.trace = console.dir = () => {};

const dev = process.argv.includes('--dev');
const hostname = process.env.WEB_HOST || '127.0.0.1';
const port = Number(process.env.WEB_PORT || 3000);
const server = createServer();
let handle;
try {
  const { default: next } = await import('next');
  const app = next({ dev, hostname, port, httpServer: server });
  await app.prepare();
  handle = app.getRequestHandler();
} catch {
  errorOutput(JSON.stringify({ event: 'web_startup_failed' }));
  process.exit(1);
}

server.on('request', async (request, response) => {
  const requestId = randomUUID();
  response.setHeader('X-Request-ID', requestId);
  response.on('finish', () => {
    if (response.statusCode >= 500) {
      const upstreamId = response.getHeader('X-Request-ID');
      const id = typeof upstreamId === 'string' && /^[a-f0-9-]{36}$/.test(upstreamId) ? upstreamId : requestId;
      errorOutput(JSON.stringify({ event: 'web_request_failed', requestId: id, status: response.statusCode }));
    }
  });
  // This is the public ingress. Never propagate forwarding headers supplied by a browser.
  delete request.headers.forwarded;
  for (const name of Object.keys(request.headers)) {
    if (name.startsWith('x-forwarded-')) delete request.headers[name];
  }
  request.headers['x-forwarded-for'] = request.socket.remoteAddress;
  try {
    await handle(request, response);
  } catch {
    if (response.headersSent) response.end();
    else {
      response.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify({ statusCode: 500, message: 'The server could not complete your request. Please try again.', requestId }));
    }
  }
});

server.on('error', () => {
  errorOutput(JSON.stringify({ event: 'web_listen_failed' }));
  process.exit(1);
});
server.listen(port, hostname, () => {
  output(JSON.stringify({ event: 'web_started', port }));
});
