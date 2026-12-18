import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

async function authenticated(request: NextRequest) {
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.substring(7);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return { supabase, user };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticated(request);
    if (!auth) return NextResponse.json({ error: 'Session expirée, veuillez vous reconnecter.' }, { status: 401 });

    const { data: admin, error: adminError } = await auth.supabase
      .from('site_suggestion_admins').select('user_id').eq('user_id', auth.user.id).maybeSingle();
    if (adminError) throw adminError;
    if (!admin) return NextResponse.json({ isAdmin: false });

    const { data, error } = await auth.supabase
      .from('site_suggestions').select('id, message, created_at')
      .order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ isAdmin: true, suggestions: data });
  } catch (error) {
    console.error('Suggestions retrieval error:', error);
    return NextResponse.json({ error: 'Impossible de charger la boîte à suggestions.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticated(request);
    if (!auth) return NextResponse.json({ error: 'Session expirée, veuillez vous reconnecter.' }, { status: 401 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Message invalide.' }, { status: 400 });
    }
    const raw = typeof body === 'object' && body !== null && 'message' in body ? body.message : null;
    const message = typeof raw === 'string' ? raw.trim() : '';
    if (message.length < 5 || message.length > 2000) {
      return NextResponse.json({ error: 'La suggestion doit contenir entre 5 et 2 000 caractères.' }, { status: 400 });
    }
    const { error } = await auth.supabase.from('site_suggestions').insert({ user_id: auth.user.id, message });
    if (error) throw error;
    return NextResponse.json({ sent: true }, { status: 201 });
  } catch (error) {
    console.error('Suggestion submission error:', error);
    return NextResponse.json({ error: 'Impossible d’envoyer la suggestion. Réessayez plus tard.' }, { status: 500 });
  }
}
