import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);
const port = Number(process.env.PORT || 4173);
createServer(async (request, response) => {
  const path = new URL(request.url || '/', 'http://localhost').pathname;
  const file = files.get(path);
  if (!file || request.method !== 'GET') {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(`../web/${file[0]}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': file[1] }).end(body);
  } catch {
    response.writeHead(500).end('Unable to load the page');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`ScholarFund demo UI: http://127.0.0.1:${port}`);
});
