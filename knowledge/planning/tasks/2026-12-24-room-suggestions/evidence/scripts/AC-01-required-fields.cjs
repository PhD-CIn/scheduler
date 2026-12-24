// AC-01: the day starts as today; an empty search gives three notices and no results.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-01-${name}.png`);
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
    await date.waitFor();
    assert.equal(await date.inputValue(), day(0));
    await capture('prefilled');
    console.log('PASS AC-01', 'day field =', await date.inputValue());

    await date.fill('');
    await page.getByRole('button', { name: 'Buscar' }).click();
    for (const notice of ['Informe o número de pessoas.', 'Escolha a duração.', 'Escolha o dia.']) {
      await page.getByRole('status').filter({ hasText: notice }).waitFor();
    }
    assert.equal(await rooms.count(), 0);
    await capture('missing');
    console.log('PASS AC-01', 'notices =', await page.getByRole('status').allTextContents(), 'rooms =', 0);
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-01', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
