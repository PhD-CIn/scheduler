// AC-05: five rooms without "Sala Sem Capacidade"; its Agenda still has free slots.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-05-${name}.png`);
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
    await search({ people: '1', duration: '60', date: day(105) });
    await rooms.first().waitFor();
    const names = await rooms.allTextContents();
    assert.equal(names.length, 5);
    assert.ok(!names.includes('Sala Sem Capacidade'));
    await capture('suggestions');
    console.log('PASS AC-05', 'suggested =', names);

    await page.getByRole('link', { name: 'Agenda' }).click();
    await page.getByRole('combobox', { name: 'Recurso' }).selectOption({ label: 'Sala Sem Capacidade' });
    await page.getByLabel('Data', { exact: true }).fill(day(105));
    const free = page.getByRole('button', { name: /Livre/ });
    await free.first().waitFor();
    await capture('agenda');
    console.log('PASS AC-05', 'free slots in the Agenda of Sala Sem Capacidade =', await free.count());
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-05', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
