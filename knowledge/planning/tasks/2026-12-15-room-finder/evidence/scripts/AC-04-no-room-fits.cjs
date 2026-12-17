// AC-04: 50 people, 1 h, tomorrow shows "Nenhuma sala comporta 50 pessoas. A maior sala comporta 40 pessoas." and no room list.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('04', 'no-room-fits', async ({ page, base, search, shot }) => {
  const text = 'Nenhuma sala comporta 50 pessoas. A maior sala comporta 40 pessoas.';
  await page.goto(`${base}/encontrar-sala`);
  await search(50, '1 h', tomorrow);
  await page.getByText(text).waitFor();
  assert((await page.getByRole('heading', { level: 2 }).count()) === 0, 'room list shown');
  await page.screenshot({ path: shot(), fullPage: true });
  console.log('message:', text);
});
