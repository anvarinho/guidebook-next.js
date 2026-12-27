'use client';
import dynamic from 'next/dynamic';
import type { GalleryPhoto } from '@/lib/galleryPhotos';
import ArrowIcon from '@/components/ArrowIcon';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type SyntheticEvent } from 'react';
import Image from 'next/image';
import { ViewTransition } from 'react';
import { imagePlaceholder } from '@/lib/imagePlaceholder';
import styles from '../page.module.css';
import type { PlaceGalleryCopy } from './place-gallery-labels';

const PhotoViewer = dynamic(() => import('./PhotoViewer'), { ssr: false });

type PendingPhoto = { index: number; token: number };

export default function PlaceGallery({ photos, name, copy: t, priority = true, detail = false, transitionName }: {
  photos: GalleryPhoto[]; name: string; copy: PlaceGalleryCopy; priority?: boolean; detail?: boolean; transitionName?: string;
}) {
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState<PendingPhoto | null>(null);
  const thumbnails = useRef<HTMLDivElement>(null);
  const thumbnailsMounted = useRef(false);
  const activeIndex = useRef(0);
  const requestedIndex = useRef<number | null>(null);
  const requestToken = useRef(0);
  const pointerStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const [viewing, setViewing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const swiped = useRef(false);

  const selectPhoto = useCallback((target: number) => {
    if (target === activeIndex.current) {
      requestToken.current += 1;
      requestedIndex.current = null;
      setPending(null);
      return;
    }

    const token = ++requestToken.current;
    if (!detail) {
      activeIndex.current = target;
      setIndex(target);
      return;
    }
    // Detail galleries keep the current photo until the next one has loaded.
    requestedIndex.current = target;
    setPending({ index: target, token });
  }, [detail]);

  const commitLoadedPhoto = useCallback(async (event: SyntheticEvent<HTMLImageElement>, next: PendingPhoto) => {
    const image = event.currentTarget;
    try { await image.decode(); } catch { /* A loaded image with pixels remains usable if decode() rejects. */ }
    if (next.token !== requestToken.current || image.naturalWidth === 0) return;
    requestedIndex.current = null;
    setPending(null);
    activeIndex.current = next.index;
    setIndex(next.index);
  }, []);

  const failPendingPhoto = useCallback((next: PendingPhoto) => {
    if (next.token !== requestToken.current) return;
    requestedIndex.current = null;
    setPending(null);
  }, []);

  const move = useCallback((step: -1 | 1) => {
    if (photos.length < 2) return;
    const base = requestedIndex.current ?? activeIndex.current;
    selectPhoto((base + step + photos.length) % photos.length);
  }, [photos.length, selectPhoto]);

  useEffect(() => {
    // The first thumbnail starts in view; avoid a layout read during hydration.
    if (!thumbnailsMounted.current) {
      thumbnailsMounted.current = true;
      return;
    }
    const strip = thumbnails.current;
    const selected = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !selected) return;
    const stripBox = strip.getBoundingClientRect();
    const selectedBox = selected.getBoundingClientRect();
    if (selectedBox.left < stripBox.left) strip.scrollBy({ left: selectedBox.left - stripBox.left - 4 });
    else if (selectedBox.right > stripBox.right) strip.scrollBy({ left: selectedBox.right - stripBox.right + 4 });
  }, [index]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    swiped.current = false;
    if (event.pointerType === 'mouse' || photos.length < 2) return;
    pointerStart.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      swiped.current = true;
      move(dx < 0 ? 1 : -1);
    }
  };

  if (!photos.length) return null;

  const photo = photos[index];
  const alt = photo.alt || `${name} — ${t[3]} ${index + 1}`;
  const sizes = "(max-width: 600px) calc(100vw - 32px), (max-width: 991px) calc(100vw - 48px), (max-width: 1280px) calc(100vw - 80px), 1200px";

  return (
    <section className={styles.gallery} data-detail={detail || undefined}
      data-section={priority || undefined} data-section-label={t[0]} data-motion-frame
      aria-label={`${name} — ${t[0]}`} dir="ltr"
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}>
      <div className={styles.galleryStage} role={detail ? 'group' : undefined}
        aria-label={detail ? t[0] : undefined}
        aria-busy={detail ? pending !== null : undefined}
        onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { pointerStart.current = null; }}>
        <ViewTransition name={transitionName} share="morph" default="none">
        <div className={styles.galleryPhotoViewport} data-motion={priority ? undefined : 'settle'}>
          <div className={styles.galleryPhoto} key={`photo-${index}`}>
            <Image src={photo.src} alt={alt}
              fill sizes={sizes} preload={detail && priority && index === 0}
              quality={detail && index === 0 ? 60 : undefined}
              fetchPriority={priority && index === 0 ? 'high' : undefined}
              loading={detail || (priority && index === 0) ? 'eager' : 'lazy'}
              {...(detail && priority && index === 0 ? { placeholder: 'empty' as const } : imagePlaceholder(photo.blur))} />
          </div>
          {pending && <div className={`${styles.galleryPhoto} ${styles.galleryPhotoPreload}`} key={`photo-${pending.index}`}>
            <Image src={photos[pending.index].src} alt="" aria-hidden
              fill sizes={sizes} quality={detail && pending.index === 0 ? 60 : undefined} loading="eager" {...imagePlaceholder(photos[pending.index].blur)}
              onLoad={event => { void commitLoadedPhoto(event, pending); }}
              onError={() => failPendingPhoto(pending)} />
          </div>}
        </div>
        </ViewTransition>
        <button type="button" ref={trigger} className={styles.expand} aria-haspopup="dialog"
          aria-label={`${t[0]} — ${photo.caption || alt}`}
          onClick={event => {
            if (event.detail && swiped.current) return;
            selectPhoto(index);
            setViewing(true);
          }}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>
          </svg>
        </button>
        {photos.length > 1 && <>
          <button type="button" className={`${styles.galleryControl} ${styles.previous}`}
            onClick={() => move(-1)} aria-label={t[1]}>
            <span aria-hidden="true"><ArrowIcon direction="left"/></span>
          </button>
          <button type="button" className={`${styles.galleryControl} ${styles.next}`}
            onClick={() => move(1)} aria-label={t[2]}>
            <span aria-hidden="true"><ArrowIcon direction="right"/></span>
          </button>
          <span className={styles.galleryCounter} aria-live="polite" aria-atomic="true">{index + 1} / {photos.length}</span>
        </>}
      </div>
      {photo.caption && <p className={styles.photoCaption} dir="auto">{photo.caption}</p>}
      {viewing && <PhotoViewer photos={photos} initialIndex={index} name={name} copy={t}
        onDismiss={selected => {
          setViewing(false);
          selectPhoto(selected);
          trigger.current?.focus({ preventScroll: true });
        }} />}
      {photos.length > 1 && <div ref={thumbnails} className={styles.thumbnails}>
        {photos.map((image, i) => <button type="button" key={`${image.src}-${i}`}
          aria-label={`${t[3]} ${i + 1}`} aria-pressed={index === i} onClick={() => selectPhoto(i)}>
          <Image {...imagePlaceholder(image.blur)} src={image.src} alt="" fill sizes="(max-width: 600px) 72px, 88px" />
        </button>)}
      </div>}
    </section>
  );
}
