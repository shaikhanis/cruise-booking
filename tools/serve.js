/**
 * Zero-dependency static server for local development.
 *
 * Usage:  node tools/serve.js [port]      -> http://localhost:8080/
 *
 * - Serves the project root; folders resolve to index.html.
 * - Unknown paths return 404.html with status 404.
 * - Sends a strict Content-Security-Policy. `connect-src 'none'` makes the
 *   browser block every fetch/XHR/WebSocket, which proves the static
 *   frontend makes no API calls.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2] || process.env.PORT || 8080);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    "style-src 'self'",
    "script-src 'self'",
    "font-src 'self'",
    "connect-src 'none'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
};

/** Map a request URL to a file inside ROOT, or null if it is not allowed. */
function resolveFile(requestUrl) {
  let urlPath;

  try {
    urlPath = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch (error) {
    return null;
  }

  const filePath = path.normalize(path.join(ROOT, urlPath));
  const relativePath = filePath.slice(ROOT.length);

  // Block path traversal, dot-files and the dev-only tools folder
  if (!filePath.startsWith(ROOT) || /[\\/]\./.test(relativePath) || /^[\\/]tools([\\/]|$)/.test(relativePath)) {
    return null;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    return path.join(filePath, 'index.html');
  }

  return filePath;
}

const server = http.createServer(function (request, response) {
  let filePath = resolveFile(request.url);
  let status = 200;

  if (filePath === null) {
    response.writeHead(403, SECURITY_HEADERS);
    response.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath)) {
    filePath = path.join(ROOT, '404.html');
    status = 404;
  }

  const contentType = CONTENT_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';

  response.writeHead(status, Object.assign({
    'Content-Type': contentType,
    'Cache-Control': 'no-cache'
  }, SECURITY_HEADERS));

  fs.createReadStream(filePath).pipe(response);
});

server.listen(PORT, '127.0.0.1', function () {
  console.log('Thomas Cook Cruises running at http://localhost:' + PORT + '/');
});
