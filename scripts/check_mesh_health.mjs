#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * Camelot-OS Mesh Health & Router Fallback CLI (Node ESM — Global Law 6 compliant).
 * Replaces legacy untracked Python probes:
 *   - check_cybertronia_always_on.py
 *   - check_hermes_vps.py
 *   - check_router_bridge.py
 *   - control_plane/mesh/{hermes_router_config,morgana_credits,router_fallback}.py
 */
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY_PATH = path.join(ROOT, "vfs", "router_registry", "registry.json");
const VPS_HOST = "100.110.180.18";
const MORGANA_URL = process.env.MORGANA_URL || "http://127.0.0.1:8001";

const REQUIRED_LOCAL = [
  ["bifrost_sidecar", "127.0.0.1", 8011],
  ["go_router", "127.0.0.1", 8077],
];

const OPTIONAL_LOCAL = [
  ["cognitive_service", "127.0.0.1", 8092],
  ["opencodex", "127.0.0.1", 10100],
  ["omnivoice", "127.0.0.1", 3002],
];

const VPS_PROBES = [
  ["sir_heimdall_bifrost", VPS_HOST, 3001],
  ["sir_hermes_cognitive", VPS_HOST, 8095],
];

function portOpen(host, port, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

function hermesConfig() {
  return {
    provider: "9router",
    base_url: "http://127.0.0.1:20128/v1",
    api_key: "copy-from-9router-dashboard",
    model: "kr/claude-sonnet-4.5",
    free_only: true,
  };
}

async function morganaCredits() {
  try {
    const res = await fetch(`${MORGANA_URL}/credits`, {
      signal: AbortSignal.timeout(3000),
    });
    return await res.json();
  } catch (err) {
    return { error: String(err), paid_allowed: false };
  }
}

async function probeRegistryLanes() {
  if (!fs.existsSync(REGISTRY_PATH)) {
    return { activeLane: null, lanes: [] };
  }
  const reg = JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8"));
  const lanes = Array.isArray(reg.lanes) ? reg.lanes : [];
  const results = [];
  for (const lane of lanes) {
    const ok = await portOpen(lane.host || "127.0.0.1", Number(lane.port));
    results.push({ name: lane.name, host: lane.host, port: lane.port, ok });
  }
  const activeLane = results.find((l) => l.ok) || null;
  return { activeLane, lanes: results };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--config")) {
    console.log(JSON.stringify(hermesConfig(), null, 2));
    return;
  }
  if (args.has("--credits")) {
    console.log(JSON.stringify(await morganaCredits(), null, 2));
    return;
  }

  const probeAll = async (list) =>
    Promise.all(
      list.map(async ([name, host, port]) => ({
        name,
        host,
        port,
        ok: await portOpen(host, port),
      })),
    );

  const [localRequired, localOptional, vps, registry] = await Promise.all([
    probeAll(REQUIRED_LOCAL),
    probeAll(OPTIONAL_LOCAL),
    probeAll(VPS_PROBES),
    probeRegistryLanes(),
  ]);

  console.log(
    JSON.stringify({ localRequired, localOptional, vps, registry }, null, 2),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
