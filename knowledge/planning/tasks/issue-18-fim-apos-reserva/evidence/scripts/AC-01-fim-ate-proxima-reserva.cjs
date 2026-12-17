// AC-01: o campo Fim so oferece horarios ate o inicio da proxima reserva.
// Uso: app rodando (pnpm dev); a partir da raiz do repo:
//   node <este arquivo>           -> grava AC-01.png e AC-01-sem-reserva.png (codigo corrigido)
//   node <este arquivo> --antes   -> grava AC-01-antes.png (esperando o comportamento do bug)
// O <select> nativo nao desenha a lista aberta no Chromium headless. Para a foto,
// o script so muda o DOM da pagina: select.size = numero de opcoes. Nada disso vai para o app.
const path = require('node:path');
const { chromium } = require('playwright');

const ANTES = process.argv.includes('--antes');
const API = 'http://localhost:3001/api';
const BASE = 'http://localhost:5173';
const OUT = path.join(__dirname, '..');
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + 86400000));
const at = (hhmm) => new Date(`${date}T${hhmm}:00-03:00`).toISOString();
const range = (from, to) => {
  const out = [];
  for (let m = from; m <= to; m += 30) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}`);
  return out;
};

async function call(method, route, userId, body) {
  const res = await fetch(`${API}${route}`, {
    method,
    headers: { 'X-User-Id': userId, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}
const assert = (c, m) => { if (!c) throw new Error(`AC-01 FALHOU: ${m}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function endOptionsAt(page, resourceId, user, hhmm) {
  await page.addInitScript((uid) => localStorage.setItem('scheduler.userId', uid), user.id);
  await page.goto(`${BASE}/agenda?resourceId=${resourceId}&date=${date}`);
  await page.getByText('Livre').first().waitFor();
  await page.locator('li', { has: page.locator(`text=/^${hhmm}/`) }).first().locator('button').click();
  const select = page.locator('form select');
  await select.waitFor();
  return (await select.locator('option').allTextContents()).map((t) => t.trim());
}

async function openList(page) {
  // So o DOM da pagina muda (para a foto): a lista do select aparece aberta.
  await page.locator('form select').evaluate((s) => { s.size = s.options.length; });
}

(async () => {
  const users = await (await fetch(`${API}/users`)).json();
  const user = users[0];
  const resources = (await call('GET', '/resources', user.id)).json;
  assert(resources.length >= 2, 'precisa de 2 recursos');
  const [withBooking, free] = resources;

  const created = await call('POST', '/reservations', user.id, { resourceId: withBooking.id, start: at('11:00'), end: at('12:00') });
  assert(created.status === 201, `criar reserva: ${created.status}`);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    const options = await endOptionsAt(page, withBooking.id, user, '10:00');
    console.log('Fim com reserva 11:00-12:00 a frente:', options.join(' '));
    const expected = ANTES ? ['10:30', '11:00', '11:30', '12:00'] : ['10:30', '11:00'];
    assert(same(options, expected), `opcoes ${JSON.stringify(options)}, esperado ${JSON.stringify(expected)}`);
    await openList(page);
    await page.screenshot({ path: path.join(OUT, ANTES ? 'AC-01-antes.png' : 'AC-01.png'), fullPage: true });

    if (!ANTES) {
      const page2 = await browser.newPage({ viewport: { width: 900, height: 700 } });
      const open = await endOptionsAt(page2, free.id, user, '10:00');
      console.log('Fim sem reserva a frente:', open.join(' '));
      assert(same(open, range(10 * 60 + 30, 14 * 60)), `sem reserva: ${JSON.stringify(open)}`);
      await openList(page2);
      await page2.screenshot({ path: path.join(OUT, 'AC-01-sem-reserva.png'), fullPage: true });
    }
    console.log('AC-01 OK', withBooking.name, date);
  } finally {
    await browser.close();
    await call('POST', `/reservations/${created.json.id}/cancel`, user.id);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
