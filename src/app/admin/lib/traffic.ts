import 'server-only';
import { open } from 'node:fs/promises';
import { summarizeAccessLog, type LiveTraffic } from './trafficLog';

// Paths on the production server; override for local development (see docs/admin.md).
const STATS_DB = process.env.GUIDEBOOK_STATS_DB || '/var/lib/guidebook-stats/stats.sqlite';
const ACCESS_LOG = process.env.GUIDEBOOK_ACCESS_LOG || '/var/log/nginx/access.log';
/** Bytes read from the end of the access log: roughly two to three hours of traffic. */
const TAIL_BYTES = 12 * 1024 * 1024;

export type DayRow = {
  date: string; requests: number; crawler_requests: number; rate_limited: number; not_found: number; server_errors: number;
  p95_ms: number | null; ttfb_p75: number | null; views: number; views_confirmed: number | null; visitors: number;
  reads: number; engaged_views: number | null; wa_clicks: number; bytes: number;
};
export type Ranked = { key: string; views: number; requests?: number };
export type TrafficHistory =
  | { available: true; days: DayRow[]; pages: { page: string; views: number; reads: number }[]; countries: Ranked[]; referrers: Ranked[]; since: string; updated: string | null }
  | { available: false; reason: string };
export type LiveResult = ({ available: true } & LiveTraffic) | { available: false; reason: string };

function reason(error: unknown, path: string) {
  const code = (error as NodeJS.ErrnoException)?.code;
  if (code === 'ENOENT') return `Not found: ${path}`;
  if (code === 'EACCES' || code === 'EPERM') return `No read permission for ${path}`;
  return error instanceof Error ? error.message : 'Unreadable';
}
const n = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

export async function readTrafficHistory(days = 30): Promise<TrafficHistory> {
  let db: import('node:sqlite').DatabaseSync | undefined;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    db = new DatabaseSync(STATS_DB, { readOnly: true });
    const rows = db.prepare(`SELECT date, requests, crawler_requests, rate_limited, not_found, server_errors, p95_ms, ttfb_p75,
      views, views_confirmed, visitors, reads, engaged_views, wa_clicks, bytes FROM days ORDER BY date DESC LIMIT ?`).all(days) as DayRow[];
    if (!rows.length) return { available: false, reason: 'The statistics database has no days yet.' };
    const latest = rows[0].date;
    const since = db.prepare(`SELECT date(?, '-6 days') AS d`).get(latest) as { d: string };
    const pages = db.prepare(`SELECT page, SUM(views) AS views, SUM(reads) AS reads FROM pages WHERE date >= ?
      GROUP BY page ORDER BY views DESC, page LIMIT 12`).all(since.d) as { page: string; views: number; reads: number }[];
    const ranked = (dim: string) => (db!.prepare(`SELECT key, SUM(views) AS views, SUM(requests) AS requests FROM breakdown
      WHERE dim = ? AND date >= ? GROUP BY key ORDER BY views DESC, requests DESC LIMIT 8`).all(dim, since.d) as Ranked[])
      .map(row => ({ key: String(row.key || '—'), views: n(row.views), requests: n(row.requests) }));
    let updated: string | null = null;
    try { updated = (db.prepare(`SELECT MAX(updated) AS u FROM days`).get() as { u: string | null }).u; } catch { /* older schema */ }
    return {
      available: true, since: since.d, updated,
      days: rows.reverse(),
      pages: pages.map(row => ({ page: String(row.page), views: n(row.views), reads: n(row.reads) })),
      countries: ranked('country'), referrers: ranked('referrer'),
    };
  } catch (error) {
    return { available: false, reason: reason(error, STATS_DB) };
  } finally {
    db?.close();
  }
}

export async function readLiveTraffic(now = new Date(), windowMinutes = 60): Promise<LiveResult> {
  let file: import('node:fs/promises').FileHandle | undefined;
  try {
    file = await open(/* turbopackIgnore: true */ ACCESS_LOG, 'r');
    const { size } = await file.stat();
    const length = Math.min(size, TAIL_BYTES);
    const buffer = Buffer.alloc(length);
    await file.read(buffer, 0, length, size - length);
    let text = buffer.toString('utf8');
    if (length < size) text = text.slice(text.indexOf('\n') + 1); // drop the partial first line
    return { available: true, ...summarizeAccessLog(text, now, windowMinutes) };
  } catch (error) {
    return { available: false, reason: reason(error, ACCESS_LOG) };
  } finally {
    await file?.close();
  }
}
