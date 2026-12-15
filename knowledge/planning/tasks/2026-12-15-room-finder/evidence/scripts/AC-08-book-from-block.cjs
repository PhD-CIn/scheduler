// AC-08: book Sala Atlântico 14:00–15:00 tomorrow from a block. The confirmation names room and time;
// then "Reserva confirmada: Sala Atlântico, 14:00–15:00." shows, starts 13:30, 14:00 and 14:30 are gone,
// and "Minhas reservas" lists the booking.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('08', 'book-from-block', async ({ page, base, search, roomCard, blocksOf, shot }) => {
  await page.goto(`${base}/encontrar-sala`);
  await search(5, '1 h', tomorrow);
  const card = roomCard('Sala Atlântico');
  await card.getByRole('button', { name: '14:00–15:00' }).click();
  await card.getByText('Reservar Sala Atlântico, 14:00–15:00?').waitFor();
  await page.screenshot({ path: shot('-1-confirm'), fullPage: true });

  await card.getByRole('button', { name: 'Confirmar' }).click();
  await page.getByText('Reserva confirmada: Sala Atlântico, 14:00–15:00.').waitFor();
  await card.getByRole('button', { name: '14:00–15:00' }).waitFor({ state: 'detached' });
  const starts = (await blocksOf('Sala Atlântico')).map((b) => b.split('–')[0]);
  for (const s of ['13:30', '14:00', '14:30']) assert(!starts.includes(s), `Atlântico still lists ${s}`);
  await page.screenshot({ path: shot(), fullPage: true });

  await page.getByRole('link', { name: 'Minhas reservas' }).click();
  const [y, m, d] = tomorrow.split('-');
  const row = page.getByRole('listitem').filter({ hasText: 'Sala Atlântico' }).filter({ hasText: `${d}/${m}/${y} · 14:00–15:00` });
  await row.waitFor();
  await page.screenshot({ path: shot('-2-minhas-reservas'), fullPage: true });
  console.log('Atlântico starts after booking', starts.join(' '));
  console.log('Minhas reservas row:', (await row.innerText()).replace(/\s+/g, ' '));
});
