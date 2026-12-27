import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

// Supprime le compte de l'utilisateur connecté et, par cascade, toutes ses données.
export async function DELETE(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      return NextResponse.json({ error: 'User not authenticated' }, { status: 401 });
    }

    // La fonction SQL ne supprime que le compte qui l'appelle (voir supabase/setup.sql)
    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      console.error('Account deletion error:', error);
      return NextResponse.json(
        { error: 'La suppression automatique a échoué. Utilisez le contact par e-mail ci-dessous.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('API error:', err);
    return NextResponse.json({ error: 'La suppression automatique a échoué.' }, { status: 500 });
  }
}
