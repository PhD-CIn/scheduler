// AC-12: the Agenda still books a free slot, and still shows the conflict message for a slot just taken.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const ROOM = 'Sala Cerrado';
const CONFLICT = 'Este horário acabou de ser reservado por outra pessoa.';
const shot = (name) => path.join(__dirname, '..', `AC-12-${name}.png`);
// A calendar day in São Paulo, counted from today.
const day = (offset) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    Date.now() + offset * 86_400_000,
  );
const api = async (url, user, body) => {
  const response = await fetch(`${BASE}/api${url}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(user && { 'X-User-Id': user.id }) },
    body: body && JSON.stringify(body),
  });
  assert.ok(response.ok, `${url} answered ${response.status}`);
  return response.json();
};

// The first day from today+60 on which the room has no booking, so reruns never collide.
async function emptyDay(room, user) {
  for (let offset = 60; offset < 100; offset++) {
    const taken = await api(`/resources/${room.id}/reservations?date=${day(offset)}`, user);
    if (taken.length === 0) return day(offset);
  }
  throw new Error('no empty day left; restart the scratch database');
}

(async () => {
  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  const main = page.getByRole('main');
  const slot = (time) => main.getByRole('button', { name: new RegExp(`^${time}`) });
  const submit = main.getByRole('button', { name: 'Reservar' });
  // Scrolled to the top, so the sticky feedback does not cover any slot in the picture.
  const capture = async (label) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: shot(label), fullPage: true });
  };
  let name = 'agenda-booked';
  try {
    const [me, other] = await api('/users');
    const room = (await api('/resources?type=ROOM', me)).find((r) => r.name === ROOM);
    const date = await emptyDay(room, me);

    await page.goto(`${BASE}/agenda?resourceId=${room.id}&date=${date}`);
    await slot('09:00').click();
    await submit.click();
    await main.getByText('Reserva confirmada').waitFor();
    await main.getByRole('button', { name: `09:00 ${me.name}` }).waitFor();
    assert.equal(await submit.count(), 0, 'the selection was not cleared');
    await capture(name);
    console.log('PASS AC-12', ROOM, date, '09:00 -> Reserva confirmada');

    name = 'agenda-conflict';
    await slot('14:00').click();
    await submit.waitFor();
    await api('/reservations', other, {
      resourceId: room.id,
      start: `${date}T14:00:00-03:00`,
      end: `${date}T14:30:00-03:00`,
    });
    await submit.click();
    await main.getByText(CONFLICT).waitFor();
    await main.getByRole('button', { name: `14:00 ${other.name}` }).waitFor();
    assert.equal(await submit.count(), 0, 'the selection was not cleared');
    await capture(name);
    console.log('PASS AC-12', ROOM, date, '14:00 taken by', other.name, '->', CONFLICT);
  } catch (error) {
    await capture(`${name}-FAIL`);
    console.error('FAIL AC-12', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
