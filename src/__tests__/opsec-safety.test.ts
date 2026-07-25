import { describe, it, expect } from 'vitest';
import { OpsecController } from '../opsec/index.js';

describe('OpsecController Bug Bounty Safety & Rate Limiting', () => {
  it('enforces rate limits per domain', () => {
    const opsec = new OpsecController();
    const domain = 'example.com';

    for (let i = 0; i < 10; i++) {
      const res = opsec.checkRateLimit(domain);
      expect(res.allowed).toBe(true);
    }

    const exceeded = opsec.checkRateLimit(domain);
    expect(exceeded.allowed).toBe(false);
    expect(exceeded.remaining).toBe(0);
  });

  it('allows safe web payloads', () => {
    const opsec = new OpsecController();
    expect(opsec.evaluatePayload("' OR 1=1 --").safe).toBe(true);
    expect(opsec.evaluatePayload("<script>alert(1)</script>").safe).toBe(true);
  });

  it('blocks destructive SQL payloads (e.g. DROP TABLE, DELETE FROM)', () => {
    const opsec = new OpsecController();
    const res1 = opsec.evaluatePayload("1; DROP TABLE users; --");
    expect(res1.safe).toBe(false);
    expect(res1.reason).toMatch(/destructive SQL payload/);

    const res2 = opsec.evaluatePayload("DELETE FROM accounts");
    expect(res2.safe).toBe(false);
    expect(res2.reason).toMatch(/destructive SQL payload/);
  });

  it('blocks obfuscated (URL / Base64 / Hex) destructive payloads', () => {
    const opsec = new OpsecController();

    // Base64 encoded "DROP TABLE users;" -> "RFJPUCBUQUJMRSB1c2Vyczs="
    const b64Payload = "RFJPUCBUQUJMRSB1c2Vyczs=";
    const resB64 = opsec.evaluatePayload(b64Payload);
    expect(resB64.safe).toBe(false);

    // URL encoded "DELETE FROM users"
    const urlPayload = "%44%45%4C%45%54%45%20%46%52%4F%4D%20%75%73%65%72%73";
    const resUrl = opsec.evaluatePayload(urlPayload);
    expect(resUrl.safe).toBe(false);
  });

  it('blocks destructive OS file system payloads', () => {
    const opsec = new OpsecController();
    const res = opsec.evaluatePayload("rm -rf /");
    expect(res.safe).toBe(false);
    expect(res.reason).toMatch(/destructive OS payload/);
  });
});
