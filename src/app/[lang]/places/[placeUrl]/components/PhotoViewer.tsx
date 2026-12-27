'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import ArrowIcon from '@/components/ArrowIcon';
import type { GalleryPhoto } from '@/lib/galleryPhotos';
import type { PlaceGalleryCopy } from './place-gallery-labels';
import styles from '../page.module.css';

export default function PhotoViewer({ photos, initialIndex, name, copy, onDismiss }: {
  photos: GalleryPhoto[];
  initialIndex: number;
  name: string;
  copy: PlaceGalleryCopy;
  onDismiss: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const [failed, setFailed] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const photo = photos[index];
  const alt = photo.alt || `${name} — ${copy[3]} ${index + 1}`;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function move(step: number) {
    if (photos.length < 2) return;
    setFailed(false);
    setIndex(current => (current + step + photos.length) % photos.length);
  }

  return (
    <dialog ref={dialog} className={styles.viewer} aria-label={`${name} — ${copy[0]}`}
      onClose={event => {
        if (!event.currentTarget.open) onDismiss(index);
      }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}>
      {photo.blur && <div className={styles.ambient} style={{ backgroundImage: `url("${photo.blur}")` }} />}
      <header>
        <strong dir="auto">{name}</strong>
        <span aria-live="polite">{index + 1} <span>/</span> {photos.length}</span>
        <button type="button" aria-label={copy[4]} onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="m5 5 14 14M19 5 5 19" />
          </svg>
        </button>
      </header>
      <div className={styles.viewerStage}
        onTouchStart={event => {
          const touch = event.touches[0];
          start.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => { start.current = null; }}
        onTouchEnd={event => {
          const origin = start.current;
          start.current = null;
          if (!origin) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - origin.x;
          const dy = touch.clientY - origin.y;
          if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.25) move(dx < 0 ? 1 : -1);
        }}>
        {failed ? <p dir="auto" role="status">{alt}</p> :
          <Image key={index} src={photo.src} alt={alt} fill sizes="100vw" loading="eager"
            onError={() => setFailed(true)} />}
      </div>
      <div className={styles.viewerFooter}>
        {photo.caption && <p dir="auto" aria-live="polite">{photo.caption}</p>}
        {photos.length > 1 && <>
          <button type="button" className={`${styles.galleryControl} ${styles.previous}`}
            aria-label={copy[1]} onClick={() => move(-1)}><ArrowIcon direction="left" /></button>
          <button type="button" className={`${styles.galleryControl} ${styles.next}`}
            aria-label={copy[2]} onClick={() => move(1)}><ArrowIcon direction="right" /></button>
        </>}
      </div>
    </dialog>
  );
}
