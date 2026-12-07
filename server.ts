import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchAndParseFeed, fetchReadableArticle } from './server/feedService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/feed', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: '请提供有效的 RSS 订阅链接' });
      return;
    }

    try {
      const data = await fetchAndParseFeed(rawUrl);
      res.json(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '获取订阅源失败';
      res.status(422).json({ error: message });
    }
  });

  app.get('/api/article-content', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: '请提供文章链接' });
      return;
    }

    try {
      const data = await fetchReadableArticle(rawUrl);
      res.json(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '抓取原文失败';
      res.status(422).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
