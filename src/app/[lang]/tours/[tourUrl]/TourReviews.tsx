'use client';
import { reviewSchema } from '@/lib/tourReviewSchema';
import JsonLd from '@/components/JsonLd';
import { useEffect, useState } from 'react';
import { logoutTraveler, readReviews, submitReview } from './reviewActions';
import styles from './page.module.css';

type Page = NonNullable<Awaited<ReturnType<typeof readReviews>>>;
const messages = {
  pending: 'Thank you. Your review is awaiting approval.',
  duplicate: 'You have already submitted a review for this tour.',
  expired: 'Please sign in again to continue.',
  error: 'Couldn’t save your review. Check your details and try again.',
};

export default function TourReviews({ id, path, url, title }: { id: string; path: string; url:string; title:string }) {
  const [page, setPage] = useState<Page | null>();
  const [status, setStatus] = useState<keyof typeof messages>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    readReviews(id, 0).then(data => { if (active) setPage(data); })
      .catch(() => { if (active) setPage(null); });
    return () => { active = false; };
  }, [id]);

  async function loadMore() {
    if (!page) return;
    setBusy(true);
    try {
      const next = await readReviews(id, page.items.length);
      setFailed(!next);
      if (next) setPage({ ...next, items: [...page.items, ...next.items] });
    } catch { setFailed(true); } finally { setBusy(false); }
  }

  const schema = page && reviewSchema(url,title,page);
  return <section id="reviews" className={styles.reviews} data-section aria-labelledby="reviews-heading">
    {schema && <JsonLd data={schema}/>}
    <div className={styles.sectionHeading}>
      <h2 id="reviews-heading">Traveler reviews</h2><span aria-hidden="true" />
      {page && page.count > 0 && <strong>★ {page.average.toFixed(1)} / 5 · {page.count}</strong>}
    </div>
    {page === undefined && <p role="status">Loading reviews…</p>}
    {(page === null || failed) && <p role="alert">Reviews are temporarily unavailable.</p>}
    {page && <>
      {!page.count && <p>Be the first to review this tour.</p>}
      {page.items.map((item, i) => <article key={i} className={styles.infoCard}>
        <strong dir="auto">{item.name}</strong> · <span aria-label={item.rating + ' / 5'}>{'★'.repeat(item.rating)}</span>
        <time dateTime={item.date}>{new Date(item.date).toLocaleDateString()}</time>
        <p dir="auto">{item.review}</p>
      </article>)}
      {page.count > page.items.length && <button disabled={busy} onClick={loadMore}>Load more reviews</button>}
      {status && <p role="status">{messages[status]}</p>}
      {!page.signedIn || status === 'expired' ?
        <a href={'/login?returnTo=' + encodeURIComponent(path + '#reviews')}>Sign in or register to write a review →</a> :
        <>
          {status !== 'pending' && status !== 'duplicate' && <form onSubmit={async event => {
            event.preventDefault();
            setBusy(true);
            try { setStatus(await submitReview(id, new FormData(event.currentTarget))); }
            catch { setStatus('error'); } finally { setBusy(false); }
          }}>
            <h3>Write a review</h3>
            <label>Public display name<input name="name" required maxLength={60} /></label>
            <label>Rating<select name="rating" required defaultValue="">
              <option value="" disabled>Choose a rating</option>
              {[5, 4, 3, 2, 1].map(score => <option key={score} value={score}>{score} / 5</option>)}
            </select></label>
            <label>Share your experience<textarea name="review" rows={4} required minLength={10} maxLength={2000} /></label>
            <button disabled={busy}>Submit for approval</button>
          </form>}
          <button disabled={busy} onClick={async () => {
            await logoutTraveler();
            setStatus(undefined);
            setPage({ ...page, signedIn: false });
          }}>Sign out</button>
        </>}
    </>}
  </section>;
}
