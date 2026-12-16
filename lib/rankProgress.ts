export function pointValue(value: number | string | null | undefined): number | null {
  if (value == null || String(value).trim() === '') return null;
  const parsed = Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

export function pointsReferenceDate(
  current: number | null,
  saved: number | null,
  savedDate: string | null | undefined,
  profileDate: string | null,
  today: string,
): string | undefined {
  if (current === null) return undefined;
  return current !== saved ? today : savedDate ?? profileDate ?? today;
}

export function rankProgress(path: string[], thresholds: Record<string, number>, points: number) {
  const highestReached = path.reduce(
    (highest, rank, index) => thresholds[rank] !== undefined && points >= thresholds[rank] ? index : highest,
    0,
  );
  return path.map((rank, index) => ({
    rank,
    threshold: thresholds[rank],
    reached: index <= highestReached,
  }));
}

export function pointsCurve(
  current: number,
  since: string | null,
  today: string,
  games: { date: string; points_delta?: number | null }[],
) {
  const deltaByDay = new Map<string, number>();
  for (const game of games) {
    if (game.points_delta == null || (since && game.date <= since)) continue;
    deltaByDay.set(game.date, (deltaByDay.get(game.date) ?? 0) + game.points_delta);
  }
  let value = current;
  const curve = [{ date: since ?? today, value }];
  for (const [date, delta] of [...deltaByDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    value = Math.round((value + delta) * 100) / 100;
    curve.push({ date, value });
  }
  if (deltaByDay.size > 0 && !deltaByDay.has(today)) curve.push({ date: today, value });
  return { curve, estimated: value, hasDeltas: deltaByDay.size > 0 };
}
