import { load } from 'cheerio';

export interface BadnetMatch {
  id: string;
  date: string;
  discipline: 'simple' | 'double' | 'mixte';
  round: string;
  opponents: string;
  result: 'win' | 'loss';
  sets: [number, number][];
  pointsDelta: number | null;
}

interface BadnetPlayer {
  id: string;
  action: string;
  name: string;
  club: string;
}

export function parseBadnetEvent(html: string) {
  const $ = load(html);
  const name = $('h1').first().text().trim();
  const raw = $('#date-cal').attr('data-datedata');
  if (!name || !raw) throw new Error('Les informations du tournoi sont indisponibles.');
  const dates: unknown = JSON.parse(raw);
  if (!dates || typeof dates !== 'object' || !('startDate' in dates) || !('endDate' in dates)
    || typeof dates.startDate !== 'string' || typeof dates.endDate !== 'string'
    || !/^\d{4}-\d{2}-\d{2}$/.test(dates.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dates.endDate)) {
    throw new Error('Les dates du tournoi sont invalides.');
  }
  return { name, start: dates.startDate, end: dates.endDate };
}

function normalizeName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
}

export function parseBadnetPlayers(html: string, query: string, byLicence: boolean): BadnetPlayer[] {
  const $ = load(html);
  const search = normalizeName(query);
  if (!byLicence && !search.some(part => part.length >= 2)) return [];
  const players: BadnetPlayer[] = [];
  $('tr').each((_, row) => {
    const nameCell = $(row).find('td[data-label="Nom"]');
    const name = nameCell.clone().find('a').remove().end().text().trim().replace(/\s+/g, ' ');
    const words = normalizeName(name);
    const matches = byLicence
      ? $(row).find('td[data-label="Licence"]').text().trim() === query
      : search.every(part => words.some(word => word.startsWith(part)));
    if (!matches) return;
    const link = nameCell.find('a[data-regi_id]').first();
    const id = link.attr('data-regi_id');
    const action = link.attr('data-ic_a');
    if (!id || !/^\d+$/.test(id) || !action || !/^[a-f0-9]{32}$/.test(action) || !name) {
      throw new Error('La fiche joueur BadNet est invalide.');
    }
    players.push({ id, action, name, club: $(row).find('td[data-label="Club"]').text().trim().replace(/\s+/g, ' ') });
  });
  return players;
}

export function parseBadnetPlayer(html: string, licence: string) {
  const players = parseBadnetPlayers(html, licence, true);
  if (players.length === 0) throw new Error('Licence introuvable parmi les inscrits à ce tournoi.');
  if (players.length !== 1) throw new Error('Plusieurs inscriptions correspondent à cette licence.');
  return players[0];
}

function dateForDay(start: string, end: string, day: string): string | null {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to) || new Date(from).toISOString().slice(0, 10) !== start
    || new Date(to).toISOString().slice(0, 10) !== end || to < from || to - from > 31 * 86400000) return null;
  const weekdays = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  const wanted = day.trim().toLowerCase().replace(/\.$/, '');
  const matches: string[] = [];
  for (let time = from; time <= to; time += 86400000) {
    const date = new Date(time);
    if (weekdays[date.getUTCDay()] === wanted) matches.push(date.toISOString().slice(0, 10));
  }
  return matches.length === 1 ? matches[0] : null;
}

export function parseBadnetMatches(html: string, playerId: string, start: string, end: string) {
  const $ = load(html);
  const matches: BadnetMatch[] = [];
  let skipped = 0;
  if (!$('.resultats table.matchs').length) throw new Error('Les résultats BadNet sont indisponibles.');
  const rows = $('.resultats table.matchs tbody tr').toArray();
  for (const row of rows) {
    const cells = $(row).find('td').toArray();
    if (cells.length < 8) { skipped++; continue; }
    const id = $(cells[5]).find('[data-matchid]').attr('data-matchid');
    const step = $(cells[3]).text().trim();
    const code = step.split(/\s+/)[0].toUpperCase();
    const discipline = code === 'SH' || code === 'SD' ? 'simple' : code === 'DH' || code === 'DD' ? 'double' : code === 'MX' ? 'mixte' : null;
    const date = dateForDay(start, end, $(cells[1]).text());
    const side1 = $(cells[4]).find(`a[data-regi_id="${playerId}"]`).length > 0;
    const side2 = $(cells[6]).find(`a[data-regi_id="${playerId}"]`).length > 0;
    const raw = $(cells[7]).text().trim();
    const scores = raw.match(/^(\d{1,2}-\d{1,2}(?:\s+\d{1,2}-\d{1,2}){1,2})(?:\s*\(\d+\s*min\))?$/)?.[1];
    if (!id || !/^\d{1,20}$/.test(id) || !discipline || !date || side1 === side2 || !scores) { skipped++; continue; }
    const sets = scores.split(/\s+/).map(score => {
      const [left, right] = score.split('-').map(Number);
      return (side1 ? [left, right] : [right, left]) as [number, number];
    });
    const wins = sets.filter(([me, opponent]) => me > opponent).length;
    const losses = sets.filter(([me, opponent]) => me < opponent).length;
    if (sets.some(([a, b]) => a === b) || !((wins === 2 && losses <= 1) || (losses === 2 && wins <= 1))) { skipped++; continue; }
    const opponents = $(cells[side1 ? 6 : 4]).find('p').map((_, p) =>
      $(p).clone().find('a, .points').remove().end().text().trim(),
    ).get().filter(Boolean).join(' / ');
    if (!opponents || matches.some(match => match.id === id)) { skipped++; continue; }
    const playerRows = $(cells[side1 ? 4 : 6]).find('p').filter((_, p) => $(p).find(`a[data-regi_id="${playerId}"]`).length > 0);
    const points = playerRows.length === 1 ? playerRows.find('.points .point') : $();
    const icon = points.find('.icon-points');
    const values = points.children('span').not('.icon-points');
    const rawPoints = values.text().trim();
    const direction = icon.text().trim();
    let pointsDelta: number | null = null;
    if (points.length === 1 && icon.length === 1 && values.length === 1 && /^\d{1,3}$/.test(rawPoints)) {
      const amount = Number(rawPoints);
      if (amount <= 500 && direction === 'trending_up' && icon.hasClass('win') && wins === 2) pointsDelta = amount;
      if (amount <= 500 && direction === 'trending_down' && icon.hasClass('lose') && losses === 2) pointsDelta = -amount;
    }
    matches.push({ id, date, discipline, round: step, opponents, result: wins === 2 ? 'win' : 'loss', sets, pointsDelta });
  }
  return { matches, skipped };
}
