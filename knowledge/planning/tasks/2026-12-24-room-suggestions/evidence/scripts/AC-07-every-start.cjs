// AC-07: with Pantanal booked 12:00-20:00, it shows exactly the five 2-hour blocks of the PRD example.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-07-${name}.png`);
// A calendar day in São Paulo, counted from today.
const day = (offset) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    Date.now() + offset * 86_400_000,
  );

// Books Sala Pantanal 12:00-20:00 through the API; a 409 means an earlier run already did.
async function bookAfternoon(date) {
  const get = async (url, headers) => (await fetch(`${BASE}/api${url}`, { headers })).json();
  const [user] = await get('/users');
  const rooms = await get('/resources?type=ROOM', { 'X-User-Id': user.id });
  const room = rooms.find((r) => r.name === 'Sala Pantanal');
  for (const [start, end] of [['12:00', '16:00'], ['16:00', '20:00']]) {
    const response = await fetch(`${BASE}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Id': user.id },
      body: JSON.stringify({
        resourceId: room.id,
        start: `${date}T${start}:00-03:00`,
        end: `${date}T${end}:00-03:00`,
      }),
    });
    assert.ok([201, 409].includes(response.status), `booking answered ${response.status}`);
    console.log('AC-07 precondition', date, `${start}-${end}`, response.status);
  }
}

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
    await bookAfternoon(day(107));
    await open();
    await search({ people: '4', duration: '120', date: day(107) });
    await blocksOf('Sala Pantanal').first().waitFor();
    const blocks = await blocksOf('Sala Pantanal').allTextContents();
    assert.deepEqual(blocks, ['08:00–10:00', '08:30–10:30', '09:00–11:00', '09:30–11:30', '10:00–12:00']);
    await capture('every-start');
    console.log('PASS AC-07', 'Sala Pantanal =', blocks);
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-07', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
