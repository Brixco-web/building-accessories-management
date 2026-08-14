export function parseLimit(searchParams: URLSearchParams, defaultLimit = 50, max = 100): number {
  const raw = parseInt(searchParams.get('limit') || String(defaultLimit), 10);
  if (Number.isNaN(raw) || raw < 1) return defaultLimit;
  return Math.min(raw, max);
}

export function parseCursor(searchParams: URLSearchParams): string | undefined {
  const cursor = searchParams.get('cursor');
  return cursor && cursor.trim() ? cursor.trim() : undefined;
}
