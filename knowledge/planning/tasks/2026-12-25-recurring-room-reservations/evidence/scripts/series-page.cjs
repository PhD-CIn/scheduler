// Shared by the AC-0*.cjs scripts: opens /serie, fills the form and reads the review.
// Rerun: start-scratch.sh, then NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <AC script>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const DAY_MS = 86_400_000;

// A calendar day in São Paulo, counted from today.
const day = (offset) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now() + offset * DAY_MS);
const addDays = (date, days) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const weekdayOf = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
const br = (date) => date.split('-').reverse().join('/');

// S of the plan: the first Monday at least 7 days ahead.
let start = day(7);
while (weekdayOf(start) !== 1) start = addDays(start, 1);

const api = async (url, user, body) => {
  const response = await fetch(`${BASE}/api${url}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(user && { 'X-User-Id': user.id }) },
    body: body && JSON.stringify(body),
  });
  assert.ok(response.ok, `${url} answered ${response.status}`);
  return response.json();
};

// Every field of a form that gives a review; each script overrides what it needs.
const VALID = {
  room: 'Sala Cerrado',
  time: '10:00',
  duration: '60',
  frequency: 'Semanal',
  weekday: 'Terça-feira',
  start,
  count: '4',
};

async function run(id, scenario) {
  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  const main = page.getByRole('main');
  const select = (name) => main.getByRole('combobox', { name });
  const rows = main.getByRole('listitem');
  const notices = main.getByRole('status');

  const open = async () => {
    await page.goto(BASE);
    await page.getByRole('link', { name: 'Reserva recorrente' }).click();
    await select('Sala').getByRole('option', { name: VALID.room }).waitFor({ state: 'attached' });
  };
  const review = () => main.getByRole('button', { name: 'Revisar datas' }).click();
  const fill = async (over = {}) => {
    const values = { ...VALID, ...over };
    await select('Sala').selectOption({ label: values.room });
    await select('Horário').selectOption(values.time);
    await select('Duração').selectOption(values.duration);
    await main.getByRole('radio', { name: values.frequency }).check();
    if (values.ordinal) await select('Posição no mês').selectOption({ label: values.ordinal });
    await select('Dia da semana').selectOption({ label: values.weekday });
    await main.getByLabel('Início', { exact: true }).fill(values.start);
    if (values.until) {
      await main.getByRole('radio', { name: 'Até' }).check();
      await main.getByLabel('Data final').fill(values.until);
    } else {
      await main.getByRole('radio', { name: 'Vezes' }).check();
      await main.getByLabel('Número de vezes').fill(values.count);
    }
    await review();
  };
  // The listed dates, as YYYY-MM-DD.
  const listed = async () => {
    await rows.first().waitFor();
    return (await rows.allTextContents()).map((text) => {
      const [, d, m, y] = text.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      return `${y}-${m}-${d}`;
    });
  };
  const notice = async (text) => {
    await main.getByText(text, { exact: true }).waitFor();
    assert.equal(await rows.count(), 0, 'a review is on screen next to the notice');
  };
  const capture = (name) =>
    page.screenshot({ path: path.join(__dirname, '..', `${id}-${name}.png`), fullPage: true });

  try {
    await open();
    await scenario({ page, main, rows, notices, select, open, review, fill, listed, notice, capture });
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL', id, error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

module.exports = { run, api, assert, day, addDays, weekdayOf, br, start, VALID };
