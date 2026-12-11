const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Single source of truth for "today".
 * Supports ?today=YYYY-MM-DD override for deterministic tests and demos.
 */
export function getToday(override?: string | null): Date {
  let candidate = override ?? null;
  if (!candidate) {
    const loc = (globalThis as { location?: { search?: string } }).location;
    if (loc && typeof loc.search === 'string') {
      const params = new URLSearchParams(loc.search);
      candidate = params.get('today');
    }
  }
  if (candidate && ISO_DATE_RE.test(candidate)) {
    const [y, m, d] = candidate.split('-').map(Number);
    if (y !== undefined && m !== undefined && d !== undefined) {
      const parsed = new Date(Date.UTC(y, m - 1, d));
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
  }
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatDueRelative(dueInDays: number): string {
  if (dueInDays < 0) {
    const abs = Math.abs(dueInDays);
    return `Overdue by ${abs} ${abs === 1 ? 'day' : 'days'}`;
  }
  if (dueInDays === 0) {
    return 'Due today';
  }
  return `in ${dueInDays} ${dueInDays === 1 ? 'day' : 'days'}`;
}
