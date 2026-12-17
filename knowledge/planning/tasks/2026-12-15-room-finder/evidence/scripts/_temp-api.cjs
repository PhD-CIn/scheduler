// Shared helper for the S2 acceptance scripts.
// Runs the real API build (apps/api/dist/main.js) on PORT 3102 against a throwaway copy of
// apps/api/dev.db, routes the page's /api calls to it, and stops it when the script ends,
// also on failure. The user's dev.db and the API on 3001 never receive a write.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../../../../../..');
const API_DIR = path.join(ROOT, 'apps/api');
const PORT = 3102;
const API = `http://localhost:${PORT}/api`;
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const TZ = 'America/Sao_Paulo';
const EVIDENCE = path.join(__dirname, '..');

// Business day strings in America/Sao_Paulo (UTC-3, no DST).
const dayInTz = (offsetDays) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};
const today = dayInTz(0);
const tomorrow = dayInTz(1);
const yesterday = dayInTz(-1);
const at = (date, hhmm) => new Date(`${date}T${hhmm}:00-03:00`).toISOString();
const nowInTz = () =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, dateStyle: 'short', timeStyle: 'medium' }).format(new Date());

async function call(method, route, userId, body) {
  const headers = {};
  if (userId) headers['X-User-Id'] = userId;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${route}`, { method, headers, body: body && JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function startApi() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-finder-ac-'));
  const db = path.join(dir, 'dev.db');
  fs.copyFileSync(path.join(API_DIR, 'dev.db'), db);
  for (const ext of ['-wal', '-shm']) {
    const src = path.join(API_DIR, `dev.db${ext}`);
    if (fs.existsSync(src)) fs.copyFileSync(src, `${db}${ext}`);
  }
  const log = [];
  const child = spawn(process.execPath, ['dist/main.js'], {
    cwd: API_DIR,
    env: { ...process.env, PORT: String(PORT), DATABASE_URL: `file:${db}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (b) => log.push(String(b)));
  child.stderr.on('data', (b) => log.push(String(b)));
  const stop = () => {
    if (child.exitCode === null) child.kill('SIGTERM');
    fs.rmSync(dir, { recursive: true, force: true });
  };
  process.once('exit', stop);
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) break;
    const ok = await fetch(`${API}/users`).then((r) => r.ok, () => false);
    if (ok) return { stop, db };
    await new Promise((r) => setTimeout(r, 500));
  }
  stop();
  throw new Error(`API on ${PORT} did not start:\n${log.join('').slice(-2000)}`);
}

// Runs one AC: temp API, browser, page logged in as the first seed user, /api routed to 3102.
async function runAc(id, slug, scenario) {
  const shot = (suffix = '') => path.join(EVIDENCE, `AC-${id}-${slug}${suffix}.png`);
  let api;
  let browser;
  let page;
  try {
    api = await startApi();
    const users = (await call('GET', '/users')).json;
    const user = users[0];
    const other = users[1];
    const rooms = (await call('GET', '/resources?type=ROOM', user.id)).json;
    const roomId = (name) => rooms.find((r) => r.name === name).id;
    const book = async (name, date, from, to, userId = user.id) => {
      const res = await call('POST', '/reservations', userId, {
        resourceId: roomId(name),
        start: at(date, from),
        end: at(date, to),
      });
      if (res.status !== 201) throw new Error(`setup ${name} ${from}-${to}: ${res.status} ${JSON.stringify(res.json)}`);
      return res.json;
    };

    browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: TZ, locale: 'pt-BR' });
    await context.addInitScript((id) => localStorage.setItem('scheduler.userId', id), user.id);
    if (process.env.PROVE_NOW) await context.clock.setFixedTime(Date.now());
    await context.route(
      (url) => url.pathname.startsWith('/api/'),
      async (route) => {
        const url = new URL(route.request().url());
        const response = await route.fetch({ url: `http://localhost:${PORT}${url.pathname}${url.search}` });
        await route.fulfill({ response });
      },
    );
    page = await context.newPage();

    const search = async (people, durationLabel, date) => {
      await page.getByLabel('Pessoas').fill(String(people));
      await page.getByLabel('Duração (máx. 4 h)').selectOption({ label: durationLabel });
      await page.getByLabel('Data').fill(date);
    };
    const roomCard = (name) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });
    const blocksOf = async (name) => roomCard(name).locator('button[aria-expanded]').allInnerTexts();

    await scenario({ page, user, other, book, call, search, roomCard, blocksOf, shot, base: BASE, today, tomorrow, yesterday, at });
    console.log(`PASS AC-${id}`);
  } catch (error) {
    if (page) await page.screenshot({ path: shot('-FAIL'), fullPage: true }).catch(() => {});
    console.error(`FAIL AC-${id}`, error.message);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    if (api) api.stop();
  }
}

const assert = (ok, message) => {
  if (!ok) throw new Error(message);
};

module.exports = { runAc, assert, nowInTz, today, tomorrow, yesterday };
