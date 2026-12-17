// AC-05: with tomorrow's Amazônia 10:00–12:00, 14:00–16:00, 18:00–19:00 booked, 13 people, 4 h, tomorrow shows
// "Nenhuma sala está livre por 4 h neste dia. Tente uma duração menor ou outro dia." and no room list.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('05', 'no-free-block', async ({ page, base, book, search, shot }) => {
  await book('Auditório Amazônia', tomorrow, '10:00', '12:00');
  await book('Auditório Amazônia', tomorrow, '14:00', '16:00');
  await book('Auditório Amazônia', tomorrow, '18:00', '19:00');
  const text = 'Nenhuma sala está livre por 4 h neste dia. Tente uma duração menor ou outro dia.';
  await page.goto(`${base}/encontrar-sala`);
  await search(13, '4 h', tomorrow);
  await page.getByText(text).waitFor();
  assert((await page.getByRole('heading', { level: 2 }).count()) === 0, 'room list shown');
  await page.screenshot({ path: shot(), fullPage: true });
  console.log('message:', text);
});
