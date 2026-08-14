export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export type PaginatedResponse<T> = {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
};

export function normalizePaginated<T>(
  payload: PaginatedResponse<T> | T[]
): PaginatedResponse<T> {
  if (Array.isArray(payload)) {
    return { data: payload, nextCursor: null, hasMore: false };
  }
  return {
    data: Array.isArray(payload.data) ? payload.data : [],
    nextCursor: payload.nextCursor ?? null,
    hasMore: Boolean(payload.hasMore),
  };
}
