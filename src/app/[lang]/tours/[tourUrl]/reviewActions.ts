'use server';
import { clearCustomer, customerApi, customerToken } from '@/lib/customerAuth';

export async function readReviews(id: string, offset: number) {
  if (!/^[a-f0-9]{24}$/i.test(id) || !Number.isSafeInteger(offset) || offset < 0) return null;
  try {
    const response = await customerApi(`tours/${id}/reviews?offset=${offset}&limit=5`);
    if (!response.ok) return null;
    const { items, summary } = await response.json();
    return {
      items: items as { name: string; rating: number; date: string; review: string }[],
      count: Number(summary[0]?.count ?? 0),
      average: Number(summary[0]?.average ?? 0),
      signedIn: Boolean(await customerToken()),
    };
  } catch { return null; }
}

export async function submitReview(id: string, form: FormData) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return 'error';
  const token = await customerToken();
  if (!token) return 'expired';
  try {
    const result = await customerApi(`tours/${id}/reviews`, {
      name: form.get('name'), review: form.get('review'), rating: Number(form.get('rating')),
    }, token);
    if (result.status === 401) return 'expired';
    if (result.status === 409) return 'duplicate';
    return result.ok ? 'pending' : 'error';
  } catch { return 'error'; }
}

export async function logoutTraveler() {
  await clearCustomer();
}
