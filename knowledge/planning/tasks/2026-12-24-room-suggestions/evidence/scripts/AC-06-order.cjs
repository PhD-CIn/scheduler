// AC-06: 5 people: Caatinga, Atlântico, Cerrado, Auditório Amazônia, in this order.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-06-${name}.png`);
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
    await search({ people: '5', duration: '60', date: day(106) });
    await rooms.first().waitFor();
    const names = await rooms.allTextContents();
    assert.deepEqual(names, ['Sala Caatinga', 'Sala Atlântico', 'Sala Cerrado', 'Auditório Amazônia']);
    await capture('order');
    console.log('PASS AC-06', 'order =', names);
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-06', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
