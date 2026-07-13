import { createServer } from 'node:http';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || join(root, 'data');
const dataFile = join(dataDir, 'itinerary.json');
const pageFile = join(root, 'public', 'index.html');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const MAX_BODY = 1024 * 1024; // 1 MB

mkdirSync(dataDir, { recursive: true });

function readItinerary() {
  try {
    return JSON.parse(readFileSync(dataFile, 'utf8'));
  } catch {
    return null;
  }
}

function writeItinerary(data) {
  const tmpPath = `${dataFile}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(data, null, 2));
  renameSync(tmpPath, dataFile);
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;

  if (path === '/api/itinerary') {
    if (req.method === 'GET') {
      return sendJson(res, 200, { itinerary: readItinerary() });
    }
    if (req.method === 'PUT') {
      let body = '';
      let tooLarge = false;
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > MAX_BODY) {
          tooLarge = true;
          req.destroy();
        }
      });
      req.on('end', () => {
        if (tooLarge) return sendJson(res, 413, { error: 'Body too large' });
        let data;
        try {
          data = JSON.parse(body);
        } catch {
          return sendJson(res, 400, { error: 'Invalid JSON' });
        }
        if (!data || !Array.isArray(data.days)) {
          return sendJson(res, 400, { error: 'Expected an itinerary with a days array' });
        }
        writeItinerary(data);
        return sendJson(res, 200, { ok: true });
      });
      return;
    }
    res.writeHead(405, { Allow: 'GET, PUT' });
    return res.end();
  }

  if ((path === '/' || path === '/index.html' || path === '/itinerary.html') && req.method === 'GET') {
    try {
      const html = readFileSync(pageFile);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch {
      res.writeHead(500);
      return res.end('Page missing');
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(port, host, () => {
  console.log(`Itinerary app listening on http://${host}:${port}`);
});
