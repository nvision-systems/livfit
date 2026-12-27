import { NextResponse, type NextRequest } from 'next/server';
import { validateClinicalSession } from '@livfit/lib/server';

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Protect all staff hub routes (requires a staff role)
  const { response, profile } = await validateClinicalSession(
    request,
    [
      '/home',
      '/organizations',
      '/patients',
      '/messages',
      '/food-library',
      '/workout-videos',
      '/blog',
      '/team',
      '/settings',
    ],
    { requireStaff: true }
  );

  // Restrict /team strictly to admins (platform_admin, client_admin)
  if (profile && pathname.startsWith('/team')) {
    const role = String(profile.role ?? '').toLowerCase();
    if (role !== 'platform_admin' && role !== 'client_admin') {
      return NextResponse.redirect(new URL('/home', request.url));
    }
  }

  // Restrict /organizations strictly to platform_admin
  if (profile && pathname.startsWith('/organizations')) {
    const role = String(profile.role ?? '').toLowerCase();
    if (role !== 'platform_admin') {
      return NextResponse.redirect(new URL('/home', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
