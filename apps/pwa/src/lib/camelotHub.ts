// SPDX-License-Identifier: MIT

// Central Camelot-OS VPSHub (Hermes Prime) connection defaults.
// Override via NEXT_PUBLIC_CAMELOT_HUB_* env vars for non-tailnet / dev hosts.
// Tailnet coordinate: camelot-host / KVM563 (100.110.180.18), service ports 3001 (Bifrost).

export const CAMELOT_HUB_HOST =
  process.env.NEXT_PUBLIC_CAMELOT_HUB_HOST ?? '100.110.180.18';
export const CAMELOT_HUB_PORT =
  process.env.NEXT_PUBLIC_CAMELOT_HUB_PORT ?? '3001';

export const CAMELOT_HUB_HTTP_URL =
  process.env.NEXT_PUBLIC_BIFROST_HTTP_URL ??
  process.env.NEXT_PUBLIC_CAMELOT_HUB_HTTP_URL ??
  `http://${CAMELOT_HUB_HOST}:${CAMELOT_HUB_PORT}`;

export const CAMELOT_HUB_WS_URL =
  process.env.NEXT_PUBLIC_BIFROST_URL ??
  process.env.NEXT_PUBLIC_CAMELOT_HUB_WS_URL ??
  `ws://${CAMELOT_HUB_HOST}:${CAMELOT_HUB_PORT}`;
