import { describe, it, expect } from 'vitest';
import { OPERATOR_SYSTEM_PROMPTS } from '../prompts/index.ts';
import { WORKER_SYSTEM_PROMPT, ORCHESTRATOR_DECOMPOSE_PROMPT } from '../orchestration/prompts.ts';
import type { OperatorArchetype } from '../types/index.ts';

describe('Web Bug Bounty Persona & Prompts Alignment', () => {
  const archetypes: OperatorArchetype[] = [
    'recon',
    'scanner',
    'exploiter',
    'infiltrator',
    'exfiltrator',
    'ghost',
    'coordinator',
    'analyst',
  ];

  it('aligns all operator system prompts with Web Application Bug Bounty Assistant persona', () => {
    for (const archetype of archetypes) {
      const prompt = OPERATOR_SYSTEM_PROMPTS[archetype];
      expect(prompt).toContain('Web Application Bug Bounty Assistant');
      expect(prompt).toMatch(/Web|web/);
    }
  });

  it('worker system prompt emphasizes web & API analysis', () => {
    expect(WORKER_SYSTEM_PROMPT).toContain('web API analysis assistant');
    expect(WORKER_SYSTEM_PROMPT).toContain('REST/GraphQL APIs');
  });

  it('orchestrator decompose prompt emphasizes web application source context', () => {
    const prompt = ORCHESTRATOR_DECOMPOSE_PROMPT('test objective', 'const route = "/api/v1";', '', 1, 5);
    expect(prompt).toContain('full web application source');
    expect(prompt).toContain('api_schema|routing_structure');
  });
});
