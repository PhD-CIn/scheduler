// AC-13: with the browser clock at yesterday 07:00, confirming a block shows the API's past-start notice.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-13-${name}.png`);
// A calendar day in São Paulo, counted from today.
const day = (offset) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    Date.now() + offset * 86_400_000,
  );

(async () => {
  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  const main = page.getByRole('main');
  const people = page.getByRole('spinbutton', { name: 'Pessoas' });
  const duration = page.getByRole('combobox', { name: 'Duração' });
  const dayField = page.getByLabel('Dia', { exact: true });
  const roomItem = (name) =>
    main.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
  const block = (room, time) => roomItem(room).getByRole('button', { name: time });
  const submit = main.getByRole('button', { name: 'Reservar' });
  const open = async () => {
    await page.goto(BASE);
    await page.getByRole('link', { name: 'Sugestões' }).click();
  };
  const search = async (values) => {
    await people.fill(values.people);
    await duration.selectOption(values.duration);
    await dayField.fill(values.date);
    await page.getByRole('button', { name: 'Buscar' }).click();
  };
  // Scrolled to the top, so the sticky feedback does not cover anything in the picture.
  const capture = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: shot(name), fullPage: true });
  };
  try {
    const yesterday = day(-1);
    // The fake clock is the browser's only, and must be set before the page opens.
    await page.clock.setFixedTime(new Date(`${yesterday}T07:00:00-03:00`));
    await open();
    await search({ people: '5', duration: '60', date: yesterday });
    await block('Sala Caatinga', '08:00–09:00').click();
    await submit.click();
    await main.getByText('Reservations must start in the future').waitFor();
    await capture('past-start');
    console.log('PASS AC-13', yesterday, '08:00 -> Reservations must start in the future');
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-13', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
