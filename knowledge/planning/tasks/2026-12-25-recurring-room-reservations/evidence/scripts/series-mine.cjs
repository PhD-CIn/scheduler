// Shared by AC-15 to AC-17: seeds the series with series-data.ts and reads "Minhas reservas".
// Rerun: start-scratch.sh, then NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <AC script>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const root = path.resolve(__dirname, '../../../../../..');
const br = (date) => date.split('-').reverse().join('/');

// The database start-scratch.sh serves; series-data.ts refuses dev.db.
function seed() {
  const out = execFileSync('pnpm', ['--filter', 'api', 'exec', 'tsx', path.join(__dirname, 'series-data.ts')], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? `file:${os.tmpdir()}/scheduler-series.db` },
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').at(-1));
}

async function api(url, userId, body) {
  const response = await fetch(`${BASE}/api${url}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(userId && { 'X-User-Id': userId }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

// A reservation outside any series, to show that the series actions leave it alone.
async function ensureSingle(userId) {
  const { json: rooms } = await api('/resources?type=ROOM', userId);
  const room = rooms.find((r) => r.name === 'Sala Atlântico');
  const { json: mine } = await api('/me/reservations?scope=upcoming', userId);
  if (mine.some((r) => r.resource.id === room.id && r.status === 'CONFIRMED')) return;
  const date = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const { status } = await api('/reservations', userId, {
    resourceId: room.id,
    start: `${date}T15:00:00-03:00`,
    end: `${date}T16:00:00-03:00`,
  });
  assert.equal(status, 201);
}

async function run(id, scenario) {
  const data = seed();
  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  page.setDefaultTimeout(10_000);
  const main = page.getByRole('main');
  const rows = main.getByRole('listitem');
  const row = (date) => rows.filter({ hasText: br(date) });
  const capture = (name) =>
    page.screenshot({ path: path.join(__dirname, '..', `${id}-${name}.png`), fullPage: true });

  try {
    await scenario({ page, main, rows, row, capture, data });
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL', id, error.message.split('\n')[0]);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

module.exports = { run, api, ensureSingle, assert, br, BASE };
