// AC-02: 0 and 2.5 people show the R2 notice and no results.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-02-${name}.png`);
// A calendar day in São Paulo, counted from today.
const day = (offset) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    Date.now() + offset * 86_400_000,
  );

(async () => {
  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  const people = page.getByRole('spinbutton', { name: 'Pessoas' });
  const duration = page.getByRole('combobox', { name: 'Duração' });
  const date = page.getByLabel('Dia', { exact: true });
  const rooms = page.getByRole('main').getByRole('heading', { level: 2 });
  const blocksOf = (room) =>
    page
      .getByRole('main')
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: room }) })
      .getByRole('listitem');
  const open = async () => {
    await page.goto(BASE);
    await page.getByRole('link', { name: 'Sugestões' }).click();
  };
  const search = async (values) => {
    await people.fill(values.people);
    await duration.selectOption(values.duration);
    await date.fill(values.date);
    await page.getByRole('button', { name: 'Buscar' }).click();
  };
  const capture = (name) => page.screenshot({ path: shot(name), fullPage: true });
  try {
    await open();
    const notice = 'O número de pessoas deve ser um número inteiro, a partir de 1.';
    for (const [value, name] of [['0', 'zero'], ['2.5', 'fraction']]) {
      await search({ people: value, duration: '60', date: day(102) });
      await page.getByRole('status').filter({ hasText: notice }).waitFor();
      assert.equal(await people.inputValue(), value);
      assert.equal(await rooms.count(), 0);
      await capture(name);
      console.log('PASS AC-02', 'people =', value, '->', await page.getByRole('status').allTextContents(), 'rooms =', 0);
    }
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-02', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
