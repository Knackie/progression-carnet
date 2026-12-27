import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { validateSetScores } from '@/lib/badmintonScore';
import { prepFields } from '@/lib/matchPrep';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sport, date, entry_type, notes, score, opponent_level, match_result, strengths, weaknesses, improvement_axes } = body;
    if (body.badnet_match_id != null && (typeof body.badnet_match_id !== 'string' || !/^\d{1,20}$/.test(body.badnet_match_id) || sport !== 'badminton' || entry_type !== 'match')) {
      return NextResponse.json({ error: 'Identifiant de match BadNet invalide.' }, { status: 400 });
    }
    if (body.id != null && (typeof body.id !== 'string' || !UUID.test(body.id))) {
      return NextResponse.json({ error: "Identifiant d'entrée invalide." }, { status: 400 });
    }
    const { sets: set_scores, error: setsError } = validateSetScores(body.set_scores);
    const { fields: prep, error: prepError } = prepFields(body, false);
    if (setsError || prepError) {
      return NextResponse.json({ error: setsError || prepError }, { status: 400 });
    }

    // Get auth header
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing authorization' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    // Create client with the JWT token in headers so RLS policies work
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // Get user with the token
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from('progression_entries')
      .insert([
        {
          ...(body.id ? { id: body.id } : {}),
          user_id: user.id,
          sport,
          date,
          entry_type,
          notes,
          score: score ?? null,
          opponent_level: opponent_level || null,
          match_result: match_result || null,
          // Only sent when filled, so saving still works before the column is created
          ...(set_scores ? { set_scores } : {}),
          ...(body.badnet_match_id ? { badnet_match_id: body.badnet_match_id } : {}),
          ...prep,
          strengths: strengths || [],
          weaknesses: weaknesses || [],
          errors: [],
          improvement_axes: improvement_axes || [],
        },
      ])
      .select()
      .single();

    // Renvoi d'une entrée déjà enregistrée, dont la réponse s'était perdue : ce n'est pas une erreur
    if (error?.code === '23505' && body.id && error.message.includes('progression_entries_pkey')) {
      const { data: existing } = await supabase
        .from('progression_entries')
        .select()
        .eq('id', body.id)
        .eq('user_id', user.id)
        .maybeSingle();
      if (existing) return NextResponse.json({ data: existing });
    }

    if (error) {
      console.error('Insert error:', error);
      if (error.code === '23505' && body.badnet_match_id && error.message.includes('progression_entries_user_badnet_match_idx')) {
        return NextResponse.json({ error: 'Ce match BadNet a déjà été importé.' }, { status: 409 });
      }
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    console.error('API error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'An error occurred' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get auth header
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing authorization' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    // Create client with the JWT token in headers so RLS policies work
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // Get user with the token
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return NextResponse.json(
        { error: 'User not authenticated' },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from('progression_entries')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ data });
  } catch (err) {
    console.error('API error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'An error occurred' },
      { status: 500 }
    );
  }
}
