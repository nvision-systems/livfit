import { type NextRequest } from 'next/server';
import { validateClinicalSession } from '@livfit/lib/server';

export default async function proxy(request: NextRequest) {
  const { response } = await validateClinicalSession(request, [
    '/home',
    '/nutrition',
    '/workouts',
    '/messages',
    '/profile',
    '/notifications',
    '/onboarding',
  ]);

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
