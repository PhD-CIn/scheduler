// AC-09: booking a suggested block confirms it, removes the overlapping blocks and lists it in Minhas reservas.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-09-${name}.png`);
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

// The first day in [from, from+20) on which the room has no booking, so reruns never collide.
async function emptyDay(room, user, from) {
  for (let offset = from; offset < from + 20; offset++) {
    const taken = await api(`/resources/${room.id}/reservations?date=${day(offset)}`, user);
    if (taken.length === 0) return day(offset);
  }
  throw new Error('no empty day left; restart the scratch database');
}
const roomNamed = async (name, user) =>
  (await api('/resources?type=ROOM', user)).find((room) => room.name === name);
const book = (room, user, date, start, end) =>
  api('/reservations', user, {
    resourceId: room.id,
    start: `${date}T${start}:00-03:00`,
    end: `${date}T${end}:00-03:00`,
  });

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
    const ROOM = 'Sala Caatinga';
    const [me] = await api('/users');
    const date = await emptyDay(await roomNamed(ROOM, me), me, 20);
    const shownDate = date.split('-').reverse().join('/');
    const sent = [];
    page.on('request', (request) => {
      if (request.method() === 'POST') sent.push(request.postDataJSON());
    });

    await open();
    await search({ people: '5', duration: '60', date });
    const blocks = roomItem(ROOM).getByRole('listitem');
    await blocks.first().waitFor();
    const before = await blocks.allTextContents();
    await block(ROOM, '09:00–10:00').click();
    await main.getByText(`${ROOM} · ${shownDate} · 09:00–10:00`).waitFor();
    await submit.click();
    await main.getByText('Reserva confirmada').waitFor();
    await block(ROOM, '09:00–10:00').waitFor({ state: 'detached' });
    const gone = ['08:30–09:30', '09:00–10:00', '09:30–10:30'];
    assert.deepEqual(await blocks.allTextContents(), before.filter((text) => !gone.includes(text)));
    assert.equal(await submit.count(), 0, 'the confirmation is still on screen');
    assert.equal(sent.length, 1);
    assert.deepEqual(Object.keys(sent[0]).sort(), ['end', 'resourceId', 'start']);
    await capture('booked');
    console.log('PASS AC-09', ROOM, date, 'gone =', gone.join(' '), 'sent =', JSON.stringify(sent[0]));

    await page.getByRole('link', { name: 'Minhas reservas' }).click();
    const listed = main
      .getByRole('listitem')
      .filter({ hasText: ROOM })
      .filter({ hasText: `${shownDate} · 09:00–10:00` });
    await listed.waitFor();
    await capture('my-reservations');
    console.log('PASS AC-09 Minhas reservas ->', await listed.textContent());
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-09', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
