// Identifie l'utilisateur connecté pour séparer ce qui est gardé sur l'appareil, compte par compte.
export function userScope(): string {
  try {
    return JSON.parse(localStorage.getItem('sb-user') || 'null')?.id || 'anon';
  } catch {
    return 'anon';
  }
}
