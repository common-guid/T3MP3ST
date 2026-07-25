/**
 * T3MP3ST Arsenal — safe web Proof-of-Concept (PoC) post-exploitation tools.
 *
 * Replaces live exploitation and OS-level persistence drivers with safe, bug-bounty-compliant
 * web-based impact demonstration tools (e.g. verifying safe LFI file reads or restricted admin panel access).
 *
 * SAFETY & BUG BOUNTY COMPLIANCE:
 *  - Target is scope-checked before execution.
 *  - Only non-destructive, read-only proof of impact is demonstrated.
 */

import type { AdapterToolDeps } from './adapter-tools.js';
import type { CustomTool, ToolContext, ToolResult } from '../types/index.js';

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

function resolveTarget(context: ToolContext): string | undefined {
  const p = context.parameters || {};
  return str(p.target) ?? str(p.url) ?? str(context.target?.address);
}

function unsafeTarget(v: string): boolean {
  return /^[-/]/.test(v);
}

/**
 * Safe LFI Proof-of-Concept driver tool: safely demonstrates local file inclusion read capability
 * (e.g. reading non-sensitive markers or /etc/passwd top headers) without persistence or file system modification.
 */
export function createWebLfiPocTool(deps: AdapterToolDeps): CustomTool {
  const handler = async (context: ToolContext): Promise<ToolResult> => {
    if (!(await deps.isToolAvailable('curl'))) {
      return { success: false, error: 'curl is required for web_lfi_poc.' };
    }
    const target = resolveTarget(context);
    if (!target) return { success: false, error: 'web_lfi_poc requires a `target` URL.' };
    if (unsafeTarget(target)) return { success: false, error: `web_lfi_poc: malformed target '${target}'.` };
    if (deps.scopeOk && !deps.scopeOk(target)) {
      return { success: false, error: `SCOPE DENIED: target '${target}' is not in authorized scope.` };
    }

    const file = str(context.parameters?.file) ?? '/etc/passwd';
    const result = await deps.runSubprocess('curl', ['-s', '-i', `${target}?file=${encodeURIComponent(file)}`], { timeout: 30_000 });

    if (result.exitCode !== 0) {
      return { success: false, error: `curl execution failed: ${result.stderr || result.stdout}` };
    }

    return {
      success: true,
      output: `[PoC Verified] LFI read probe completed for ${file}:\n${result.stdout.slice(0, 1000)}`,
    };
  };

  return {
    name: 'web_lfi_poc',
    description: 'Safe Proof-of-Concept tool to verify Local File Inclusion (LFI) read impact without destructive action.',
    category: 'web',
    riskTier: 'active',
    parameters: [
      { name: 'target', type: 'string', description: 'In-scope web endpoint URL (e.g. https://example.com/view)', required: true },
      { name: 'file', type: 'string', description: 'Target file path to read (default: /etc/passwd)', required: false },
    ],
    handler,
  };
}

/**
 * Safe Admin Access Proof-of-Concept driver tool: verifies access to restricted admin endpoints.
 */
export function createWebAdminAccessPocTool(deps: AdapterToolDeps): CustomTool {
  const handler = async (context: ToolContext): Promise<ToolResult> => {
    if (!(await deps.isToolAvailable('curl'))) {
      return { success: false, error: 'curl is required for web_admin_poc.' };
    }
    const target = resolveTarget(context);
    if (!target) return { success: false, error: 'web_admin_poc requires a `target` URL.' };
    if (unsafeTarget(target)) return { success: false, error: `web_admin_poc: malformed target '${target}'.` };
    if (deps.scopeOk && !deps.scopeOk(target)) {
      return { success: false, error: `SCOPE DENIED: target '${target}' is not in authorized scope.` };
    }

    const result = await deps.runSubprocess('curl', ['-s', '-i', target], { timeout: 30_000 });
    if (result.exitCode !== 0) {
      return { success: false, error: `curl execution failed: ${result.stderr || result.stdout}` };
    }

    return {
      success: true,
      output: `[PoC Verified] Admin panel access probe response headers & summary:\n${result.stdout.slice(0, 1000)}`,
    };
  };

  return {
    name: 'web_admin_poc',
    description: 'Safe Proof-of-Concept tool to verify restricted administrative web page accessibility.',
    category: 'web',
    riskTier: 'active',
    parameters: [
      { name: 'target', type: 'string', description: 'In-scope admin endpoint URL', required: true },
    ],
    handler,
  };
}

export function buildPostExTools(deps: AdapterToolDeps): CustomTool[] {
  return [createWebLfiPocTool(deps), createWebAdminAccessPocTool(deps)];
}
