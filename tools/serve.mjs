// Local preview of the static site:  node tools/serve.mjs [port]
// The published page is only the public folder; /tools/ is reachable here for the checking pages.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
};

function locate(pathname) {
  const folder = resolve(ROOT, pathname.startsWith('/tools/') ? 'tools' : 'public');
  const file = resolve(folder, `.${sep}${pathname.replace(/^\/tools\//, '/').replace(/\/$/, '/index.html').slice(1)}`);
  return file.startsWith(folder + sep) ? file : null;
}

/** Serves the site; resolves with the server once it listens. Port 0 picks a free one. */
export function serve(port = 0, host = '127.0.0.1') {
  const server = createServer(async (req, res) => {
    try {
      const file = locate(decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('找不到這個檔案');
    }
  });
  return new Promise((done, fail) => server.once('error', fail).listen(port, host, () => done(server)));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 8810);
  await serve(port);
  console.log(`預覽網址：http://localhost:${port}/`);
}
