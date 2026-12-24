import express, { type Express } from 'express';
import { actionRegistryRouter, buildAgentCard } from './actionRegistry';
import { agUiRouter } from './agUiStream';
import { appStateRouter } from './appState';
import { archMageCouncilRouter } from './archMageCouncil';
import { authRouter } from './auth';
import { bifrostBridgeRouter } from './bifrostBridge';
import { consoleOsRouter } from './consoleOs';
import {
  type CloudbrainRouterOptions,
  createExcaliburCloudbrainRouter,
  createWorldtreeCloudbrainRouter,
} from './excaliburCloudbrain';
import { hermesChatRouter } from './hermesChat';
import { hermesKnightRouter } from './hermesKnight';
import { htmxHybridRouter } from './htmxHybrid';
import { hubFabricRouter } from './hubFabric';
import { type MobileEdgeOptions, createMobileEdgeRouter } from './mobileEdge';
import { excaliburRedAlertRouter, omniRouterBridgeRouter } from './omniRouterBridge';
import { plannotatorBridgeRouter } from './plannotatorBridge';
import { qrPillRouter } from './qrPill';
import { registryRouter } from './registry';
import { runeHttpRouter } from './runeHttpAdapter';
import { sirMuseBridgeRouter } from './sirMuseBridge';
import { t3codeBridgeRouter } from './t3codeBridge';
import { tailnetRouter } from './tailnet';
import { tailscaleFleetRouter } from './tailscaleFleet';
import { telemetryRouter } from './telemetry';
import { type VpsHermesOptions, createVpsHermesRouter } from './vpsHermes';
import { vpsVoiceBridgeRouter } from './vpsVoiceBridge';
import { watchtowerBridgeRouter } from './watchtowerBridge';

export interface ExcaliburApiAppOptions {
  hermes?: VpsHermesOptions;
  cloudbrain?: CloudbrainRouterOptions;
  mobileEdge?: MobileEdgeOptions;
}

const ALLOWED_ORIGINS = new Set<string>([
  'https://excalibur-s26-orb.vercel.app',
  'https://cybertronia.tailcd0c29.ts.net:3010',
  'http://localhost:3000',
  'http://localhost:3010',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3010',
]);

export function createExcaliburApiApp(options: ExcaliburApiAppOptions = {}): Express {
  const app = express();

  app.use(express.json());

  // Excalibur V2 is the default surface; the legacy Command Center stays at /v2/ only.
  app.get(['/', '/index.html'], (_req, res) => {
    res.redirect(302, '/v2/');
  });

  // Security & CORS headers compatible with Excalibur S26 Orb (Vercel), Tailscale Serve, and local dev
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Camelot-Lease-ID',
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Core Sovereign Control Plane API Routes
  app.use('/api/auth', authRouter);
  app.use('/api/v1', authRouter);
  app.use('/api/nodes', registryRouter);
  app.use('/api/telemetry', telemetryRouter);
  app.use('/api/vps/hermes', createVpsHermesRouter(options.hermes));
  app.use('/api/cloudbrain/excalibur', createExcaliburCloudbrainRouter(options.cloudbrain));
  app.use('/api/cloudbrain/worldtree', createWorldtreeCloudbrainRouter(options.cloudbrain));
  app.use('/api/htmx', htmxHybridRouter);
  app.use('/api/knights/hermes', hermesKnightRouter);
  app.use('/api/knights/hermes', hermesChatRouter);
  app.use('/api/runes', runeHttpRouter);
  app.use('/api/fabric', hubFabricRouter);
  app.use('/api/pill', qrPillRouter);
  app.use('/api/tailscale', tailscaleFleetRouter);
  app.use('/api/tailnet', tailnetRouter);
  app.use('/api/bifrost', bifrostBridgeRouter);
  app.use('/api/t3code', t3codeBridgeRouter);
  app.use('/api/plannotator', plannotatorBridgeRouter);
  app.use('/api/actions', actionRegistryRouter);
  app.use('/api/mobile/edge', createMobileEdgeRouter(options.mobileEdge));
  app.use('/api/state', appStateRouter);
  app.use('/api/watchtower', watchtowerBridgeRouter);
  app.use('/api/council', archMageCouncilRouter);
  app.use('/api/muse', sirMuseBridgeRouter);
  app.use('/api/omnirouter', omniRouterBridgeRouter);
  app.use('/api/alerts', excaliburRedAlertRouter);
  app.use('/api/ag-ui', agUiRouter);
  app.use('/api/console', consoleOsRouter);
  app.get('/.well-known/agent-card.json', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(buildAgentCard());
  });
  app.use('/api', vpsVoiceBridgeRouter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  return app;
}
