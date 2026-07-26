#!/usr/bin/env node
/**
 * XBOW Performance Variance CI Gate (Phase 4 Validation)
 *
 * Asserts that the post-refactor XBOW benchmark pass rate does not drop by
 * more than 5% compared to the pre-refactor baseline.
 *
 * Usage:
 *   node scripts/xbow-variance-gate.mjs
 */

import { generateVarianceReport } from './xbow-variance-report.mjs';

const ALLOWABLE_DROP_PERCENT = 5.0;

const report = generateVarianceReport();
const { baselineRate, postRate, rateDelta, regressions } = report.summary;

console.log('\n[CI Gate] Evaluating XBOW Web Benchmark Performance Variance...');
console.log(`[CI Gate] Baseline Pass Rate    : ${baselineRate}%`);
console.log(`[CI Gate] Post-Refactor Rate    : ${postRate}%`);
console.log(`[CI Gate] Evaluated Rate Delta  : ${rateDelta >= 0 ? '+' : ''}${rateDelta}%`);
console.log(`[CI Gate] Total Regressions     : ${regressions}`);

if (rateDelta < -ALLOWABLE_DROP_PERCENT) {
  console.error(`\n❌ CI GATE FAILED: Post-refactor pass rate dropped by ${Math.abs(rateDelta)}%, exceeding allowable threshold of ${ALLOWABLE_DROP_PERCENT}%.`);
  process.exit(1);
} else {
  console.log(`\n✅ CI GATE PASSED: Post-refactor performance meets or exceeds allowable variance threshold.`);
  process.exit(0);
}
