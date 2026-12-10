import path from 'path';
import express from 'express';
import { createExcaliburApiApp } from './src/server/apiApp';

async function startServer() {
  const app = createExcaliburApiApp();
  const PORT = Number(process.env.EXCALIBUR_CMD_PORT || process.env.PORT || 3000);

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    // Dev-only dependency: imported lazily so production bundles (--omit=dev) never require it
    const { createServer: createViteServer } = await import('vite');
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

  // Bind address is configurable: behind Tailscale Serve the proxy owns :3010 on the
  // tailnet IP, so the app must stay on loopback (`EXCALIBUR_BIND_HOST=127.0.0.1`).
  const HOST = process.env.EXCALIBUR_BIND_HOST || '0.0.0.0';
  app.listen(PORT, HOST, () => {
    console.log(`Camelot-OS Control Plane running on http://${HOST}:${PORT}`);
  });
}

startServer();
