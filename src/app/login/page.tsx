import { Suspense } from 'react';
import Link from 'next/link';
import AccountForm from './AccountForm';
import styles from './login.module.css';

export default function LoginPage() {
  return <main className={styles.container}><div className={styles.wrap}>
    <Link className={styles.brand} href="/">GuideBook</Link>
    <Suspense><AccountForm /></Suspense>
    <p className={styles.footer}><Link href="/">Back to the website</Link></p>
  </div></main>;
}
