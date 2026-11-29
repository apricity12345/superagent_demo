/**
 * Tiny zero-dependency static server used by `npm run dev`.
 *
 * `resolveStaticPath` is exported so the path-traversal guard can be tested
 * without opening a socket.
 */

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Resolve a request URL to a path inside `root`, or `null` when the request
 * tries to escape it.
 * @param {string} requestUrl
 * @param {string} [root]
 * @returns {string | null}
 */
export function resolveStaticPath(requestUrl, root = ROOT) {
  if (typeof requestUrl !== 'string' || requestUrl.length === 0) return null;

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch {
    return null;
  }

  if (pathname.includes('\0')) return null;

  const absoluteRoot = path.resolve(root);
  const resolved = path.resolve(absoluteRoot, pathname.replace(/^\/+/, ''));
  if (resolved !== absoluteRoot && !resolved.startsWith(absoluteRoot + path.sep)) {
    return null;
  }
  return resolved;
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(
    '<!doctype html><meta charset="utf-8"><title>404</title>' +
      '<body style="font-family:system-ui,sans-serif;padding:48px;line-height:1.6">' +
      '<h1>404</h1><p>页面不存在。回到 <a href="/">首页</a>。</p></body>',
  );
}

/**
 * @param {string} [root]
 * @returns {http.Server}
 */
export function createServer(root = ROOT) {
  return http.createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method Not Allowed');
      return;
    }

    const requested = resolveStaticPath(req.url ?? '/', root);
    if (!requested) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let target = requested;
    try {
      const info = await stat(target);
      if (info.isDirectory()) target = path.join(target, 'index.html');
    } catch {
      notFound(res);
      return;
    }

    try {
      const info = await stat(target);
      if (!info.isFile()) {
        notFound(res);
        return;
      }
      const extension = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[extension] ?? 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      createReadStream(target)
        .on('error', () => res.destroy())
        .pipe(res);
    } catch {
      notFound(res);
    }
  });
}

const isMain =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  const port = Number(process.env.PORT) || 4173;
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`个人主页已启动：http://127.0.0.1:${port}`);
  });
}
