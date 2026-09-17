#!/usr/bin/env node
import { loadValue, normalize } from './normalize.js';
import { buildDiffText, diffObjects } from './diff.js';
import { parseIgnoreTokens } from './tokens.js';

export function showHelp() {
  process.stdout.write(`jsdiffy - JSON diff with normalized comparisons\n\nUsage:\n  jsdiffy diff <old> <new> [options]\n\nOptions:\n  --text-patch            Output a simple unified-style text patch\n  --ignore <tokens>       Comma-separated ignore tokens, e.g. --ignore createdAt,updatedAt\n  --help                  Show this help\n\nNotes:\n  Default normalization treats ID, URL, and timestamp-like values as equivalent.\n`);
}

export function run(argv) {
  const args = argv.slice(2);

  if (args.includes('--help') || args.length === 0) {
    showHelp();
    return 0;
  }

  if (args[0] !== 'diff') {
    process.stderr.write('Unknown command. Use: jsdiffy diff <old> <new> [options]\n');
    return 2;
  }

  const oldPath = args[1];
  const newPath = args[2];

  if (!oldPath || !newPath) {
    process.stderr.write('Missing file path. Usage: jsdiffy diff <old> <new>\n');
    return 2;
  }

  let ignoreTokens;
  const ignoreIndex = args.indexOf('--ignore');
  if (ignoreIndex !== -1) {
    const raw = args[ignoreIndex + 1];
    if (!raw) {
      process.stderr.write('--ignore requires a comma-separated token list.\n');
      return 2;
    }
    ignoreTokens = parseIgnoreTokens(raw);
  }

  const textPatch = args.includes('--text-patch');

  let oldObj;
  let newObj;

  try {
    oldObj = loadValue(oldPath);
    newObj = loadValue(newPath);
  } catch (error) {
    process.stderr.write(`Failed to load files: ${error.message}\n`);
    return 2;
  }

  const normalizedOld = normalize(oldObj);
  const normalizedNew = normalize(newObj);

  const changes = diffObjects(normalizedOld, normalizedNew, {
    path: '',
    ignoreTokens: ignoreTokens ?? new Set(['@', 'url', 'timestamp'])
  });

  if (changes.length === 0) {
    process.stdout.write('No differences found.\n');
    return 0;
  }

  if (textPatch) {
    process.stdout.write(buildDiffText(changes) + '\n');
    return 0;
  }

  for (const change of changes) {
    if (change.type === 'changed') {
      const oldValue = typeof change.oldValue === 'string' ? change.oldValue : JSON.stringify(change.oldValue);
      const newValue = typeof change.newValue === 'string' ? change.newValue : JSON.stringify(change.newValue);
      process.stdout.write(`~ ${change.path}: ${oldValue} -> ${newValue}\n`);
      continue;
    }

    const symbol = change.type === 'removed' ? '-' : '+';
    const value = typeof change.value === 'string' ? change.value : JSON.stringify(change.value);
    process.stdout.write(`${symbol} ${change.path}: ${value}\n`);
  }

  return 0;
}
