/** Tasks always read oldest-first: newly added tasks land at the bottom. */
const time = (value: unknown): number => {
  const t = value ? new Date(value as string | Date).getTime() : NaN;
  return Number.isFinite(t) ? t : 0;
};

export const compareOldestFirst = (
  a: { createdAt?: unknown; id?: string },
  b: { createdAt?: unknown; id?: string },
): number => time(a.createdAt) - time(b.createdAt) || String(a.id ?? '').localeCompare(String(b.id ?? ''));

export const sortOldestFirst = <T extends { createdAt?: unknown; id?: string }>(items: T[]): T[] =>
  [...items].sort(compareOldestFirst);
