// AC-10: the header user books Sala Cerrado 09:00–10:00 tomorrow; searching 5 people, 1 h, tomorrow
// still lists Sala Atlântico 09:00–10:00, and Sala Cerrado does not list 09:00.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('10', 'own-reservation-ignored', async ({ page, base, user, book, search, roomCard, blocksOf, shot }) => {
  await book('Sala Cerrado', tomorrow, '09:00', '10:00', user.id);
  await page.goto(`${base}/encontrar-sala`);
  await search(5, '1 h', tomorrow);
  await roomCard('Sala Cerrado').waitFor();
  const header = await page.getByLabel('Usuário').locator('option:checked').innerText();
  const atlantico = await blocksOf('Sala Atlântico');
  const cerrado = (await blocksOf('Sala Cerrado')).map((b) => b.split('–')[0]);
  assert(header === user.name, `header user ${header}`);
  assert(atlantico.includes('09:00–10:00'), `Atlântico: ${atlantico}`);
  assert(!cerrado.includes('09:00'), `Cerrado lists 09:00: ${cerrado}`);
  await page.screenshot({ path: shot(), fullPage: true });
  console.log(`header user ${header}; Atlântico has 09:00–10:00; Cerrado starts ${cerrado.join(' ')}`);
});
