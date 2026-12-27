import { requireAdmin } from '@/lib/auth';
import { connectToDatabase } from '../lib/mongodb';
import { revalidatePath } from 'next/cache';

type Submission = { _id: string; name: string; review: string; rating: number; status: string; tourId: import('mongodb').ObjectId };

async function moderate(form: FormData) {
  'use server';
  await requireAdmin();
  const status = form.get('status');
  if (status !== 'published' && status !== 'rejected') return;
  const db = await connectToDatabase();
  await db.collection<Submission>('tour_reviews').updateOne(
    { _id: String(form.get('id')), status: 'pending' },
    { $set: { status, moderatedAt: new Date() } },
  );
  revalidatePath('/admin/reviews');
}

export default async function Reviews() {
  await requireAdmin();
  const db = await connectToDatabase();
  const rows = await db.collection<Submission>('tour_reviews').find({ status: 'pending' }).sort({ createdAt: 1 }).limit(30).toArray();
  const tours = await db.collection('tours').find({ _id: { $in: rows.map(row => row.tourId) } }, { projection: { url: 1 } }).toArray();
  return <>
    <h1>Tour reviews</h1>
    {!rows.length && <p>No reviews awaiting approval.</p>}
    {rows.map(row => <article key={row._id} className="panel">
      <h2>{tours.find(tour => tour._id.equals(row.tourId))?.url || String(row.tourId)}</h2>
      <strong>{row.name} · {row.rating}/5</strong>
      <p dir="auto" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.review}</p>
      <form action={moderate}>
        <input type="hidden" name="id" value={row._id} />
        <button name="status" value="published">Publish</button>
        <button name="status" value="rejected">Reject</button>
      </form>
    </article>)}
  </>;
}
