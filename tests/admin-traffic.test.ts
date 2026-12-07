import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeAccessLog, displayPath } from '../src/app/admin/lib/trafficLog.ts';

const now = new Date('2026-12-07T13:00:00Z');
const line = (minutesAgo: number, fields: Record<string, unknown>) => JSON.stringify({
  timestamp: new Date(now.getTime() - minutesAgo * 60_000).toISOString().replace('Z', '+00:00'),
  method: 'GET', uri: '/en', status: 200, request_time: '0.010', traffic_class: 'browser_or_other', country: 'KG', internal: false, ...fields,
});

test('counts requests, status groups and minutes inside the window only', () => {
  const text = [
    line(90, { uri: '/old' }), // outside the window
    line(59.5, { uri: '/en/places/osh-city?x=1' }),
    line(30, { uri: '/en/places/osh-city', traffic_class: 'claimed_crawler', country: 'US' }),
    line(10, { status: 429 }), line(9, { status: 503, request_time: '2.5' }), line(8, { status: 404 }), line(7, { status: 301 }),
    'not json', '{"broken":',
  ].join('\n');
  const s = summarizeAccessLog(text, now, 60);
  assert.equal(s.requests, 6);
  assert.equal(s.perMinute.length, 60);
  assert.equal(s.perMinute.reduce((a, b) => a + b, 0), 6);
  assert.deepEqual(s.status, { ok: 2, redirect: 1, notFound: 1, clientError: 0, rateLimited: 1, serverError: 1 });
  assert.equal(s.p95Ms, 2500);
  assert.deepEqual(s.paths.find(p => p.path === '/en/places/osh-city'), { path: '/en/places/osh-city', requests: 2, crawler: 1 });
  assert.equal(s.partial, false, 'an older line proves the window is covered');
});

test('real page views are browser beacons that are not internal', () => {
  const beacon = { method: 'POST', uri: '/rum?p=/en&e=v', ev: 'v', status: 204, page: '/en/articles/getting-around-kyrgyzstan' };
  const text = [
    line(5, { ...beacon, vid_got: 'gb_vid=A' }), line(4, { ...beacon, vid_got: 'gb_vid=A' }), line(3, { ...beacon, vid_got: 'gb_vid=B', status: 499 }),
    line(3, { ...beacon, internal: true }), line(2, { ...beacon, traffic_class: 'claimed_crawler' }), line(2, { ...beacon, ev: 'l' }), line(1, { ...beacon, status: 429 }),
  ].join('\n');
  const s = summarizeAccessLog(text, now, 60);
  assert.equal(s.views, 3);
  assert.equal(s.visitors, 2);
  assert.deepEqual(s.viewedPages, [{ page: '/en/articles/getting-around-kyrgyzstan', views: 3 }]);
  assert.equal(s.paths.length, 0, 'beacons are not page requests');
  assert.equal(s.partial, true, 'no line older than the window start');
});

test('static assets are left out of page rankings and long paths are shortened', () => {
  const s = summarizeAccessLog([line(1, { uri: '/_next/static/a.js' }), line(1, { uri: '/uploads/x.webp' })].join('\n'), now);
  assert.equal(s.requests, 2);
  assert.equal(s.paths.length, 0);
  assert.equal(displayPath('/a'.repeat(100)).length, 121);
  assert.equal(displayPath('?q'), '/');
});
