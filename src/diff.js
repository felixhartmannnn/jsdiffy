export function isPlainEqual(a, b) {
  if (a === b) {
    return true;
  }

  if (typeof a !== typeof b) {
    return false;
  }

  if (typeof a !== 'object' || a === null || b === null) {
    return false;
  }

  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) {
    return false;
  }

  for (const key of keysA) {
    if (!keysB.includes(key) || !isPlainEqual(a[key], b[key])) {
      return false;
    }
  }

  return true;
}

export function diffObjects(oldValue, newValue, state) {
  const changes = [];

  if (oldValue === newValue) {
    return changes;
  }

  if (typeof oldValue !== typeof newValue || Array.isArray(oldValue) !== Array.isArray(newValue)) {
    changes.push({
      type: newValue === undefined ? 'removed' : 'added',
      path: state.path || '$',
      value: newValue === undefined ? oldValue : newValue
    });
    return changes;
  }

  if (Array.isArray(oldValue) && Array.isArray(newValue)) {
    const maxLength = Math.max(oldValue.length, newValue.length);

    for (let index = 0; index < maxLength; index++) {
      const itemPath = `${state.path || '$'}[${index}]`;
      diffObjects(oldValue[index], newValue[index], { path: itemPath, ignoreTokens: state.ignoreTokens }).forEach((change) => changes.push(change));
    }

    return changes;
  }

  if (typeof oldValue !== 'object' || oldValue === null || typeof newValue !== 'object' || newValue === null) {
    changes.push({
      type: 'changed',
      path: state.path || '$',
      oldValue,
      newValue
    });
    return changes;
  }

  for (const key of Object.keys(oldValue)) {
    if (!(key in newValue)) {
      changes.push({
        type: 'removed',
        path: `${state.path || '$'}.${key}`,
        value: oldValue[key]
      });
    }
  }

  for (const key of Object.keys(newValue)) {
    if (!(key in oldValue)) {
      changes.push({
        type: 'added',
        path: `${state.path || '$'}.${key}`,
        value: newValue[key]
      });
    }
  }

  for (const key of Object.keys(oldValue)) {
    if (!(key in newValue)) {
      continue;
    }

    const childPath = `${state.path || '$'}.${key}`;
    const oldChild = oldValue[key];
    const newChild = newValue[key];

    if (shouldIgnore(state, key, oldChild, newChild)) {
      continue;
    }

    diffObjects(oldChild, newChild, { path: childPath, ignoreTokens: state.ignoreTokens }).forEach((change) => changes.push(change));
  }

  return changes;
}

export function buildDiffText(changes) {
  if (changes.length === 0) {
    return 'No differences found.';
  }

  const lines = ['jsdiffy patch', '---', '+++', ''];

  for (const change of changes) {
    const symbol = change.type === 'removed' ? '-' : change.type === 'added' ? '+' : '~';
    const value = typeof change.value === 'string' ? change.value : JSON.stringify(change.value);
    const label = change.oldValue !== undefined && change.newValue !== undefined
      ? `${change.path}: ${typeof change.oldValue === 'string' ? change.oldValue : JSON.stringify(change.oldValue)} -> ${typeof change.newValue === 'string' ? change.newValue : JSON.stringify(change.newValue)}`
      : `${change.path}: ${value}`;
    lines.push(`${symbol} ${label}`);
  }

  return lines.join('\n');
}

function shouldIgnore(state, key, oldValue, newValue) {
  const tokens = state.ignoreTokens;
  if (!tokens || tokens.size === 0) {
    return false;
  }

  if (tokens.has(key.toLowerCase())) {
    return true;
  }

  return isPlainEqual(oldValue, newValue);
}
