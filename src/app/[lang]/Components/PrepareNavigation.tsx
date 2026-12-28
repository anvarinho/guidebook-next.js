'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

type Prepared = { href: string; commit: { push(): void } };

/**
 * Next 16.5 `router.experimental_prepare()`: on a mouse press over a content card, start the
 * card's navigation, then commit it on the click that follows (~100 ms later), so the request
 * runs during the press. Touch is skipped: a touch press usually starts a scroll, not a tap, so a touch alone should not fetch a route.
 */
export default function PrepareNavigation() {
  const router = useRouter();

  useEffect(() => {
    if (!router.experimental_prepare) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType ?? '')) return;
    const prepare = router.experimental_prepare.bind(router);
    let prepared: Prepared | null = null;

    const cardLink = (target: EventTarget | null) => {
      const link = (target as Element | null)?.closest?.<HTMLAnchorElement>('a[data-tilt][href]');
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return null;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return null;
      return url.pathname + url.search + url.hash;
    };
    const plain = (event: MouseEvent) =>
      event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

    const onPointerDown = (event: PointerEvent) => {
      prepared = null;
      if (event.pointerType !== 'mouse' || !plain(event)) return;
      const href = cardLink(event.target);
      if (href) prepared = { href, commit: prepare(href) };
    };
    const onClick = (event: MouseEvent) => {
      const current = prepared;
      prepared = null;
      if (!current || !plain(event) || cardLink(event.target) !== current.href) return;
      // Capture phase on document runs before React's root listener, so Link's own navigation
      // never starts; other document listeners (the route loader) still run.
      event.preventDefault();
      event.stopPropagation();
      current.commit.push();
    };
    // A press dragged off the card (or cancelled) never clicks; drop it so it can't commit later.
    const onCancel = () => { prepared = null; };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointercancel', onCancel, true);
    document.addEventListener('dragstart', onCancel, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointercancel', onCancel, true);
      document.removeEventListener('dragstart', onCancel, true);
    };
  }, [router]);

  return null;
}
