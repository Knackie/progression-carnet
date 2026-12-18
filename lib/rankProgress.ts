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
  includeHistory = false,
) {
  const deltaByDay = new Map<string, number>();
  const historyByDay = new Map<string, number>();
  for (const game of games) {
    if (game.points_delta == null) continue;
    const history = since && game.date <= since;
    if (history && !includeHistory) continue;
    const target = history ? historyByDay : deltaByDay;
    target.set(game.date, (target.get(game.date) ?? 0) + game.points_delta);
  }
  let value = current;
  const history = [...historyByDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  const curve: { date: string; value: number }[] = [];
  if (history.length > 0) {
    value = Math.round((current - history.reduce((sum, [, delta]) => sum + delta, 0)) * 100) / 100;
    curve.push({ date: history[0][0], value });
    for (const [date, delta] of history) {
      value = Math.round((value + delta) * 100) / 100;
      curve.push({ date, value });
    }
    value = current;
    if (since && history[history.length - 1][0] !== since) curve.push({ date: since, value });
  } else {
    curve.push({ date: since ?? today, value });
  }
  for (const [date, delta] of [...deltaByDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    value = Math.round((value + delta) * 100) / 100;
    curve.push({ date, value });
  }
  if (deltaByDay.size > 0 && !deltaByDay.has(today)) curve.push({ date: today, value });
  return { curve, estimated: value, hasDeltas: deltaByDay.size > 0 || historyByDay.size > 0 };
}
