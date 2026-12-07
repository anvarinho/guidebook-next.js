import type { ReactNode } from 'react';
import type { DayRow, LiveResult, TrafficHistory } from '../lib/traffic';

const fmt = (value: number | null | undefined, digits = 0) =>
  value === null || value === undefined || !Number.isFinite(value) ? '—' : value.toLocaleString('en', { maximumFractionDigits: digits });
const pct = (part: number, whole: number) => (whole ? (part / whole) * 100 : null);
const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const time = (iso: string) => new Date(iso).toISOString().slice(11, 16);
const CLASS_LABELS: Record<string, string> = {
  browser_or_other: 'Browsers and unclassified', claimed_crawler: 'Declared crawlers', likely_bot: 'Likely bots',
  internal: 'Internal', unknown: 'Unknown',
};

function Title({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return <div className="panel-title"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>{children}</div>;
}

function Tile({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'warn' }) {
  return <div className={'traffic-tile' + (tone ? ' ' + tone : '')}><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}

/** Single-series bar chart. Each bar has a native tooltip; the same numbers are in the table below it. */
function Bars({ values, label, height = 140 }: { values: { key: string; value: number; tip: string }[]; label: string; height?: number }) {
  const max = Math.max(1, ...values.map(v => v.value));
  const width = 600, gap = 2, bar = (width - gap * (values.length - 1)) / Math.max(1, values.length);
  return <figure className="traffic-chart">
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={label}>
      {[0.5, 1].map(f => <line key={f} x1="0" x2={width} y1={height - f * (height - 4)} y2={height - f * (height - 4)} className="grid" />)}
      {values.map((v, i) => {
        const h = v.value ? Math.max(2, (v.value / max) * (height - 4)) : 0;
        return <g key={v.key}>
          <rect className="hit" x={i * (bar + gap)} y="0" width={bar + gap} height={height}><title>{v.tip}</title></rect>
          {h > 0 && <rect className="bar" x={i * (bar + gap)} y={height - h} width={bar} height={h} rx={Math.min(2, bar / 2)}><title>{v.tip}</title></rect>}
        </g>;
      })}
    </svg>
    <figcaption><span>{values[0]?.key}</span><span>max {fmt(max)}</span><span>{values.at(-1)?.key}</span></figcaption>
  </figure>;
}

function Ranking({ rows, unit, empty }: { rows: { label: string; value: number; extra?: string }[]; unit: string; empty: string }) {
  if (!rows.length) return <p className="muted small">{empty}</p>;
  const max = Math.max(1, ...rows.map(r => r.value));
  return <ol className="traffic-ranking">{rows.map(row => <li key={row.label}>
    <div><span className="label" title={row.label}>{row.label}</span><span className="value">{fmt(row.value)} <small>{unit}</small></span></div>
    <span className="coverage-track"><i style={{ width: `${(row.value / max) * 100}%` }} /></span>
    {row.extra && <small className="extra">{row.extra}</small>}
  </li>)}</ol>;
}

function Unavailable({ what, reason }: { what: string; reason: string }) {
  return <div className="empty"><p><strong>{what} is unavailable.</strong></p><p className="muted small">{reason}. On the server the frontend user needs read access; see docs/admin.md.</p></div>;
}

function Live({ live }: { live: LiveResult }) {
  if (!live.available) return <section className="panel"><Title eyebrow="nginx access log" title="Last 60 minutes" /><Unavailable what="The live request summary" reason={live.reason} /></section>;
  const errors = live.status.serverError;
  const crawler = live.classes.filter(c => c.key.includes('crawler') || c.key.includes('bot')).reduce((s, c) => s + c.requests, 0);
  const start = Date.parse(live.from);
  return <section className="panel">
    <Title eyebrow="nginx access log · live" title="Last 60 minutes"><span className="badge neutral">{time(live.from)}–{time(live.to)} UTC</span></Title>
    {live.partial && <p className="metric-note">The log was rotated or is short: minutes before the oldest line are missing.</p>}
    <div className="traffic-tiles">
      <Tile label="Requests" value={fmt(live.requests)} note={`${fmt(live.requests / live.windowMinutes, 1)} per minute`} />
      <Tile label="Real page views" value={fmt(live.views)} note={`${fmt(live.visitors)} visitors with a cookie`} />
      <Tile label="Crawlers and bots" value={fmt(pct(crawler, live.requests), 1) + '%'} note={`${fmt(crawler)} requests`} />
      <Tile label="Server errors (5xx)" value={fmt(errors)} tone={errors ? 'warn' : undefined} />
      <Tile label="Rate limited (429)" value={fmt(live.status.rateLimited)} />
      <Tile label="p95 response" value={live.p95Ms === null ? '—' : fmt(live.p95Ms) + ' ms'} />
    </div>
    <h3 className="chart-title">Requests per minute</h3>
    <Bars label="Requests per minute over the last 60 minutes" values={live.perMinute.map((v, i) => {
      const at = new Date(start + i * 60_000).toISOString().slice(11, 16);
      return { key: at, value: v, tip: `${at} UTC: ${fmt(v)} requests` };
    })} />
    <div className="traffic-columns">
      <div><h3>Most requested pages</h3><Ranking empty="No page requests in this window." unit="req." rows={live.paths.map(p => ({ label: p.path, value: p.requests, extra: p.crawler ? `${fmt(pct(p.crawler, p.requests))}% crawlers` : undefined }))} /></div>
      <div><h3>Pages real visitors viewed</h3><Ranking empty="No real-user page views in this window." unit="views" rows={live.viewedPages.map(p => ({ label: p.page, value: p.views }))} /></div>
      <div><h3>Traffic class</h3><Ranking empty="—" unit="req." rows={live.classes.map(c => ({ label: CLASS_LABELS[c.key] || c.key, value: c.requests }))} /></div>
      <div><h3>Countries (all requests)</h3><Ranking empty="—" unit="req." rows={live.countries.map(c => ({ label: c.key, value: c.requests }))} /></div>
    </div>
    <p className="metric-note">Read from the end of the current access log on each page load. Real page views are beacons from browsers (not crawlers, not internal visits). Status: {fmt(live.status.ok)} OK, {fmt(live.status.redirect)} redirects, {fmt(live.status.notFound)} not found, {fmt(live.status.clientError)} other 4xx.</p>
  </section>;
}

function History({ history }: { history: TrafficHistory }) {
  if (!history.available) return <section className="panel"><Title eyebrow="stats.sqlite" title="Daily history" /><Unavailable what="The statistics database" reason={history.reason} /></section>;
  const days = history.days;
  const last = days.at(-1)!, prev = days.at(-2);
  const delta = (key: keyof DayRow) => {
    if (!prev) return undefined;
    const a = Number(last[key]), b = Number(prev[key]);
    if (!b) return undefined;
    const d = ((a - b) / b) * 100;
    return `${d >= 0 ? '+' : ''}${fmt(d)}% vs ${day(prev.date)}`;
  };
  return <>
    <section className="panel">
      <Title eyebrow="stats.sqlite · nightly" title={`Latest complete day: ${day(last.date)}`}>{history.updated && <span className="badge neutral">Built {history.updated.slice(0, 16).replace('T', ' ')}</span>}</Title>
      <div className="traffic-tiles">
        <Tile label="Real page views" value={fmt(last.views)} note={delta('views')} />
        <Tile label="Visitors" value={fmt(last.visitors)} note={delta('visitors')} />
        <Tile label="Reads" value={fmt(last.reads)} note="scrolled ≥ 70% and ≥ 20 s" />
        <Tile label="Requests" value={fmt(last.requests)} note={`${fmt(pct(last.crawler_requests, last.requests), 1)}% crawlers`} />
        <Tile label="Server errors (5xx)" value={fmt(last.server_errors)} tone={last.server_errors ? 'warn' : undefined} note={`${fmt(last.rate_limited)} rate limited`} />
        <Tile label="TTFB p75 (real users)" value={last.ttfb_p75 ? fmt(last.ttfb_p75) + ' ms' : '—'} note={last.p95_ms ? `server p95 ${fmt(last.p95_ms)} ms` : undefined} />
      </div>
      <div className="traffic-columns two">
        <div><h3 className="chart-title">Real page views per day</h3>
          <Bars label={`Real page views per day, ${days.length} days`} values={days.map(d => ({ key: day(d.date), value: d.views, tip: `${day(d.date)}: ${fmt(d.views)} views, ${fmt(d.visitors)} visitors, ${fmt(d.reads)} reads` }))} /></div>
        <div><h3 className="chart-title">Requests per day</h3>
          <Bars label={`All requests per day, ${days.length} days`} values={days.map(d => ({ key: day(d.date), value: d.requests, tip: `${day(d.date)}: ${fmt(d.requests)} requests, ${fmt(pct(d.crawler_requests, d.requests), 1)}% crawlers` }))} /></div>
      </div>
      <details className="data-details"><summary>Show the numbers as a table</summary>
        <div className="table-scroll" role="region" aria-label="Daily traffic" tabIndex={0}><table>
          <thead><tr><th scope="col">Day (UTC)</th><th scope="col">Views</th><th scope="col">Visitors</th><th scope="col">Reads</th><th scope="col">Requests</th><th scope="col">Crawlers</th><th scope="col">5xx</th><th scope="col">429</th><th scope="col">404</th><th scope="col">TTFB p75</th><th scope="col">GB</th></tr></thead>
          <tbody>{[...days].reverse().map(d => <tr key={d.date}><th scope="row">{d.date}</th><td>{fmt(d.views)}</td><td>{fmt(d.visitors)}</td><td>{fmt(d.reads)}</td><td>{fmt(d.requests)}</td><td>{fmt(pct(d.crawler_requests, d.requests), 1)}%</td><td>{fmt(d.server_errors)}</td><td>{fmt(d.rate_limited)}</td><td>{fmt(d.not_found)}</td><td>{d.ttfb_p75 ? fmt(d.ttfb_p75) + ' ms' : '—'}</td><td>{fmt(d.bytes / 1e9, 2)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </section>
    <section className="panel">
      <Title eyebrow={`Last 7 complete days · since ${day(history.since)}`} title="Where readers go and come from" />
      <div className="traffic-columns">
        <div><h3>Top pages</h3><Ranking empty="No page views recorded." unit="views" rows={history.pages.map(p => ({ label: p.page, value: p.views, extra: p.reads ? `${fmt(p.reads)} reads` : undefined }))} /></div>
        <div><h3>Countries</h3><Ranking empty="No country data." unit="views" rows={history.countries.map(c => ({ label: c.key, value: c.views }))} /></div>
        <div><h3>Referrers</h3><Ranking empty="No referrer data." unit="views" rows={history.referrers.map(c => ({ label: c.key, value: c.views }))} /></div>
      </div>
      <p className="metric-note">From the nightly statistics database built from the nginx logs (scripts/traffic-stats.mjs). Days are UTC and only complete days are stored, so today appears tomorrow.</p>
    </section>
  </>;
}

export default function TrafficDashboard({ history, live }: { history: TrafficHistory; live: LiveResult }) {
  return <div className="overview traffic">
    <div className="page-heading"><div><p className="eyebrow">Site traffic</p><h1>Requests and readers</h1><p className="muted">Live requests from the nginx access log, and daily history from the statistics database.</p></div></div>
    <Live live={live} />
    <History history={history} />
  </div>;
}
