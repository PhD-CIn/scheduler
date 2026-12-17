// AC-03: search 5 people, 30 min, today. Before 19:30 no block starts at or before now;
// from 19:30 on, the R9 message for today.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, nowInTz, today } = require('./_temp-api.cjs');

runAc('03', 'today-past-hidden', async ({ page, base, search, shot }) => {
  await page.goto(`${base}/encontrar-sala`);
  await search(5, '0,5 h', today);
  const clock = nowInTz();
  const hhmm = clock.split(' ')[1].slice(0, 5);
  const r9 = 'Nenhuma sala está livre por 0,5 h neste dia. Tente uma duração menor ou outro dia.';
  if (hhmm >= '19:30') {
    await page.getByText(r9).waitFor();
    assert((await page.getByRole('heading', { level: 2 }).count()) === 0, 'rooms listed after 19:30');
    console.log(`clock ${clock} (America/Sao_Paulo) >= 19:30: R9 message shown`);
  } else {
    await page.getByRole('heading', { level: 2 }).first().waitFor();
    const starts = await page.locator('button[aria-expanded]').evaluateAll((bs) => bs.map((b) => b.textContent.split('–')[0]));
    assert(starts.every((s) => s > hhmm), `block starts at or before ${hhmm}: ${starts}`);
    console.log(`clock ${clock} (America/Sao_Paulo); earliest start ${starts.sort()[0]}`);
  }
  await page.screenshot({ path: shot(), fullPage: true });
});
