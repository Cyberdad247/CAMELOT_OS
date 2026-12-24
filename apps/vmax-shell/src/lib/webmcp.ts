// SPDX-License-Identifier: MIT
// WebMCP (navigator.modelContext) surface for Camelot-OS VMAX PWA Ecosystem Shell.
// Exposes typed, Anya-L7-gated tools to browser-attached agents with safe fallback.

export interface WebMcpToolDefinition {
  name: string;
  description: string;
  middleware: 'ANYA_OMEGA_L7_GATE';
  readOnly: boolean;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorModelContext {
  registerTool?: (tool: {
    name: string;
    description: string;
    execute: (args: Record<string, unknown>) => Promise<unknown>;
  }) => void;
}

export interface WebMcpRegistrationResult {
  supported: boolean;
  registeredCount: number;
  toolNames: string[];
}

export function registerCamelotWebMcpTools(
  tools: WebMcpToolDefinition[],
  nav?: { modelContext?: NavigatorModelContext },
): WebMcpRegistrationResult {
  const targetNav =
    nav ??
    (typeof navigator !== 'undefined'
      ? (navigator as { modelContext?: NavigatorModelContext })
      : undefined);
  const mc = targetNav?.modelContext;

  if (!mc || typeof mc.registerTool !== 'function') {
    return {
      supported: false,
      registeredCount: 0,
      toolNames: tools.map((t) => t.name),
    };
  }

  for (const tool of tools) {
    mc.registerTool({
      name: tool.name,
      description: `[${tool.middleware}] ${tool.description}`,
      execute: tool.execute,
    });
  }

  return {
    supported: true,
    registeredCount: tools.length,
    toolNames: tools.map((t) => t.name),
  };
}
