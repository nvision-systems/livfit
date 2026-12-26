import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { mockDemoUsers } from '../data';

export async function createSharedProxy(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || url === 'your-project-url') {
    return { supabase: null, response };
  }

  const supabase = createServerClient(
    url,
    key,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: { headers: request.headers },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({
            request: { headers: request.headers },
          });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    }
  );

  return { supabase, response };
}

export async function validateClinicalSession(
  request: NextRequest,
  protectedPaths: string[],
  options?: { requireStaff?: boolean }
) {
  const pathname = request.nextUrl.pathname;

  // REDIRECT GUARD: Never run auth logic on login/signup or the public landing page to prevent loops
  if (pathname === '/login' || pathname === '/signup' || pathname === '/') {
    return { response: NextResponse.next(), user: null, profile: null, supabase: null };
  }

  const { supabase, response } = await createSharedProxy(request);
  
  let user = null;
  let profile = null;

  if (supabase) {
    const { data } = await supabase.auth.getUser();
    user = data.user;

    if (user) {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      profile = profileData;
    }
  }

  // Check if current path is protected
  const isProtected = protectedPaths.some(path => pathname.startsWith(path));

  // Dev-only bypass when Supabase keys aren't configured yet (stripped in production)
  if (!supabase && process.env.NODE_ENV === 'development') {
    return { response: NextResponse.next(), user: null, profile: null, supabase: null };
  }

  // If no real session and path is protected, redirect to login
  if (!user && isProtected) {
    return { response: NextResponse.redirect(new URL('/login', request.url)), user: null, profile: null, supabase };
  }

  // If no real session and path is NOT protected (like /), allow access
  if (!user && !isProtected) {
    return { response: NextResponse.next(), user: null, profile: null, supabase };
  }

  // Normalize role to lowercase to match `public.user_role` enum
  const role = String(profile?.role || '').toLowerCase();

  // Multi-tenant RBAC role categories
  const adminRoles = ['platform_admin', 'client_admin'];
  const clinicalRoles = ['doctor', 'nutritionist'];
  const staffRoles = [...adminRoles, ...clinicalRoles];

  // Enforce staff-only access when called by Staff Hub (allows patients on shared paths like /messages in Patient Web)
  if (options?.requireStaff && isProtected && !staffRoles.includes(role)) {
    return { response: NextResponse.redirect(new URL('/login', request.url)), user, profile, supabase };
  }

  return { response, user, profile, supabase };
}
