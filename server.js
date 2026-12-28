/**
 * Ruxi Theater — Zero-dependency Optional Static & CORS Proxy Server (Node 18+)
 * Usage: node server.js   (default port 3729, override with PORT=8080 node server.js)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3729;
const HOST = (process.env.HOST || '127.0.0.1').trim();
const ROOT = __dirname;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);
const IS_LOOPBACK_BIND = LOOPBACK_HOSTS.has(HOST.toLowerCase());
const PROXY_ALLOWED_HOSTS = new Set(
  (process.env.RUXI_PROXY_ALLOWED_HOSTS || '')
    .split(',')
    .map(host => host.trim().toLowerCase())
    .filter(Boolean)
);
const MAX_PROXY_BODY_BYTES = 4 * 1024 * 1024;

function parseAllowedProxyTarget(value) {
  let target;
  try {
    target = new URL(value);
  } catch (_) {
    return null;
  }

  if (!['http:', 'https:'].includes(target.protocol)) return null;
  if (target.username || target.password) return null;

  // Local use stays flexible. Once the server is exposed beyond loopback,
  // proxy destinations must be opted in explicitly to avoid an open proxy.
  if (!IS_LOOPBACK_BIND && !PROXY_ALLOWED_HOSTS.has(target.hostname.toLowerCase())) {
    return null;
  }
  return target;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // Optional CORS proxy for OpenAI-compatible chat endpoints
  if (req.method === 'POST' && urlPath === '/api/proxy') {
    let raw = '';
    let size = 0;
    let tooLarge = false;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_PROXY_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      raw += c;
    });
    req.on('end', async () => {
      try {
        if (tooLarge) {
          res.writeHead(413, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Request body too large' }));
        }
        const { url, apiKey, payload } = JSON.parse(raw || '{}');
        const target = parseAllowedProxyTarget(url);
        if (!target) {
          const status = IS_LOOPBACK_BIND ? 400 : 403;
          res.writeHead(status, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({
            error: IS_LOOPBACK_BIND
              ? 'Invalid target url'
              : 'Proxy target is not in RUXI_PROXY_ALLOWED_HOSTS'
          }));
        }
        const headers = { 'Content-Type': 'application/json' };
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        const upstream = await fetch(target, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload || {}),
          redirect: 'error',
          signal: AbortSignal.timeout(60_000)
        });
        const txt = await upstream.text();
        res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json' });
        res.end(txt);
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message || 'Proxy error' }));
      }
    });
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(urlPath);
  } catch (_) {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, relativePath);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Ruxi Theater running at http://${HOST}:${PORT}/`);
  console.log(`Gamebox available at  http://${HOST}:${PORT}/gamebox.html`);
  if (!IS_LOOPBACK_BIND) {
    const allowed = [...PROXY_ALLOWED_HOSTS].join(', ') || '(none; proxy disabled)';
    console.log(`Public bind enabled; allowed proxy hosts: ${allowed}`);
  }
});
