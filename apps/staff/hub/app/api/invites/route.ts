import { NextResponse, type NextRequest } from 'next/server';
import { createSharedProxy, createSupabaseAdminClient, isValidEmail } from '@livfit/lib/server';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      full_name?: string;
      role?: string;
      organization_id?: string | null;
    };

    const email = body.email?.trim().toLowerCase();
    const fullName = body.full_name?.trim() ?? '';
    const role = body.role;
    const allowedRoles = ['client_admin', 'doctor', 'nutritionist'];

    if (!email || !isValidEmail(email) || !role || !allowedRoles.includes(role)) {
      return NextResponse.json(
        { error: 'Valid email and role (client_admin, doctor, or nutritionist) are required.' },
        { status: 400 }
      );
    }

    // 1. Verify caller session and RBAC
    const { supabase } = await createSharedProxy(request);
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 501 });
    }

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { data: callerProfile } = await supabase
      .from('profiles')
      .select('role, organization_id')
      .eq('id', authData.user.id)
      .maybeSingle();

    const callerRole = String(callerProfile?.role ?? '').toLowerCase();
    if (callerRole !== 'platform_admin' && callerRole !== 'client_admin') {
      return NextResponse.json(
        { error: 'Only Platform Admins and Client Admins can send invites.' },
        { status: 403 }
      );
    }

    if (callerRole === 'client_admin' && role === 'client_admin') {
      return NextResponse.json(
        { error: 'Only Platform Admins can invite Client Admins.' },
        { status: 403 }
      );
    }

    // Scope organization_id: client_admin always invites into their own org
    const targetOrgId =
      callerRole === 'client_admin'
        ? (callerProfile?.organization_id ?? null)
        : (body.organization_id ?? callerProfile?.organization_id ?? null);

    // 2. Invite via service_role admin client
    const adminClient = createSupabaseAdminClient();
    if (!adminClient) {
      return NextResponse.json(
        {
          error:
            'SUPABASE_SERVICE_ROLE_KEY is not configured yet. Add it to your server environment to send real email invites.',
        },
        { status: 501 }
      );
    }

    const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: {
        full_name: fullName,
        role,
        organization_id: targetOrgId,
      },
      redirectTo: `${request.nextUrl.origin}/login`,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // 3. handle_new_user() intentionally blocks non-patient roles on self-signup,
    //    so explicitly persist the staff role and organization_id via service_role.
    if (data.user?.id) {
      const { error: profileError } = await adminClient.from('profiles').upsert(
        {
          id: data.user.id,
          email,
          full_name: fullName,
          role,
          organization_id: targetOrgId,
        },
        { onConflict: 'id' }
      );
      if (profileError) {
        return NextResponse.json(
          { error: `Invite sent, but failed to assign role: ${profileError.message}` },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      id: data.user?.id ?? null,
      email,
      role,
      organization_id: targetOrgId,
      status: 'invited',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send invite.' },
      { status: 500 }
    );
  }
}
