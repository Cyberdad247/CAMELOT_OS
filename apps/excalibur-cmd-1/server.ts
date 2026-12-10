import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createExcaliburApiApp } from './src/server/apiApp';

async function startServer() {
  const app = createExcaliburApiApp();
  const PORT = Number(process.env.EXCALIBUR_CMD_PORT || process.env.PORT || 3000);

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use('/hybrid', (_req, res, next) => {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
      next();
    });
    app.get(['/hybrid', '/hybrid/', '/htmx'], (_req, res) => {
      res.sendFile(path.join(distPath, 'hybrid', 'index.html'));
    });
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Camelot-OS Control Plane running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
