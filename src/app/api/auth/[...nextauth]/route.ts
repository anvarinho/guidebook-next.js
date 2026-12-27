import { customerOptions } from '@/lib/customerAuth';
import NextAuth from 'next-auth';
import { authOptions, requireAuthConfiguration } from '@/app/admin/lib/auth';
import { getApiRequestId, logApiError, requestIdHeaders } from '@/lib/apiDiagnostics';

const adminAuth = NextAuth(authOptions);
const customerAuth = NextAuth(customerOptions);
const providers = NextAuth({ ...authOptions, providers: [...authOptions.providers, ...customerOptions.providers] });

async function handler(request: Request, context: { params: Promise<{ nextauth: string[] }> }) {
  const requestId = getApiRequestId(request);
  try { requireAuthConfiguration(); } catch {
    logApiError({ requestId, route: '/api/auth', status: 503, errorCode: 'auth_configuration_missing', field: 'environment' });
    return Response.json({ error: 'Authentication unavailable' }, { status: 503, headers:{'Cache-Control':'private, no-store, max-age=0', ...requestIdHeaders(requestId)} });
  }
  const [action, provider] = (await context.params).nextauth;
  const customer = ['customer', 'google', 'github'].includes(provider);
  const handle = action === 'providers' ? providers : customer ? customerAuth : adminAuth;
  const response = await handle(request, context);
  // NextAuth routes OAuth failures through its shared error endpoint.
  const location = response.headers.get('location');
  if (customer && location) {
    const destination = new URL(location, request.url);
    if (destination.pathname === '/api/auth/error') {
      destination.pathname = '/login';
      destination.search = '?error=signin';
      response.headers.set('location', destination.href);
    }
  }
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('x-request-id', requestId);
  return response;
}

export { handler as GET, handler as POST };
