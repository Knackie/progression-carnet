import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { translateAuthError } from '@/lib/authErrors';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email et mot de passe requis' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${request.nextUrl.origin}/auth/callback` },
    });

    if (error) {
      return NextResponse.json(
        { error: translateAuthError(error.message), details: error.code },
        { status: error.status || 400 }
      );
    }

    // Supabase ne renvoie pas d'erreur pour un email déjà inscrit : l'utilisateur n'a alors aucune identité
    if (data.user && !data.session && data.user.identities?.length === 0) {
      return NextResponse.json({ error: 'Un compte existe déjà avec cet email. Connectez-vous.' }, { status: 409 });
    }

    // Sans confirmation par email, la session est renvoyée : l'utilisateur est connecté directement
    return NextResponse.json(
      {
        session: data.session
          ? {
              access_token: data.session.access_token,
              refresh_token: data.session.refresh_token,
              expires_at: data.session.expires_at,
            }
          : null,
        user: data.user ? { id: data.user.id, email: data.user.email } : null,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('SignUp API error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'An error occurred' },
      { status: 500 }
    );
  }
}
