export function badnetEventId(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || !['badnet.fr', 'www.badnet.fr'].includes(url.hostname) || url.port || url.username || url.password) return null;
    const id = url.searchParams.get('eventid');
    return id && /^\d{1,10}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
