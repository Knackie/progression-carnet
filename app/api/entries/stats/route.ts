import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    // Vérifier l'authentification
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Upcoming (planned) matches have no result yet: leave them out of the stats
    const { data: allEntries, error } = await supabase
      .from('progression_entries')
      .select('*')
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const params = request.nextUrl.searchParams;
        const sport = params.get('sport');
        const discipline = params.get('discipline');
        const entries = (allEntries ?? []).filter(
          e =>
            e.status !== 'planned' &&
            (!sport || e.sport === sport) &&
            // Sans discipline enregistrée, une entrée de badminton compte comme un simple
            (!discipline || (e.sport === 'badminton' && (e.discipline ?? 'simple') === discipline))
        );

    if (entries.length === 0) {
      return NextResponse.json({
        total: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        winRate: 0,
        averageScore: 0,
        bestScore: 0,
        worstScore: 0,
      });
    }

    // Calculer les statistiques
    const matches = entries.filter(e => e.entry_type === 'match');
    const scores = entries.filter(e => e.score != null).map(e => e.score);

    const wins = matches.filter(m => m.match_result === 'win').length;
    const losses = matches.filter(m => m.match_result === 'loss').length;
    const draws = matches.filter(m => m.match_result === 'draw').length;

    const averageScore = scores.length > 0 
      ? scores.reduce((a, b) => a + b, 0) / scores.length 
      : 0;

    const bestScore = scores.length > 0 ? Math.max(...scores) : 0;
    const worstScore = scores.length > 0 ? Math.min(...scores) : 0;

    const winRate = matches.length > 0 
      ? Math.round((wins / matches.length) * 100) 
      : 0;

    return NextResponse.json({
      total: matches.length,
      wins,
      losses,
      draws,
      winRate,
      averageScore: parseFloat(averageScore.toFixed(1)),
      bestScore,
      worstScore,
    });
  } catch (err) {
    console.error('Erreur:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
