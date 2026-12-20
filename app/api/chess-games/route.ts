import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { readChessGame } from '@/lib/chessGame';

async function authenticated(request: NextRequest) {
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7);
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
    const { data, error } = await auth.supabase.from('chess_games')
      .select('id, title, pgn, created_at, updated_at').eq('user_id', auth.user.id)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return NextResponse.json({ games: data });
  } catch (error) {
    console.error('Chess games retrieval error:', error);
    return NextResponse.json({ error: 'Impossible de charger les parties. Vérifiez que la mise à jour de la base est appliquée.' }, { status: 500 });
  }
}

async function save(request: NextRequest, update: boolean) {
  try {
    const auth = await authenticated(request);
    if (!auth) return NextResponse.json({ error: 'Session expirée, veuillez vous reconnecter.' }, { status: 401 });
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Données invalides.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object' || !('title' in body) || !('pgn' in body) ||
        typeof body.title !== 'string' || typeof body.pgn !== 'string' ||
        !body.title.trim() || body.title.trim().length > 120 ||
        (update && (!('id' in body) || typeof body.id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id)))) {
      return NextResponse.json({ error: 'Titre ou partie invalide.' }, { status: 400 });
    }
    try {
      readChessGame(body.pgn);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'PGN invalide.' }, { status: 400 });
    }
    const fields = { title: body.title.trim(), pgn: body.pgn, updated_at: new Date().toISOString() };
    const query = update && 'id' in body
      ? auth.supabase.from('chess_games').update(fields).eq('id', body.id).eq('user_id', auth.user.id)
      : auth.supabase.from('chess_games').insert({ ...fields, user_id: auth.user.id });
    const { data, error } = await query.select('id, title, pgn, created_at, updated_at').maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Partie introuvable.' }, { status: 404 });
    return NextResponse.json({ game: data }, { status: update ? 200 : 201 });
  } catch (error) {
    console.error('Chess game save error:', error);
    return NextResponse.json({ error: 'Impossible d’enregistrer la partie.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) { return save(request, false); }
export async function PUT(request: NextRequest) { return save(request, true); }

export async function DELETE(request: NextRequest) {
  try {
    const auth = await authenticated(request);
    if (!auth) return NextResponse.json({ error: 'Session expirée, veuillez vous reconnecter.' }, { status: 401 });
    const id = request.nextUrl.searchParams.get('id');
    if (!id || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: 'Identifiant invalide.' }, { status: 400 });
    }
    const { data, error } = await auth.supabase.from('chess_games').delete()
      .eq('id', id).eq('user_id', auth.user.id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Partie introuvable.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Chess game delete error:', error);
    return NextResponse.json({ error: 'Impossible de supprimer la partie.' }, { status: 500 });
  }
}
