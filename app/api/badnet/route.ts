import { createClient } from '@supabase/supabase-js';
import { load } from 'cheerio';
import { NextRequest, NextResponse } from 'next/server';
import { parseBadnetEvent, parseBadnetMatches, parseBadnetPlayer, parseBadnetPlayers } from '@/lib/badnet';

const BASE = 'https://badnet.fr';

export async function POST(request: NextRequest) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }
  if (!input || typeof input !== 'object' || !('event' in input)
    || typeof input.event !== 'string' || !/^\d{1,10}$/.test(input.event)
    || !('licence' in input) && !('name' in input)) {
    return NextResponse.json({ error: 'Lien BadNet ou recherche joueur invalide.' }, { status: 400 });
  }
  const { event } = input;
  const licence = 'licence' in input ? input.licence : undefined;
  const name = 'name' in input ? input.name : undefined;
  const playerId = 'playerId' in input ? input.playerId : undefined;
  const validLicence = typeof licence === 'string' && /^\d{8}$/.test(licence);
  const validName = typeof name === 'string' && name.trim().length <= 100 && /[\p{L}]{2}/u.test(name.normalize('NFC'));
  if (validLicence === validName || (licence !== undefined && !validLicence) || (name !== undefined && !validName)
    || (playerId !== undefined && (!validName || typeof playerId !== 'string' || !/^\d{1,20}$/.test(playerId)))) {
    return NextResponse.json({ error: 'Saisissez un nom ou une licence à 8 chiffres.' }, { status: 400 });
  }
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return NextResponse.json({ error: 'Connexion requise.' }, { status: 401 });
  const token = auth.slice(7);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: 'Session invalide.' }, { status: 401 });

  try {
    const readHtml = async (response: Response) => {
      if (!response.ok) throw new Error(`BadNet a répondu ${response.status}.`);
      if (!response.body) throw new Error('Réponse BadNet vide.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let html = '';
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 5_000_000) {
          await reader.cancel();
          throw new Error('Réponse BadNet trop volumineuse.');
        }
        html += decoder.decode(value, { stream: true });
      }
      return html + decoder.decode();
    };
    const initial = await fetch(`${BASE}/tournoi/public/inscriptions?eventid=${event}`, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    const cookies = initial.headers.getSetCookie().map(cookie => cookie.split(';')[0]).join('; ');
    const csrf = cookies.match(/(?:^|;\s*)ic_csrf=([^;]+)/)?.[1];
    if (!csrf) throw new Error('Session publique BadNet indisponible.');
    const initialHtml = await readHtml(initial);
    const root = load(initialHtml)('[data-mustache][data-inside_page]').first();
    const headerAction = root.attr('data-ic_a');
    const registrationAction = root.attr('data-inside_page');
    const validAction = (action: string | undefined): action is string => !!action && /^[a-f0-9]{32}$/.test(action);
    if (!validAction(headerAction) || !validAction(registrationAction)) throw new Error('Page de tournoi BadNet invalide.');

    const post = async (action: string, extra: Record<string, string> = {}) => {
      const body = new URLSearchParams({ ic_a: action, eventid: event, ic_ajax: '1', ic_csrf: csrf, ...extra });
      const response = await fetch(`${BASE}/index.php`, {
        method: 'POST', headers: { Cookie: cookies, 'Content-Type': 'application/x-www-form-urlencoded' },
        body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
      });
      return readHtml(response);
    };
    const [headerHtml, registrationHtml] = await Promise.all([
      post(headerAction, { inside_page: registrationAction, mustache: '1', in_process: 'true' }),
      post(registrationAction, { mustache: '1', in_process: 'true' }),
    ]);
    const tournament = parseBadnetEvent(headerHtml);
    const $ = load(registrationHtml);
    const allAction = $('button').filter((_, button) => $(button).text().trim() === 'Toutes').first().attr('data-ic_a');
    if (!validAction(allAction)) throw new Error('Liste des inscriptions BadNet indisponible.');
    const playerHtml = await post(allAction);
    let player;
    if (validLicence && typeof licence === 'string') {
      player = parseBadnetPlayer(playerHtml, licence);
    } else if (typeof name === 'string') {
      const players = parseBadnetPlayers(playerHtml, name.trim(), false);
      if (players.length === 0) return NextResponse.json({ error: 'Aucun joueur trouvé parmi les inscrits à ce tournoi.' }, { status: 404 });
      if (players.length > 30) return NextResponse.json({ error: 'Trop de joueurs trouvés. Précisez le nom et le prénom.' }, { status: 400 });
      if (playerId === undefined) {
        return NextResponse.json({ players: players.map(({ id, name: playerName, club }) => ({ id, name: playerName, club })) });
      }
      player = players.find(candidate => candidate.id === playerId);
      if (!player) return NextResponse.json({ error: 'Ce joueur ne correspond plus à la recherche. Recommencez.' }, { status: 400 });
    } else {
      throw new Error('Recherche joueur invalide.');
    }
    const resultsHtml = await post(player.action, { regi_id: player.id, dialog: '1' });
    const results = parseBadnetMatches(resultsHtml, player.id, tournament.start, tournament.end);
    if (results.matches.length > 500) throw new Error('Trop de matchs pour vérifier les doublons.');
    let lookup = supabase
      .from('progression_entries')
      .select('badnet_match_id')
      .eq('user_id', user.id);
    lookup = results.matches.length
      ? lookup.in('badnet_match_id', results.matches.map(match => match.id))
      : lookup.limit(0);
    const { data: existing, error: existingError } = await lookup;
    if (existingError) {
      console.error('BadNet duplicate lookup error:', existingError);
      return NextResponse.json({ error: 'Impossible de vérifier les doublons. Vérifiez que la mise à jour SQL BadNet a été exécutée dans Supabase.' }, { status: 500 });
    }
    return NextResponse.json({
      tournament: tournament.name, player: player.name, ...results,
      imported: existing.map(entry => entry.badnet_match_id),
    });
  } catch (error) {
    console.error('BadNet import error:', error);
    const message = error instanceof Error && /Licence introuvable|Plusieurs inscriptions/.test(error.message)
      ? error.message
      : 'Impossible de charger les résultats BadNet. Vérifiez le lien et réessayez.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
