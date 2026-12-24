// SPDX-License-Identifier: MIT

import { describe, expect, it } from 'vitest';
import { registerCamelotWebMcpTools } from './webmcp';

describe('VMAX WebMCP Surface', () => {
  it('registers typed tools when navigator.modelContext is available', () => {
    const registered: string[] = [];
    const result = registerCamelotWebMcpTools(
      [
        {
          name: 'camelot.vpsmax_state',
          description: 'Read live VPSMAX hub state',
          middleware: 'ANYA_OMEGA_L7_GATE',
          readOnly: true,
          execute: async () => ({ ok: true }),
        },
      ],
      {
        modelContext: {
          registerTool: (tool) => {
            registered.push(tool.name);
          },
        },
      },
    );
    expect(result.supported).toBe(true);
    expect(result.registeredCount).toBe(1);
    expect(registered).toEqual(['camelot.vpsmax_state']);
  });

  it('degrades gracefully when browser lacks navigator.modelContext', () => {
    const result = registerCamelotWebMcpTools(
      [
        {
          name: 'camelot.route_multivoice',
          description: 'Route intent via Multi-Voice Persona Router',
          middleware: 'ANYA_OMEGA_L7_GATE',
          readOnly: true,
          execute: async () => ({ ok: true }),
        },
      ],
      {},
    );
    expect(result.supported).toBe(false);
    expect(result.registeredCount).toBe(0);
    expect(result.toolNames).toEqual(['camelot.route_multivoice']);
  });
});
