export function badnetEventId(value: string): string | null {
  try {
    const links = value.match(/https:\/\/[^\s<>"']+/gi);
    if (!links || links.length !== 1) return null;
    const url = new URL(links[0].replace(/[.,;!?)]+$/, ''));
    if (url.protocol !== 'https:' || !['badnet.fr', 'www.badnet.fr'].includes(url.hostname) || url.port || url.username || url.password) return null;
    const id = url.searchParams.get('eventid');
    return id && /^\d{1,10}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
