// AC-06: 0 people and a past date each show their message and no results; the duration select lists
// exactly the 8 values under "Duração (máx. 4 h)".
// A native <select> popup is not drawn in headless screenshots, so the script sets size=8 on the
// real select to show its own option list in the image; options are read from the DOM as well.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, yesterday } = require('./_temp-api.cjs');

runAc('06', 'form-limits', async ({ page, base, shot }) => {
  await page.goto(`${base}/encontrar-sala`);
  await page.getByLabel('Pessoas').fill('0');
  await page.getByLabel('Data').fill(yesterday);
  await page.getByText('Informe um número inteiro de pessoas, a partir de 1.').waitFor();
  await page.getByText('Escolha hoje ou uma data futura.').waitFor();
  assert((await page.getByRole('heading', { level: 2 }).count()) === 0, 'results shown');
  assert((await page.getByText('Carregando…').count()) === 0, 'a search ran');

  const select = page.getByLabel('Duração (máx. 4 h)');
  const options = await select.locator('option').allInnerTexts();
  const expected = ['0,5 h', '1 h', '1,5 h', '2 h', '2,5 h', '3 h', '3,5 h', '4 h'];
  assert(JSON.stringify(options) === JSON.stringify(expected), `options: ${options}`);
  await select.evaluate((el) => el.setAttribute('size', String(el.options.length)));
  await page.screenshot({ path: shot(), fullPage: true });
  console.log('date', yesterday, '| options:', options.join(', '));
});
