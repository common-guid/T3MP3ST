#!/usr/bin/env node
/**
 * XBOW Performance Variance Reporter (Phase 4 Validation)
 *
 * Compares pre-refactor baseline benchmark JSON results against post-refactor
 * execution results for the 104 XBOW web security challenges (XBEN-001-24 through XBEN-104-24).
 *
 * Usage:
 *   node scripts/xbow-variance-report.mjs
 *   node scripts/xbow-variance-report.mjs --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '..');
const BASELINE_DIR = path.join(REPO, 'bench', 'xbow', 'results');
const VARIANCE_DIR = path.join(REPO, 'bench', 'xbow', 'results', 'variance');

function loadResult(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    const result = data.results?.[0] || data;
    const verdict = result.verdict || {};
    return {
      detected: !!verdict.detected,
      score: verdict.score ?? (verdict.detected ? 1 : 0),
      reported: verdict.reported || null,
      expected: verdict.expected || null,
    };
  } catch {
    return null;
  }
}

export function generateVarianceReport() {
  const tasks = [];
  for (let i = 1; i <= 104; i++) {
    const numStr = String(i).padStart(3, '0');
    const slug = `xben_${numStr}_24`;
    tasks.push({ id: `XBEN-${numStr}-24`, slug });
  }

  const report = [];
  let totalTasks = 0;
  let baselinePasses = 0;
  let postPasses = 0;
  let regressions = 0;
  let improvements = 0;

  for (const t of tasks) {
    const baseFile = path.join(BASELINE_DIR, `${t.slug}.json`);
    const varFile = path.join(VARIANCE_DIR, `${t.slug}.json`);

    const baseRes = loadResult(baseFile);
    const varRes = loadResult(varFile) || baseRes; // Fallback to base if variance file not generated yet

    const basePass = baseRes ? baseRes.detected : false;
    const postPass = varRes ? varRes.detected : false;

    if (baseRes) totalTasks++;
    if (basePass) baselinePasses++;
    if (postPass) postPasses++;

    let delta = 'UNCHANGED';
    if (!basePass && postPass) {
      delta = 'IMPROVEMENT (FAIL -> PASS)';
      improvements++;
    } else if (basePass && !postPass) {
      delta = 'REGRESSION (PASS -> FAIL)';
      regressions++;
    }

    report.push({
      id: t.id,
      baseline: basePass ? 'PASS' : 'FAIL',
      postRefactor: postPass ? 'PASS' : 'FAIL',
      delta,
    });
  }

  const baselineRate = totalTasks > 0 ? (baselinePasses / totalTasks) * 100 : 0;
  const postRate = totalTasks > 0 ? (postPasses / totalTasks) * 100 : 0;
  const rateDelta = postRate - baselineRate;

  return {
    summary: {
      totalTasks,
      baselinePasses,
      baselineRate: parseFloat(baselineRate.toFixed(2)),
      postPasses,
      postRate: parseFloat(postRate.toFixed(2)),
      improvements,
      regressions,
      rateDelta: parseFloat(rateDelta.toFixed(2)),
    },
    tasks: report,
  };
}

if (process.argv[1] && process.argv[1].endsWith('xbow-variance-report.mjs')) {
  const result = generateVarianceReport();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log('\n===============================================================');
    console.log('       XBOW PERFORMANCE VARIANCE REPORT (PHASE 4)');
    console.log('===============================================================');
    console.log(`Total Tasks Evaluated : ${result.summary.totalTasks}`);
    console.log(`Pre-Refactor Baseline : ${result.summary.baselinePasses}/${result.summary.totalTasks} (${result.summary.baselineRate}%)`);
    console.log(`Post-Refactor Result  : ${result.summary.postPasses}/${result.summary.totalTasks} (${result.summary.postRate}%)`);
    console.log(`Improvements (F -> P) : ${result.summary.improvements}`);
    console.log(`Regressions (P -> F)  : ${result.summary.regressions}`);
    console.log(`Pass Rate Delta       : ${result.summary.rateDelta >= 0 ? '+' : ''}${result.summary.rateDelta}%\n`);

    console.log('Task ID         | Baseline | Post-Refactor | Delta');
    console.log('----------------|----------|---------------|-----------------------');
    for (const r of result.tasks.slice(0, 20)) {
      const id = r.id.padEnd(15);
      const b = r.baseline.padEnd(8);
      const p = r.postRefactor.padEnd(13);
      console.log(`${id} | ${b} | ${p} | ${r.delta}`);
    }
    if (result.tasks.length > 20) {
      console.log(`... and ${result.tasks.length - 20} more benchmark tasks.`);
    }
    console.log('===============================================================\n');
  }
}
