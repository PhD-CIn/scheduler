// AC-01: with "Minhas reservas" open, the same reservation is cancelled through the API;
// clicking "Cancelar" in the stale screen makes the API refuse (422) and the screen shows its message in pt-BR.
// Run: node <this file>  (app on http://localhost:5173, API on 3001)
const { chromium } = require('/private/tmp/claude-501/s/740353852420/scratchpad/pw/node_modules/playwright-core');
const path = require('node:path');

const API = 'http://localhost:3001/api';
const BASE = 'http://localhost:5173';
const call = async (method, route, userId, body) => {
  const res = await fetch(`${API}${route}`, {
    method,
    headers: { 'X-User-Id': userId, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
};

(async () => {
  const users = await (await fetch(`${API}/users`)).json();
  const me = users[0];
  const rooms = await call('GET', '/resources?type=ROOM', me.id);
  const day = new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10);
  const at = (hhmm) => new Date(`${day}T${hhmm}:00-03:00`).toISOString();
  const made = await call('POST', '/reservations', me.id, { resourceId: rooms.json[0].id, start: at('10:00'), end: at('11:00') });
  if (made.status !== 201) throw new Error(`setup failed: ${made.status} ${JSON.stringify(made.json)}`);

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  try {
    await page.addInitScript((id) => localStorage.setItem('scheduler.userId', id), me.id);
    await page.goto(`${BASE}/minhas-reservas`);
    const item = page.getByRole('listitem').filter({ hasText: rooms.json[0].name }).first();
    await item.getByRole('button', { name: 'Cancelar' }).waitFor();
    const direct = await call('POST', `/reservations/${made.json.id}/cancel`, me.id);
    console.log('cancel through API:', direct.status);
    page.once('dialog', (d) => d.accept());
    await item.getByRole('button', { name: 'Cancelar' }).click();
    const alert = page.getByRole('status').filter({ hasText: 'Só é possível cancelar' });
    await alert.waitFor();
    console.log('message on screen:', (await alert.innerText()).replace(/\n/g, ' | '));
    await page.screenshot({ path: path.join(__dirname, '..', 'AC-01.png') });
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
