export type ThresholdCategory = 'men' | 'women';
export type Thresholds = Record<'simple' | 'double' | 'mixte', Record<string, number>>;

export function parseMyffbadThresholds(html: string, category: ThresholdCategory, ranks: string[]): Thresholds {
  const match = html.match(/\\"rankingLevels\\":(\[(?:\\.|[^\]\\])*\])/);
  if (!match) throw new Error('Les seuils MyFFBaD sont introuvables.');

  const decoded: unknown = JSON.parse(JSON.parse(`"${match[1]}"`));
  if (!Array.isArray(decoded)) throw new Error('Les seuils MyFFBaD sont invalides.');

  const result: Thresholds = { simple: {}, double: {}, mixte: {} };
  const prefix = category === 'men' ? 'Men' : 'Women';
  const fields = { simple: 'SingleRate', double: 'DoubleRate', mixte: 'MixteRate' } as const;
  for (const rank of ranks) {
    const matches = decoded.filter((item: unknown) =>
      typeof item === 'object' && item !== null && 'SubLevel' in item && item.SubLevel === rank,
    );
    if (matches.length !== 1) throw new Error(`Seuil MyFFBaD manquant ou ambigu pour ${rank}.`);
    const item: Record<string, unknown> = matches[0];
    for (const discipline of ['simple', 'double', 'mixte'] as const) {
      const raw = item[`${prefix}${fields[discipline]}`];
      if ((typeof raw !== 'string' && typeof raw !== 'number') || String(raw).trim() === '') {
        throw new Error(`Seuil MyFFBaD invalide pour ${rank}.`);
      }
      const value = Number(raw);
      if (!Number.isFinite(value) || value <= 0) throw new Error(`Seuil MyFFBaD invalide pour ${rank}.`);
      result[discipline][rank] = value;
    }
  }
  for (const discipline of ['simple', 'double', 'mixte'] as const) {
    for (let i = 1; i < ranks.length; i++) {
      if (result[discipline][ranks[i]] < result[discipline][ranks[i - 1]]) {
        throw new Error('Les seuils MyFFBaD ne sont pas dans l’ordre attendu.');
      }
    }
  }
  return result;
}
