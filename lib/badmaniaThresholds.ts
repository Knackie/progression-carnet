import { load } from 'cheerio';
import { validateThresholds, type ThresholdCategory, type Thresholds } from './myffbadThresholds.ts';

export function parseBadmaniaThresholds(html: string, category: ThresholdCategory, ranks: string[]): Thresholds {
  const $ = load(html);
  const expectedHeaders = ['Série', 'Simple hommes', 'Double hommes', 'Simple dames', 'Double dames', 'Double mixte'];
  const tables = $('table').filter((_, table) => {
    const headers = $(table).find('thead th').map((_, cell) => $(cell).text().trim()).get();
    return headers.length === expectedHeaders.length && headers.every((header, i) => header === expectedHeaders[i]);
  });
  if (tables.length !== 1) throw new Error('Tableau des seuils Badmania introuvable ou ambigu.');

  const result: Thresholds = { simple: {}, double: {}, mixte: {} };
  const seen = new Set<string>();
  const columns = category === 'men' ? { simple: 1, double: 2, mixte: 5 } : { simple: 3, double: 4, mixte: 5 };
  tables.find('tbody tr').each((_, row) => {
    const cells = $(row).children('td').map((_, cell) => $(cell).text().trim()).get();
    const rank = cells[0];
    if (!ranks.includes(rank)) return;
    if (seen.has(rank) || cells.length !== expectedHeaders.length) throw new Error(`Ligne Badmania invalide pour ${rank}.`);
    seen.add(rank);
    for (const discipline of ['simple', 'double', 'mixte'] as const) {
      const raw = cells[columns[discipline]];
      if (!/^\d+(?:[.,]\d+)?$/.test(raw)) throw new Error(`Seuil Badmania invalide pour ${rank}.`);
      result[discipline][rank] = Number(raw.replace(',', '.'));
    }
  });
  return validateThresholds(result, ranks);
}
