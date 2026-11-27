import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { createLocalD1 } from './src/dev/localD1.ts';
import { handleWorkerRequest } from './src/worker/app.ts';
import { ensureD1Ready } from './src/worker/catalogSeed.ts';
import type { WorkerEnv } from './src/worker/types.ts';

dotenv.config();

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function readIncomingBody(req: http.IncomingMessage): Promise<Uint8Array | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

async function sendWebResponse(webRes: Response, res: http.ServerResponse): Promise<void> {
  res.statusCode = webRes.status;
  const setCookies =
    typeof (webRes.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function'
      ? (webRes.headers as Headers & { getSetCookie: () => string[] }).getSetCookie()
      : [];

  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    res.setHeader(key, value);
  });
  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies);
  }
  const ab = await webRes.arrayBuffer();
  res.end(Buffer.from(ab));
}

function serveStaticFile(filePath: string, res: http.ServerResponse): boolean {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return false;
  const ext = path.extname(filePath).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function startServer() {
  const db = createLocalD1();
  await ensureD1Ready(db);

  const workerEnv: WorkerEnv = {
    DB: db,
    APP_URL: process.env.APP_URL,
    SESSION_SECRET: process.env.SESSION_SECRET,
    ADMIN_PASSCODE: process.env.ADMIN_PASSCODE,
    TEBEX_PUBLIC_TOKEN: process.env.TEBEX_PUBLIC_TOKEN,
    TEBEX_SECRET_KEY: process.env.TEBEX_SECRET_KEY,
    TEBEX_WEBHOOK_SECRET: process.env.TEBEX_WEBHOOK_SECRET,
  };

  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');
  const legacyUploadsDir = path.resolve(process.cwd(), 'public', 'uploads');

  const vite = !isProd
    ? await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      })
    : null;

  const server = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || `localhost:${PORT}`;
      const rawUrl = req.url || '/';
      const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const fullUrl = new URL(rawUrl, `${proto}://${host}`);
      const pathname = fullUrl.pathname;

      // Legacy disk upload fallback if present locally before checking D1 media_assets
      if (pathname.startsWith('/uploads/')) {
        const key = decodeURIComponent(pathname.slice('/uploads/'.length)).replace(/[^a-zA-Z0-9._-]/g, '');
        if (key && serveStaticFile(path.join(legacyUploadsDir, key), res)) {
          return;
        }
      }

      // Route Worker endpoints (/api/*, /uploads/*, /robots.txt, /sitemap.xml) through Cloudflare Worker handler
      if (
        pathname.startsWith('/api/') ||
        pathname.startsWith('/uploads/') ||
        pathname === '/robots.txt' ||
        pathname === '/sitemap.xml'
      ) {
        const bodyBytes = await readIncomingBody(req);
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (Array.isArray(v)) {
            for (const item of v) headers.append(k, item);
          } else if (typeof v === 'string') {
            headers.set(k, v);
          }
        }
        const webReq = new Request(fullUrl.toString(), {
          method: req.method || 'GET',
          headers,
          body: bodyBytes ? Buffer.from(bodyBytes) : undefined,
        });
        const webRes = await handleWorkerRequest(webReq, workerEnv);
        await sendWebResponse(webRes, res);
        return;
      }

      if (vite) {
        vite.middlewares(req, res, () => {
          res.statusCode = 404;
          res.end('Not found');
        });
        return;
      }

      const candidate = path.resolve(distDir, pathname.replace(/^\/+/, ''));
      if (candidate.startsWith(distDir + path.sep) && serveStaticFile(candidate, res)) {
        return;
      }
      if (serveStaticFile(path.join(distDir, 'index.html'), res)) {
        return;
      }
      res.statusCode = 404;
      res.end('Build output missing. Run npm run build.');
    } catch (err) {
      console.error('Request error:', err);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FANTASTIC X Worker-compatible server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FANTASTIC X server:', err);
  process.exit(1);
});
