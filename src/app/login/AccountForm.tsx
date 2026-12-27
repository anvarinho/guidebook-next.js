'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getProviders, signIn } from 'next-auth/react';
import styles from './login.module.css';

export default function AccountForm() {
  const params = useSearchParams();
  const destination = params.get('returnTo') || '';
  const callbackUrl = /^\/[a-z]{2,3}\/tours\/[\w-]+#reviews$/.test(destination) ? destination : '/en/tours';
  const [register, setRegister] = useState(false);
  const [providers, setProviders] = useState<string[]>([]);
  const [failed, setFailed] = useState(params.has('error'));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getProviders().then(list => setProviders(['google', 'github'].filter(id => list?.[id])));
  }, []);

  async function submit(provider: string, fields = {}) {
    setBusy(true);
    setFailed(false);
    try {
      const result = await signIn(provider, { ...fields, callbackUrl, redirect: false });
      if (provider !== 'customer') return;
      if (result?.ok && !result.error) {
        window.location.assign(callbackUrl);
        return;
      }
    } catch { /* Show a generic message for authentication and connection errors. */ }
    setFailed(true);
    setBusy(false);
  }

  return <section className={styles.card}>
    <h1>{register ? 'Create a traveler account' : 'Traveler sign-in'}</h1>
    {providers.map(id => <button disabled={busy} key={id} onClick={() => submit(id)}>
      Continue with {id === 'google' ? 'Google' : 'GitHub'}
    </button>)}
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      void submit('customer', { email: data.get('email'), password: data.get('password'), mode: register ? 'register' : 'login' });
    }}>
      <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
      <label>Password<input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'}
        minLength={register ? 8 : 1} maxLength={72} required /></label>
      {register && <small>Use at least 8 characters and up to 72 bytes.</small>}
      {failed && <p role="alert">Couldn’t sign in. Check your details or try again later.</p>}
      <button className={styles.primary} disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
    </form>
    <button disabled={busy} onClick={() => { setRegister(!register); setFailed(false); }}>
      {register ? 'Already registered? Sign in' : 'Create an account'}
    </button>
  </section>;
}
