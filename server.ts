import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { initSchema } from './src/server/db.ts';
import { seedCatalog } from './src/server/catalogSeed.ts';
import { createApiRouter, registerSeoRoutes } from './src/server/routes.ts';

dotenv.config();

async function startServer() {
  initSchema();
  seedCatalog();

  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '6mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'public', 'uploads')));

  registerSeoRoutes(app);
  app.use('/api', createApiRouter());

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FANTASTIC X server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FANTASTIC X server:', err);
  process.exit(1);
});
