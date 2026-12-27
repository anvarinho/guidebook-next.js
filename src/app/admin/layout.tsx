import './globals.css';
import { redirect } from 'next/navigation';
import { requireAdmin, signOut } from '@/lib/auth';
import AdminShell from './ui/AdminShell';
export const metadata = { robots: { index:false, follow:false }, title:'Administration | GuideBook' };
// Every admin request checks the session before rendering, so the whole area may block
// (Cache Components replacement for the old `dynamic = 'force-dynamic'`).
export const instant = false;
export default async function AdminLayout({ children }: { children:React.ReactNode }) {
  let user;
  try { user = await requireAdmin(); } catch { redirect('/admin/login'); }
  return <html lang="en"><body className="admin-body"><AdminShell user={user} logoutAction={signOut}>{children}</AdminShell></body></html>;
}
