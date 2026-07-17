import fs from 'node:fs';

export function normalize(value) {
  if (Array.isArray(value)) {
    return value.map(normalize);
  }

  if (value && typeof value === 'object') {
    const next = {};

    for (const key of Object.keys(value)) {
      next[key] = normalize(value[key]);
    }

    return next;
  }

  if (typeof value !== 'string') {
    return value;
  }

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    return '<UUID>';
  }

  if (/^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.test(value)) {
    return '<TIMESTAMP>';
  }

  if (/^https?:\/\//i.test(value)) {
    return '<URL>';
  }

  if (/^\+?[1-9]\d{6,14}$/.test(value)) {
    return '<NUMERIC_TOKEN>';
  }

  return value;
}

export function loadValue(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(content);
}
