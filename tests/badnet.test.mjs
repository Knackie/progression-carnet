import assert from 'node:assert/strict';
import test from 'node:test';
import { badnetEventId } from '../lib/badnetUrl.ts';
import { parseBadnetEvent, parseBadnetMatches, parseBadnetPlayer, parseBadnetPlayers } from '../lib/badnet.ts';

test('accepte uniquement les liens sécurisés BadNet avec identifiant de tournoi', () => {
  assert.equal(badnetEventId('https://badnet.fr/tournoi/public?eventid=51180'), '51180');
  assert.equal(badnetEventId('https://badnet.fr/tournoi/public/ebad?eventid=51180'), '51180');
  assert.equal(badnetEventId('Discover the Happy Quick Games Seniors Vétérans event on ebad: https://badnet.fr/tournoi/public/ebad?eventid=53453'), '53453');
  assert.equal(badnetEventId('Tournoi : https://badnet.fr/tournoi/public?eventid=51180.'), '51180');
  assert.equal(badnetEventId('https://badnet.fr/?eventid=1 https://badnet.fr/?eventid=2'), null);
  assert.equal(badnetEventId('https://badnet.fr.example.org/?eventid=51180'), null);
  assert.equal(badnetEventId('http://badnet.fr/?eventid=51180'), null);
  assert.equal(badnetEventId('https://badnet.fr/?eventid=abc'), null);
});

test('identifie le joueur par licence et détecte les homonymes sans ambiguïté', () => {
  const row = '<tr><td data-label="Licence">01234567</td><td data-label="Nom"><a data-regi_id="123" data-ic_a="0123456789abcdef0123456789abcdef"></a>EXEMPLE Camille</td></tr>';
  assert.deepEqual(parseBadnetPlayer(`<table>${row}</table>`, '01234567'), {
    id: '123', action: '0123456789abcdef0123456789abcdef', name: 'EXEMPLE Camille', club: '',
  });
  assert.throws(() => parseBadnetPlayer(`<table>${row}${row}</table>`, '01234567'));
  assert.throws(() => parseBadnetPlayer(`<table>${row}</table>`, '12345678'));
});

test('recherche les joueurs par nom sans accent ni ordre imposé et distingue les homonymes', () => {
  const row = (id, name, club) => `<tr><td data-label="Nom"><a data-regi_id="${id}" data-ic_a="0123456789abcdef0123456789abcdef"></a>${name}</td><td data-label="Club">${club}</td></tr>`;
  const html = `<table>${row('1', 'DUPONT Léa', 'Club A')}${row('2', 'DUPONT Léa', 'Club B')}${row('3', 'DUPONT Alice', 'Club C')}</table>`;
  assert.deepEqual(parseBadnetPlayers(html, 'lea dupont', false).map(p => [p.id, p.club]), [['1', 'Club A'], ['2', 'Club B']]);
  assert.equal(parseBadnetPlayers(html, 'Du Al', false)[0].id, '3');
  assert.equal(parseBadnetPlayers(html, 'inconnu', false).length, 0);
  assert.equal(parseBadnetPlayers(html, '!!', false).length, 0);
});

test('déduit la date et oriente les scores selon le côté du joueur', () => {
  const event = parseBadnetEvent('<h1>Tournoi</h1><a id="date-cal" data-datedata=\'{"startDate":"2026-10-31","endDate":"2026-11-01"}\'></a>');
  const html = `<div class="resultats"><table class="matchs"><tbody>
    <tr><td>12</td><td>dim.</td><td>09:12</td><td>DH A Tr 1</td>
      <td><p><a data-regi_id="999"></a>Adversaire</p></td>
      <td><a data-matchid="456">vs</a></td>
      <td><p><a data-regi_id="123"></a>Joueur <span class="points"><span class="point"><span class="icon-points win">trending_up</span><span class="win">20</span></span></span></p></td><td>9-15 10-15 (23 min)</td>
    </tr>
    <tr><td>13</td><td>dim.</td><td></td><td>DH A Tr 2</td>
      <td><p><a data-regi_id="123"></a>Joueur</p></td>
      <td><a data-matchid="457">vs</a></td>
      <td><p><a data-regi_id="999"></a>Adversaire</p></td><td>Forfait</td>
    </tr>
    </tbody></table></div>`;
  const result = parseBadnetMatches(html, '123', event.start, event.end);
  assert.deepEqual(result.matches, [{
    id: '456', date: '2026-11-01', discipline: 'double', round: 'DH A Tr 1',
    opponents: 'Adversaire', result: 'win', sets: [[15, 9], [15, 10]], pointsDelta: 20,
  }]);
  assert.equal(result.skipped, 1);
  assert.equal(parseBadnetMatches(html, '123', '2026-10-25', '2026-11-01').matches.length, 0);
  assert.equal(parseBadnetMatches(html, '123', '2026-02-31', '2026-03-01').matches.length, 0);
  assert.equal(parseBadnetMatches(html.replace('9-15 10-15 (23 min)', '9-15 10-15 2-'), '123', event.start, event.end).matches.length, 0);
  const loss = html.replace('9-15 10-15 (23 min)', '15-9 15-10 (23 min)')
    .replace('icon-points win">trending_up', 'icon-points lose">trending_down').replace('class="win">20', 'class="lose">14');
  assert.equal(parseBadnetMatches(loss, '123', event.start, event.end).matches[0].pointsDelta, -14);
  assert.equal(parseBadnetMatches(html.replace('trending_up', 'trending_down'), '123', event.start, event.end).matches[0].pointsDelta, null);
  assert.equal(parseBadnetMatches(html.replace(/<span class="points">.*?<\/span><\/span><\/span>/, ''), '123', event.start, event.end).matches[0].pointsDelta, null);
  assert.throws(() => parseBadnetMatches('<div>Réponse inattendue</div>', '123', event.start, event.end));
});
