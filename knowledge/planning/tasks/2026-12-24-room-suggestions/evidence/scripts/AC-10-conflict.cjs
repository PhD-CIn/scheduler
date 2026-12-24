// AC-10: a block taken by another user shows the conflict message, keeps the three fields and drops the block.
// The second shot covers the case where that block was the last one: the message must stay on screen.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-10-${name}.png`);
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
    const CONFLICT = 'Este horário acabou de ser reservado por outra pessoa.';
    const [me, other] = await api('/users');

    const caatinga = await roomNamed('Sala Caatinga', me);
    const date = await emptyDay(caatinga, me, 40);
    await open();
    await search({ people: '5', duration: '60', date });
    await block(caatinga.name, '09:00–10:00').click();
    await submit.waitFor();
    await book(caatinga, other, date, '09:00', '10:00');
    await submit.click();
    await main.getByText(CONFLICT).waitFor();
    await block(caatinga.name, '09:00–10:00').waitFor({ state: 'detached' });
    assert.deepEqual(
      [await people.inputValue(), await duration.inputValue(), await dayField.inputValue()],
      ['5', '60', date],
    );
    assert.equal(await submit.count(), 0, 'the selection was not cleared');
    await capture('conflict');
    console.log('PASS AC-10', date, '09:00 taken by', other.name, '->', CONFLICT);

    // Only the auditorium fits 40 people; 10:00-20:00 taken leaves it one 2-hour block.
    const auditorium = await roomNamed('Auditório Amazônia', me);
    const lastDay = await emptyDay(auditorium, me, 80);
    for (const [start, end] of [['10:00', '14:00'], ['14:00', '18:00'], ['18:00', '20:00']]) {
      await book(auditorium, other, lastDay, start, end);
    }
    await open();
    await search({ people: '40', duration: '120', date: lastDay });
    await block(auditorium.name, '08:00–10:00').click();
    await submit.waitFor();
    await book(auditorium, other, lastDay, '08:00', '10:00');
    await submit.click();
    await main.getByText('Nenhum horário livre para esta busca.').waitFor();
    await main.getByText(CONFLICT).waitFor();
    await capture('conflict-last-block');
    console.log('PASS AC-10 last block', lastDay, '-> conflict message and the R8 message together');
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-10', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
