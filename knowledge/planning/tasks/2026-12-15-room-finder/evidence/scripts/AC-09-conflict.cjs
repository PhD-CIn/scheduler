// AC-09: with a block's confirmation open, another user books the same block through the API; clicking
// "Confirmar" shows "Este horário acabou de ser reservado por outra pessoa." and the block disappears.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { execFileSync } = require('node:child_process');
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('09', 'conflict', async ({ page, base, other, search, roomCard, blocksOf, shot, at }) => {
  const roomName = 'Sala Atlântico';
  await page.goto(`${base}/encontrar-sala`);
  await search(5, '1 h', tomorrow);
  const card = roomCard(roomName);
  await card.getByRole('button', { name: '15:00–16:00' }).click();
  await card.getByText(`Reservar ${roomName}, 15:00–16:00?`).waitFor();

  const rooms = JSON.parse(execFileSync('curl', ['-sS', '-H', `X-User-Id: ${other.id}`, 'http://localhost:3102/api/resources?type=ROOM']));
  const body = JSON.stringify({ resourceId: rooms.find((r) => r.name === roomName).id, start: at(tomorrow, '15:00'), end: at(tomorrow, '16:00') });
  const out = execFileSync('curl', ['-sS', '-w', '\nHTTP %{http_code}', '-X', 'POST', '-H', `X-User-Id: ${other.id}`, '-H', 'Content-Type: application/json', '--data-raw', body, 'http://localhost:3102/api/reservations']).toString();
  assert(out.endsWith('HTTP 201'), `other user's booking failed: ${out}`);

  await card.getByRole('button', { name: 'Confirmar' }).click();
  await page.getByText('Este horário acabou de ser reservado por outra pessoa.').waitFor();
  await card.getByRole('button', { name: '15:00–16:00' }).waitFor({ state: 'detached' });
  const starts = (await blocksOf(roomName)).map((b) => b.split('–')[0]);
  assert(!starts.includes('15:00'), 'block 15:00 still listed');
  await page.screenshot({ path: shot(), fullPage: true });
  console.log(`curl as ${other.name}:`, out.split('\n').at(-1));
  console.log('Atlântico starts after conflict', starts.join(' '));
});
