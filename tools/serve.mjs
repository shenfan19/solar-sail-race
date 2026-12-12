import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = 8784;
const url = `http://127.0.0.1:${port}/index.html`;
const directories = new Set('js,solutions,tools'.split(','));
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.yaml': 'application/yaml', '.yml': 'application/yaml',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8',
};

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, url).pathname);
  } catch {
    return res.writeHead(400).end();
  }
  if (pathname === '/') pathname = '/index.html';
  const parts = pathname.slice(1).split('/');
  if (parts.some((part) => !part || part.startsWith('.') || /[\\:\x00]/.test(part)) ||
    (parts.length > 1 ? !directories.has(parts[0]) : !/^(index\.html|favicon(?:-[a-z]+)?\.svg|favicon\.ico)$/.test(parts[0]))) {
    return res.writeHead(404).end();
  }
  try {
    const data = await readFile(path.join(root, ...parts));
    res.writeHead(200, { 'Content-Type': mime[path.extname(pathname)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (error) {
    res.writeHead(['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code) ? 404 : 500).end();
  }
});
function openBrowser() {
  if (process.env.LM_OPEN_BROWSER !== '1') return;
  execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, (error) => {
    if (error) console.error(`Could not open the browser: ${error.message}`);
  });
}

server.on('error', async (error) => {
  if (error.code === 'EADDRINUSE' && process.env.LM_OPEN_BROWSER === '1') {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000), redirect: 'error' });
      const expected = await readFile(path.join(root, 'index.html'), 'utf8');
      if (response.ok && await response.text() === expected) {
        console.log(`Reusing ${url}`);
        openBrowser();
        return;
      }
    } catch {
      // Report the original bind failure if the existing page cannot be identified.
    }
  }
  console.error(`Cannot start ${url}: ${error.message}`);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(url);
  openBrowser();
});
