import { NextRequest, NextResponse } from 'next/server';
import { BADMINTON_RANKS } from '@/lib/rankings';
import { parseMyffbadThresholds } from '@/lib/myffbadThresholds';

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get('category');
  if (category !== 'men' && category !== 'women') {
    return NextResponse.json({ error: 'Choisissez une catégorie de classement.' }, { status: 400 });
  }

  try {
    const response = await fetch('https://www.myffbad.fr/seuils-de-classement', {
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`MyFFBaD a répondu avec le code ${response.status}.`);
    const thresholds = parseMyffbadThresholds(await response.text(), category, BADMINTON_RANKS.filter(rank => rank !== 'NC'));
    return NextResponse.json({ thresholds });
  } catch (error) {
    console.error('MyFFBaD thresholds error:', error);
    return NextResponse.json(
      { error: 'Impossible de récupérer les seuils MyFFBaD. Réessayez plus tard.' },
      { status: 502 },
    );
  }
}
