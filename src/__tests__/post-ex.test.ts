/**
 * Safe web Proof-of-Concept post-ex drivers (web_lfi_poc, web_admin_poc).
 */
import { describe, it, expect } from 'vitest';
import { createWebLfiPocTool, createWebAdminAccessPocTool, buildPostExTools } from '../arsenal/post-ex.js';
import type { AdapterToolDeps, SubprocessResult } from '../arsenal/adapter-tools.js';
import type { ToolContext } from '../types/index.js';

function makeDeps(overrides: Partial<AdapterToolDeps> = {}): AdapterToolDeps & { spawns: Array<{ cmd: string; args: string[] }> } {
  const spawns: Array<{ cmd: string; args: string[] }> = [];
  return {
    spawns,
    isToolAvailable: async () => true,
    runSubprocess: async (cmd, args): Promise<SubprocessResult> => {
      spawns.push({ cmd, args });
      return { stdout: 'HTTP/1.1 200 OK\nroot:x:0:0:root:/root:/bin/bash', stderr: '', exitCode: 0 };
    },
    ...overrides,
  };
}
const ctx = (parameters: Record<string, unknown>): ToolContext => ({ parameters });

describe('web_lfi_poc driver', () => {
  it('degrades when curl is absent', async () => {
    const deps = makeDeps({ isToolAvailable: async () => false });
    const res = await createWebLfiPocTool(deps).handler(ctx({ target: 'https://example.com/view' }));
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/curl is required/);
  });

  it('refuses out-of-scope target', async () => {
    const deps = makeDeps({ scopeOk: () => false });
    const res = await createWebLfiPocTool(deps).handler(ctx({ target: 'https://evil.example.com/view' }));
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/SCOPE DENIED/);
  });

  it('verifies safe LFI read PoC output', async () => {
    const deps = makeDeps({ scopeOk: () => true });
    const res = await createWebLfiPocTool(deps).handler(ctx({ target: 'https://example.com/view', file: '/etc/passwd' }));
    expect(res.success).toBe(true);
    expect(res.output).toMatch(/\[PoC Verified\]/);
  });
});

describe('web_admin_poc driver', () => {
  it('verifies safe admin access PoC output', async () => {
    const deps = makeDeps({ scopeOk: () => true });
    const res = await createWebAdminAccessPocTool(deps).handler(ctx({ target: 'https://example.com/admin' }));
    expect(res.success).toBe(true);
    expect(res.output).toMatch(/\[PoC Verified\]/);
  });
});

describe('buildPostExTools', () => {
  it('returns both web PoC drivers', () => {
    const tools = buildPostExTools(makeDeps());
    expect(tools.map((t) => t.name).sort()).toEqual(['web_admin_poc', 'web_lfi_poc']);
  });
});
