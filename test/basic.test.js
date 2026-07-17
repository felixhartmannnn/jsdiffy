import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

import { loadValue, normalize } from '../src/normalize.js';
import { diffObjects, buildDiffText } from '../src/diff.js';
import { parseIgnoreTokens } from '../src/tokens.js';

describe('normalize', () => {
  it('passes through non-string primitives unchanged', () => {
    assert.strictEqual(normalize(42), 42);
    assert.strictEqual(normalize(null), null);
  });

  it('maps UUIDs to <UUID>', () => {
    assert.strictEqual(normalize('550e8400-e29b-41d4-a716-446655440000'), '<UUID>');
  });

  it('maps ISO-like timestamps to <TIMESTAMP>', () => {
    assert.strictEqual(normalize('2026-07-17T00:00:00Z'), '<TIMESTAMP>');
    assert.strictEqual(normalize('2026-07-17T00:00:00.123Z'), '<TIMESTAMP>');
  });

  it('maps http URLs to <URL>', () => {
    assert.strictEqual(normalize('https://example.com/users/1'), '<URL>');
  });

  it('passes through normal strings unchanged', () => {
    assert.strictEqual(normalize('Hello World!'), 'Hello World!');
  });

  it('normalizes nested objects recursively', () => {
    assert.deepEqual(normalize({ id: '550e8400-e29b-41d4-a716-446655440000', contacts: [{ url: 'https://example.com/a' }] }), {
      id: '<UUID>',
      contacts: [{ url: '<URL>' }]
    });
  });
});

describe('parseIgnoreTokens', () => {
  it('returns a normalized set', () => {
    assert.deepEqual(parseIgnoreTokens(' createdAt , UpdatedAt '), new Set(['createdat', 'updatedat']));
  });

  it('handles an empty string', () => {
    assert.deepEqual(parseIgnoreTokens(''), new Set());
  });
});

describe('diffObjects', () => {
  it('returns an added change for a new field', () => {
    const changes = diffObjects({ name: 'a' }, { name: 'a', active: true }, { path: '$', ignoreTokens: new Set() });
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].type, 'added');
    assert.strictEqual(changes[0].path, '$.active');
  });

  it('ignores specified keys', () => {
    const changes = diffObjects({ id: '1' }, { id: '2' }, { path: '$', ignoreTokens: new Set(['id']) });
    assert.strictEqual(changes.length, 0);
  });

  it('detects nested removals', () => {
    const changes = diffObjects({ meta: { page: 1 } }, { meta: {} }, { path: '$', ignoreTokens: new Set() });
    assert.strictEqual(changes.filter((change) => change.type === 'removed').length, 1);
  });
});

describe('buildDiffText', () => {
  it('renders unified-style patch', () => {
    const patch = buildDiffText([
      { type: 'removed', path: '$.name', value: 'old' },
      { type: 'added', path: '$.name', value: 'new' }
    ]);
    assert.ok(patch.includes('- $.name: old'));
    assert.ok(patch.includes('+ $.name: new'));
  });
});

function createTempJson(data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsdiffy-'));
  const file = path.join(dir, 'input.json');
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

describe('integration', () => {
  it('does not diff normalized timestamps and highlights id change', () => {
    const oldFile = createTempJson({ id: '1', updatedAt: '2026-07-17T12:00:00Z', title: 'A' });
    const newFile = createTempJson({ id: '2', updatedAt: '2026-07-18T12:00:00Z', title: 'A' });

    const changes = diffObjects(normalize(loadValue(oldFile)), normalize(loadValue(newFile)), { path: '$', ignoreTokens: new Set(['@', 'url', 'timestamp']) });

    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].path, '$.id');
    assert.strictEqual(changes[0].type, 'changed');
  });
});
