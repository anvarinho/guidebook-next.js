import 'server-only';
import { cache } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import type { z } from 'zod';
import { contentLocale } from './i18n.config';
import { ContentQueueError, contentRequestPool } from './contentRequestPool';


function recordContext(value: unknown, issuePath: PropertyKey[]) {
  const issueIndex = issuePath.find((part): part is number => typeof part === 'number');
  let record: unknown;
  let itemIndex: number | undefined;

  if (Array.isArray(value)) {
    itemIndex = issueIndex;
    record = itemIndex === undefined ? undefined : value[itemIndex];
  } else if (typeof value === 'object' && value !== null) {
    const root = value as Record<string, unknown>;
    const listKey = ['places', 'tours', 'articles'].find(key => Array.isArray(root[key]));
    if (listKey && issueIndex !== undefined) {
      itemIndex = issueIndex;
      record = (root[listKey] as unknown[])[itemIndex];
    } else {
      record = value;
    }
  }

  if (typeof record !== 'object' || record === null) return itemIndex === undefined ? {} : { itemIndex };
  const fields = record as Record<string, unknown>;
  return {
    ...(itemIndex === undefined ? {} : { itemIndex }),
    ...(typeof fields._id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(fields._id)
      ? { recordId: fields._id } : {}),
    ...(typeof fields.url === 'string' && /^[\p{L}\p{N}._~-]{1,300}$/u.test(fields.url)
      ? { recordUrl: fields.url } : {}),
  };
}

function contentRequestContext(path: string, query: string, requestId: string) {
  return {
    requestId,
    route: `/api/${path}`,
    endpoint: `/api/${path}`,
    locale: new URLSearchParams(query).get('lang') ?? 'en',
  };
}

export class ContentApiError extends Error {
  constructor(message: string, readonly requestId: string, readonly errorCode: string) {
    super(message);
    this.name = 'ContentApiError';
  }
}

// Process-local ids for correlating log lines; no crypto or clock reads.
let logSequence = 0;
const logInstance = (typeof process.pid === 'number' ? process.pid : 0).toString(36);
function nextLogId() { return `content-${logInstance}-${(++logSequence).toString(36)}`; }

type ContentProfile = 'content' | 'sitemap';
type CachedContent = { missing: true } | { missing: false; value: unknown };

// Cache tags let admin saves expire exactly the content they changed:
// "content", "content:places" and "content:places:bishkek-city" for /api/places/bishkek-city.
function contentTags(path: string, query: string): string[] {
  const [kind, slug] = path.replace(/\/$/, '').split('/');
  const tags = ['content', `content:${kind}`];
  const lang = new URLSearchParams(query).get('lang') || 'en';
  const key = slug && !['home','more','region'].includes(slug)
    ? 'content:'+kind+':'+decodeURIComponent(slug) : 'list:'+kind;
  tags.push(key, key+':'+lang);
  return tags;
}

// Cache Components: the response JSON lives in the 'use cache' store. Only primitives are
// cache-key arguments; schema validation and request-scoped logging stay outside the cache.
// Failures throw and are never cached. The thrown message carries the error code, because
// errors crossing a cache boundary are not guaranteed to keep their class.
async function fetchContentJson(url: string, allowMissing: boolean, profile: ContentProfile, tags: string[]): Promise<CachedContent> {
  'use cache';
  if (profile === 'sitemap') cacheLife('sitemap');
  else if (tags.includes('list:places') || tags.includes('list:articles')) cacheLife('catalog');
  else cacheLife('content');
  cacheTag(...tags);
  const configuredTimeout = Number(process.env.CONTENT_API_TIMEOUT_MS || 10000);
  const timeout = Number.isInteger(configuredTimeout) && configuredTimeout > 0 && configuredTimeout <= 60000
    ? configuredTimeout : 10000;
  // The API allows 300 requests a minute per client IP and answers 429 with Retry-After. A
  // build sends every request from this host, so it waits out the window; at runtime a
  // visitor's render retries once, briefly, and otherwise fails as before.
  const building = process.env.NEXT_PHASE === 'phase-production-build';
  for (let attempt = 0; ; attempt++) {
    const signal = AbortSignal.timeout(timeout);
    let retryAfterMs = 0;
    try {
      // Coalesce concurrent cache misses for the same URL.
      return await contentRequestPool.run(JSON.stringify([url, allowMissing]), async (): Promise<CachedContent> => {
        const response = await fetch(url, { signal });
        if (allowMissing && response.status === 404) return { missing: true };
        if (response.status === 429) {
          const seconds = Number(response.headers.get('retry-after'));
          retryAfterMs = Math.min(Number.isFinite(seconds) && seconds > 0 ? seconds : 1, 60) * 1000;
        }
        if (!response.ok) throw new Error(`content_api:upstream_http_${response.status}:${response.status}`);
        return { missing: false, value: await response.json() };
      });
    } catch (error) {
      const retry = retryAfterMs > 0 && (building ? attempt < 5 : attempt < 1);
      if (retry) {
        // Wait outside the request pool, so queued requests are not starved meanwhile.
        await new Promise(resolve => setTimeout(resolve, building ? retryAfterMs : 1000));
        continue;
      }
      if (error instanceof Error && error.message.startsWith('content_api:')) throw error;
      if (error instanceof ContentQueueError) throw new Error('content_api:content_queue_busy:503');
      throw new Error(`content_api:${signal.aborted ? 'upstream_timeout' : 'upstream_network_or_json_error'}:503`);
    }
  }
}

const failureMessages: Record<string, string> = {
  content_queue_busy: 'Content API is busy; retry shortly',
  upstream_timeout: 'Content API request timed out',
  upstream_network_or_json_error: 'Content API request failed',
};

// React cache dedupes calls within one render, including calls made by metadata.
const requestContent = cache(async (path: string, query: string, schema: z.ZodType, allowMissing: boolean, profile: ContentProfile, suppliedRequestId?: string) => {
  // Ids are only needed when something is logged. Not randomUUID(): Cache Components rejects
  // crypto during prerendering, which would hide the real error behind a prerender error.
  let requestId = suppliedRequestId;
  const context = () => contentRequestContext(path, query, requestId ??= nextLogId());
  const configured = process.env.CONTENT_API_URL;
  if (!configured) {
    console.error(JSON.stringify({ event: 'content_api_failure', ...context(), status: 503, errorCode: 'content_api_url_missing' }));
    throw new ContentApiError('CONTENT_API_URL must be configured', requestId!, 'content_api_url_missing');
  }
  let base: URL;
  try { base = new URL(configured); } catch {
    console.error(JSON.stringify({ event: 'content_api_failure', ...context(), status: 503, errorCode: 'content_api_url_invalid' }));
    throw new ContentApiError('Invalid CONTENT_API_URL configuration', requestId!, 'content_api_url_invalid');
  }
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    console.error(JSON.stringify({ event: 'content_api_failure', ...context(), status: 503, errorCode: 'content_api_url_invalid' }));
    throw new ContentApiError('Invalid CONTENT_API_URL configuration', requestId!, 'content_api_url_invalid');
  }
  const url = `${base.href.replace(/\/$/, '')}/api/${path}${query ? `?${query}` : ''}`;
  let cached: CachedContent;
  try {
    cached = await fetchContentJson(url, allowMissing, profile, contentTags(path, query));
  } catch (error) {
    const match = error instanceof Error ? /^content_api:([a-z0-9_]+):(\d{3})$/.exec(error.message) : null;
    if (!match) throw error; // Framework control flow (prerender aborts) must pass through untouched.
    const [, errorCode, status] = match;
    // Never include backend URLs, response bodies, or credentials in errors.
    console.error(JSON.stringify({ event: 'content_api_failure', ...context(), status: Number(status), errorCode }));
    throw new ContentApiError(failureMessages[errorCode] ?? `Content API returned HTTP ${status}`, requestId!, errorCode);
  }
  if (cached.missing) return undefined;
  const value = cached.value;
  const result = schema.safeParse(value);
  if (!result.success) {
    const issues = result.error.issues;
    // Log schema paths and safe record identifiers only, never response values.
    console.error(JSON.stringify({
      event: 'content_api_schema_mismatch',
      ...context(),
      status: 503,
      errorCode: 'invalid_content_response',
      issues: issues.slice(0, 20).map(issue => ({
        path: issue.path.map(String).join('.') || '<root>',
        field: issue.path.map(String).join('.') || '<root>',
        code: issue.code,
        ...recordContext(value, issue.path),
      })),
      omittedIssueCount: Math.max(0, issues.length - 20),
    }));
    throw new ContentApiError('Invalid content response from API', requestId!, 'invalid_content_response');
  }
  return result.data;
});

export type ContentRequestContext = { requestId: string };
export function getContent<T>(path: string, schema: z.ZodType<T>, params?: Record<string, string>): Promise<T>;
export function getContent<T>(path: string, schema: z.ZodType<T>, params: Record<string, string>, allowMissing: true): Promise<T | undefined>;
export function getContent<T>(path: string, schema: z.ZodType<T>, params: Record<string, string>, allowMissing: false, context?: ContentRequestContext): Promise<T>;
export function getContent<T>(path: string, schema: z.ZodType<T>, params: Record<string, string>, allowMissing: boolean, context: ContentRequestContext): Promise<T | undefined>;
export async function getContent<T>(
  path: string,
  schema: z.ZodType<T>,
  params: Record<string, string> = {},
  allowMissing = false,
  context?: ContentRequestContext,
): Promise<T | undefined> {
  const query = new URLSearchParams(params.lang ? { ...params, lang: contentLocale(params.lang) } : params).toString();
  return requestContent(path, query, schema, allowMissing, 'content', context?.requestId) as Promise<T | undefined>;
}

// Sitemap fetches must not lower the whole sitemap's hourly revalidation to
// the 60-second policy used for visible content pages.
export function getSitemapContent<T>(path: string, schema: z.ZodType<T>, params: Record<string, string> = {}): Promise<T> {
  const query = new URLSearchParams(params.lang ? { ...params, lang: contentLocale(params.lang) } : params).toString();
  return requestContent(path, query, schema, false, 'sitemap') as Promise<T>;
}
