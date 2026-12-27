import 'server-only';
import { createHmac } from 'node:crypto';
import { cookies } from 'next/headers';
import type { AuthOptions } from 'next-auth';
import { decode } from 'next-auth/jwt';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import GitHub from 'next-auth/providers/github';
import { secureCookies } from '@/app/admin/lib/auth';

const cookieName = secureCookies ? '__Host-guidebook-customer' : 'guidebook-customer';

export async function customerApi(path: string, body?: object, token?: string) {
  const origin = process.env.CONTENT_API_URL;
  if (!origin) throw new Error('Content API unavailable');
  return fetch(`${origin.replace(/\/$/, '')}/api/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}

export async function customerToken() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !process.env.NEXTAUTH_SECRET) return null;
  const session = await decode({ token, secret: process.env.NEXTAUTH_SECRET }).catch(() => null);
  return typeof session?.customerToken === 'string' ? session.customerToken : null;
}

export async function clearCustomer() {
  (await cookies()).delete(cookieName);
}

const bridge = process.env.CUSTOMER_BRIDGE_SECRET || '';
const social = bridge.length >= 32 ? [
  ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? [
    Google({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }),
  ] : []),
  ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET ? [
    GitHub({ clientId: process.env.GITHUB_CLIENT_ID, clientSecret: process.env.GITHUB_CLIENT_SECRET }),
  ] : []),
] : [];

function assertion(provider: string, sub: string) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = { provider, sub, aud: 'guidebook-customer', exp: Math.floor(Date.now() / 1000) + 60 };
  const payload = part({ alg: 'HS256', typ: 'JWT' }) + '.' + part(claims);
  return payload + '.' + createHmac('sha256', bridge).update(payload).digest('base64url');
}

export const customerOptions: AuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies: secureCookies,
  session: { strategy: 'jwt', maxAge: 3600 },
  cookies: { sessionToken: {
    name: cookieName, options: { httpOnly: true, sameSite: 'lax', path: '/', secure: secureCookies },
  } },
  pages: { signIn: '/login', error: '/login' },
  providers: [...social, Credentials({
    id: 'customer', name: 'Traveler',
    credentials: { email: {}, password: {}, mode: {} },
    async authorize(input) {
      if (!input?.email || !input.password) return null;
      if (input.email.length > 254 || Buffer.byteLength(input.password) > 72) return null;
      const body = { email: input.email, password: input.password };
      if (input.mode === 'register') {
        const signup = await customerApi('user/signup', body);
        if (!signup.ok && signup.status !== 409) return null;
      }
      const response = await customerApi('user/login', body);
      if (!response.ok) return null;
      const { token, user } = await response.json();
      if (!token || user[0].role === 'admin') return null;
      return { id: user[0]._id, customerToken: token };
    },
  })],
  callbacks: {
    async jwt({ token, account, user }) {
      if (!account) return token;
      if (account.provider === 'customer') {
        return { customerToken: (user as { customerToken?: string }).customerToken };
      }
      const result = await customerApi('user/social', {
        assertion: assertion(account.provider, account.providerAccountId),
      });
      if (!result.ok) throw new Error('Social sign-in failed');
      return { customerToken: (await result.json()).token };
    },
  },
  logger: { error() {}, warn() {}, debug() {} },
};
