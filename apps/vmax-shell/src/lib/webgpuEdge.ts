// SPDX-License-Identifier: MIT
// WebGPU + Lazy WebLLM (JEV_OMEGA) Edge Capability Probe for Camelot-OS VMAX.
// Enforces Global Law 3 memory safety: never auto-downloads WebLLM weights on low-RAM devices.

export interface EdgeComputeCapabilities {
  webGpuAvailable: boolean;
  deviceMemoryGb: number | null;
  webLlmEligible: boolean;
  recommendedTier: 'WEBGPU_WEBLLM_JEV_OMEGA' | 'WEBGPU_SHADERS_ONLY' | 'CANVAS2D_FALLBACK';
  note: string;
}

export function detectEdgeComputeCapabilities(): EdgeComputeCapabilities {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { gpu?: unknown; deviceMemory?: number })
      : undefined;
  const webGpuAvailable = Boolean(nav?.gpu);
  const deviceMemoryGb = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null;
  const webLlmEligible = webGpuAvailable && (deviceMemoryGb === null || deviceMemoryGb >= 4);

  if (webLlmEligible) {
    return {
      webGpuAvailable: true,
      deviceMemoryGb,
      webLlmEligible: true,
      recommendedTier: 'WEBGPU_WEBLLM_JEV_OMEGA',
      note: 'WebGPU active — ready for 60 FPS World Tree WGSL shaders and opt-in lazy JEV_OMEGA WebLLM worker.',
    };
  }
  if (webGpuAvailable) {
    return {
      webGpuAvailable: true,
      deviceMemoryGb,
      webLlmEligible: false,
      recommendedTier: 'WEBGPU_SHADERS_ONLY',
      note: 'WebGPU active for World Tree shaders; WebLLM gated off (<4 GB device memory) to prevent mobile OOM.',
    };
  }
  return {
    webGpuAvailable: false,
    deviceMemoryGb,
    webLlmEligible: false,
    recommendedTier: 'CANVAS2D_FALLBACK',
    note: 'WebGPU unavailable — running deterministic Canvas2D telemetry renderer + Bifrost hybrid sync.',
  };
}
