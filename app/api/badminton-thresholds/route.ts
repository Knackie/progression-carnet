import { NextRequest, NextResponse } from 'next/server';
import { BADMINTON_RANKS } from '@/lib/rankings';
import { parseMyffbadThresholds } from '@/lib/myffbadThresholds';
import { parseBadmaniaThresholds } from '@/lib/badmaniaThresholds';

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get('category');
  if (category !== 'men' && category !== 'women') {
    return NextResponse.json({ error: 'Choisissez une catégorie de classement.' }, { status: 400 });
  }

  const ranks = BADMINTON_RANKS.filter(rank => rank !== 'NC');
  try {
    const response = await fetch('https://www.myffbad.fr/seuils-de-classement', {
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`MyFFBaD a répondu avec le code ${response.status}.`);
    const thresholds = parseMyffbadThresholds(await response.text(), category, ranks);
    return NextResponse.json({ thresholds, source: 'myffbad' });
  } catch (error) {
    console.error('MyFFBaD thresholds error:', error);
  }

  try {
    const response = await fetch('https://badmania.fr/classement-moyenne.html', {
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`Badmania a répondu avec le code ${response.status}.`);
    const thresholds = parseBadmaniaThresholds(await response.text(), category, ranks);
    return NextResponse.json({ thresholds, source: 'badmania' });
  } catch (error) {
    console.error('Badmania thresholds error:', error);
    return NextResponse.json(
      { error: 'Impossible de récupérer les seuils MyFFBaD ou Badmania. Réessayez plus tard.' },
      { status: 502 },
    );
  }
}
