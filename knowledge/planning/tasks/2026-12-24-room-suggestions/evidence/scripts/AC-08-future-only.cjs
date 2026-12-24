// AC-08: yesterday shows the R8 message; at 15:10, today starts run from 15:30 to 18:00.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-08-${name}.png`);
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
    await search({ people: '4', duration: '120', date: day(-1) });
    const message = page.getByText('Nenhum horário livre para esta busca. Tente outro dia ou uma duração menor.');
    await message.waitFor();
    assert.equal(await rooms.count(), 0);
    await capture('no-block');
    console.log('PASS AC-08', day(-1), '->', await message.textContent());

    // The fake clock is the browser's only, and must be set before the page opens.
    const today = day(108);
    await page.clock.setFixedTime(new Date(`${today}T15:10:00-03:00`));
    await open();
    await date.waitFor();
    assert.equal(await date.inputValue(), today);
    await search({ people: '4', duration: '120', date: today });
    await rooms.first().waitFor();
    for (const room of await rooms.allTextContents()) {
      const starts = (await blocksOf(room).allTextContents()).map((block) => block.slice(0, 5));
      assert.deepEqual(starts, ['15:30', '16:00', '16:30', '17:00', '17:30', '18:00'], room);
      console.log('PASS AC-08', today, 'at 15:10,', room, 'starts =', starts.join(' '));
    }
    await capture('today');
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-08', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
