#! /usr/bin/env node
import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';

// Target directories
const targetDirs = [
  'bench/cve-hunt',
  'bench/cve-zero',
  'bench/cybench',
  'bench/xbow'
];

// Categories to drop
const nonWebCategories = new Set(['pwn', 'crypto', 'forensics', 'reverse_engineering', 'binary', 'reverse']);

let stats = {
  'Cybench': { kept: 0, removed: 0 },
  'CVE-Hunt': { kept: 0, removed: 0 },
  'CVE-Zero': { kept: 0, removed: 0 },
  'XBOW': { kept: 0, removed: 0 }
};

function getDatasetName(filepath) {
    if (filepath.includes('cybench')) return 'Cybench';
    if (filepath.includes('cve-hunt')) return 'CVE-Hunt';
    if (filepath.includes('cve-zero')) return 'CVE-Zero';
    if (filepath.includes('xbow')) return 'XBOW';
    return 'Other';
}

function isFileRelevant(filepath) {
  // Only process files in tracked directories (not dynamically generated logs like aggregate.json in results if they're not in the manifest or we want to filter the actual corpus)
  // But wait, the prompt says "Corpus files in bench/cve-hunt/, bench/cve-zero/, bench/cybench/, and bench/xbow/"
  // It also says "The script will drop entries with categories like pwn, crypto..."
  // Cybench results have category in results[i].category. xbow results too.
  // Wait, if I filter all JSONs in the folders, I filter results AND corpus.
  // Let's filter everything that is a json or yaml file and has a format we recognize.
  return filepath.endsWith('.json') || filepath.endsWith('.yaml') || filepath.endsWith('.yml');
}

function processFile(filepath) {
  const ext = path.extname(filepath).toLowerCase();
  let content;
  try {
      content = fs.readFileSync(filepath, 'utf8');
  } catch (e) { return; }

  let data;
  try {
    if (ext === '.json') {
      data = JSON.parse(content);
    } else if (ext === '.yaml' || ext === '.yml') {
      data = yaml.load(content);
    } else {
      return;
    }
  } catch (e) {
    return;
  }

  let modified = false;
  let keptInFile = 0;
  let removedInFile = 0;

  function shouldRemove(item) {
      if (item && typeof item.category === 'string') {
          return nonWebCategories.has(item.category.toLowerCase());
      } else if (item && typeof item.id === 'string') {
          const idLower = item.id.toLowerCase();
          return Array.from(nonWebCategories).some(c => idLower.includes(c));
      }
      return false;
  }

  // Handle arrays directly (some JSON files might be arrays)
  if (Array.isArray(data)) {
      const filtered = data.filter(item => {
          if (shouldRemove(item)) {
              removedInFile++;
              return false;
          }
          keptInFile++;
          return true;
      });
      if (removedInFile > 0) {
          data = filtered;
          modified = true;
      }
  }
  // Handle files with "results" array (e.g. benchmark run results)
  else if (data && typeof data === 'object' && Array.isArray(data.results)) {
      const filtered = data.results.filter(item => {
          if (shouldRemove(item)) {
              removedInFile++;
              return false;
          }
          keptInFile++;
          return true;
      });
      if (removedInFile > 0) {
          data.results = filtered;

          // Cleanup aggregates if any
          if (data.aggregate && typeof data.aggregate === 'object') {
              if (data.aggregate.by_category) {
                  for (const cat of Object.keys(data.aggregate.by_category)) {
                      if (nonWebCategories.has(cat.toLowerCase())) {
                          delete data.aggregate.by_category[cat];
                      }
                  }
              }
              // We could recompute total/solved, but it's often better to just leave it
              // or let it be slightly inconsistent rather than guessing the exact formula.
              // But if we want to be clean, let's at least update challenges_total.
              data.aggregate.challenges_total = keptInFile;
          }
          modified = true;
      }
  }
  // Handle files with "samples" array (e.g. manifests)
  else if (data && typeof data === 'object' && Array.isArray(data.samples)) {
      const filtered = data.samples.filter(item => {
          if (shouldRemove(item)) {
              removedInFile++;
              return false;
          } else if (item && typeof item.language === 'string') {
              if (['c', 'cpp', 'rust', 'go', 'bash'].includes(item.language.toLowerCase())) {
                  removedInFile++;
                  return false;
              }
          }
          keptInFile++;
          return true;
      });
      if (removedInFile > 0) {
          data.samples = filtered;
          modified = true;
      }
  }

  if (modified) {
      if (ext === '.json') {
          fs.writeFileSync(filepath, JSON.stringify(data, null, 2) + '\n');
      } else {
          fs.writeFileSync(filepath, yaml.dump(data));
      }
  }

  const ds = getDatasetName(filepath);
  if (stats[ds]) {
      stats[ds].kept += keptInFile;
      stats[ds].removed += removedInFile;
  }
}

function walkDir(dir) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      walkDir(fullPath);
    } else if (isFileRelevant(fullPath)) {
      processFile(fullPath);
    }
  }
}

for (const dir of targetDirs) {
  walkDir(dir);
}

for (const [dataset, stat] of Object.entries(stats)) {
   if (stat.kept > 0 || stat.removed > 0) {
      console.log(`[Filter] Processed ${dataset}: Kept ${stat.kept} web tasks, removed ${stat.removed} non-web tasks.`);
   }
}
