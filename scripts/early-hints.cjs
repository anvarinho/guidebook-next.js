// Loaded by the Next.js Node server before the first request. No framework patches.
const { channel } = require('node:diagnostics_channel');
const preloadFonts = require('../src/lib/preloadFonts.cjs');
const page = /^\/([a-z]{2,3})(?:\/(?:places|articles|regions|tours)(?:\/[a-z0-9_-]+)?)?$/;
const session = /(?:^|;\s*)(?:(?:__Secure-|__Host-)?(?:next-auth|authjs)\.|(?:token|userID|isAdmin)=)/i;

function onRequest({request, response}) {
  try {
    const h = request.headers;
    if (request.method !== 'GET' || h['sec-fetch-dest'] !== 'document' ||
        h['sec-fetch-mode'] !== 'navigate' || h.authorization || session.test(h.cookie || '') ||
        h.rsc || h['next-router-prefetch'] || h['next-router-segment-prefetch'] ||
        /prefetch/i.test(h.purpose || '') || /prefetch/i.test(h['sec-purpose'] || '') ||
        response.headersSent || response.destroyed) return;
    const match = page.exec(request.url.split('?',1)[0]);
    if (!match) return;
    const link = preloadFonts(match[1]).map(file =>
      `</fonts/${file}>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous`);
    if (link.length) response.writeEarlyHints({link});
  } catch {
    // A failed optional hint must never interrupt the final response.
  }
}

channel('http.server.request.start').subscribe(onRequest);
