// Pure summary of recent nginx JSON access-log lines (format `guidebook_json`, see
// docs/operations.md). No I/O here, so tests can feed it text directly.

export type LiveTraffic = {
  windowMinutes: number;
  from: string;
  to: string;
  lines: number;
  requests: number;
  /** Requests per minute, oldest first, `windowMinutes` entries. */
  perMinute: number[];
  classes: { key: string; requests: number }[];
  status: { ok: number; redirect: number; notFound: number; clientError: number; rateLimited: number; serverError: number };
  p95Ms: number | null;
  views: number;
  visitors: number;
  paths: { path: string; requests: number; crawler: number }[];
  viewedPages: { page: string; views: number }[];
  countries: { key: string; requests: number }[];
  /** True when the read tail starts after the window start, so older minutes are missing. */
  partial: boolean;
};

type Line = {
  timestamp?: string; method?: string; uri?: string; status?: number | string; request_time?: number | string;
  traffic_class?: string; country?: string; internal?: boolean | string; ev?: string; page?: string; vid_got?: string;
};

const MAX_PATH = 120;
const STATIC = /^\/(?:_next\/|uploads\/|favicon|icon|apple-touch|robots\.txt|sitemap|manifest|rum(?:\?|$))/;

/** Path without query string, trimmed for display. Undecodable or odd URIs are kept as-is (React escapes them). */
export function displayPath(uri: string): string {
  const path = uri.split('?')[0] || '/';
  return path.length > MAX_PATH ? path.slice(0, MAX_PATH) + '…' : path;
}

function top<T extends string>(counts: Map<T, number>, limit: number) {
  return [...counts].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, limit);
}
const bump = <K,>(map: Map<K, number>, key: K, by = 1) => map.set(key, (map.get(key) || 0) + by);

export function summarizeAccessLog(text: string, now: Date, windowMinutes = 60): LiveTraffic {
  const end = now.getTime();
  const start = end - windowMinutes * 60_000;
  const perMinute = new Array<number>(windowMinutes).fill(0);
  const classes = new Map<string, number>();
  const paths = new Map<string, { requests: number; crawler: number }>();
  const viewed = new Map<string, number>();
  const countries = new Map<string, number>();
  const visitors = new Set<string>();
  const times: number[] = [];
  const status = { ok: 0, redirect: 0, notFound: 0, clientError: 0, rateLimited: 0, serverError: 0 };
  let requests = 0, views = 0, lines = 0, earliest = Infinity;

  for (const raw of text.split('\n')) {
    if (!raw.startsWith('{')) continue;
    let row: Line;
    try { row = JSON.parse(raw); } catch { continue; }
    lines++;
    const at = Date.parse(row.timestamp || '');
    if (!Number.isFinite(at)) continue;
    if (at < earliest) earliest = at;
    if (at < start || at > end) continue;
    requests++;
    perMinute[Math.min(windowMinutes - 1, Math.floor((at - start) / 60_000))]++;
    const kind = row.traffic_class || 'unknown';
    bump(classes, kind);
    const code = Number(row.status);
    if (code === 429) status.rateLimited++;
    else if (code === 404) status.notFound++;
    else if (code >= 500) status.serverError++;
    else if (code >= 400) status.clientError++;
    else if (code >= 300 && code !== 304) status.redirect++;
    else status.ok++;
    const seconds = Number(row.request_time);
    if (Number.isFinite(seconds)) times.push(seconds * 1000);
    if (row.country) bump(countries, row.country);
    const uri = row.uri || '';
    const internal = row.internal === true || row.internal === 'true';
    if (row.method === 'POST' && uri.startsWith('/rum') && row.ev === 'v' && (code === 204 || code === 499) && kind === 'browser_or_other' && !internal) {
      views++;
      if (row.vid_got) visitors.add(row.vid_got);
      if (row.page) bump(viewed, displayPath(row.page));
    }
    if (row.method === 'GET' && !STATIC.test(uri)) {
      const entry = paths.get(displayPath(uri)) || { requests: 0, crawler: 0 };
      entry.requests++;
      if (kind.includes('crawler')) entry.crawler++;
      paths.set(displayPath(uri), entry);
    }
  }
  times.sort((a, b) => a - b);
  return {
    windowMinutes, from: new Date(start).toISOString(), to: now.toISOString(), lines, requests, perMinute,
    classes: top(classes, 10).map(([key, n]) => ({ key, requests: n })),
    status,
    p95Ms: times.length ? Math.round(times[Math.min(times.length - 1, Math.floor(times.length * 0.95))]) : null,
    views, visitors: visitors.size,
    paths: [...paths].sort((a, b) => b[1].requests - a[1].requests || a[0].localeCompare(b[0])).slice(0, 10).map(([path, v]) => ({ path, ...v })),
    viewedPages: top(viewed, 10).map(([page, n]) => ({ page, views: n })),
    countries: top(countries, 8).map(([key, n]) => ({ key, requests: n })),
    partial: lines > 0 && earliest > start,
  };
}
