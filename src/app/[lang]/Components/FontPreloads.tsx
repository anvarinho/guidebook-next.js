'use client';

import { preload } from 'react-dom';
import preloadFonts from '@/lib/preloadFonts.cjs';
import type { Locale } from '@/lib/i18n.config';

/** Discover body/heading fonts in the initial response, before CSS downloads. */
export default function FontPreloads({ lang }: { lang: Locale }) {
  const fonts = preloadFonts(lang);
  for (const font of fonts) preload(`/fonts/${font}`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return null;
}
