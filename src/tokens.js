export function parseIgnoreTokens(raw) {
  if (typeof raw !== 'string') {
    return new Set();
  }

  return new Set(
    raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .map((item) => item.toLowerCase())
  );
}
