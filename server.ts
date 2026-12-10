import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createApiApp } from './server/app.ts';
import { getServerConfig } from './server/config.ts';

async function startServer(): Promise<void> {
  const config = getServerConfig();
  const app = createApiApp({ config });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(path.join(distDir, 'index.html'))) throw new Error('Missing production build. Run npm run build first.');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.info(
      `BriefReady AI server running on http://0.0.0.0:${config.port} (mode=${
        config.geminiApiKey ? `gemini:${config.geminiModel}` : 'deterministic_fallback'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start BriefReady AI server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
