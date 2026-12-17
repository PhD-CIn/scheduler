// AC-07: the search route rejects people=0 (400, people message), duration=300 and 45
// (400, R2 message) and a past date (422, R14 message), each body with a traceId.
// Runs real `curl` against the running API (read-only GETs) and screenshots the terminal output.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const API = process.env.API_URL ?? 'http://localhost:3001/api';
const SHOT = path.join(__dirname, '..', 'AC-07-search-validation.png');
const DURATION_MESSAGE = 'Duration must be between 30 minutes and 4 hours, in 30-minute steps';

const spDay = (offsetDays) =>
  new Date(Date.now() + offsetDays * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

function curl(args) {
  const out = execFileSync('curl', ['-s', '-w', '\n%{http_code}', ...args], { encoding: 'utf8' });
  const lines = out.trimEnd().split('\n');
  const status = Number(lines.pop());
  return { status, raw: lines.join('\n') };
}

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

(async () => {
  const user = JSON.parse(curl([`${API}/users`]).raw)[0];
  const tomorrow = spDay(1);
  const yesterday = spDay(-1);
  const cases = [
    { query: `people=0&duration=60&date=${tomorrow}`, status: 400, message: (m) => /people/.test(m) },
    { query: `people=5&duration=300&date=${tomorrow}`, status: 400, message: (m) => m === DURATION_MESSAGE },
    { query: `people=5&duration=45&date=${tomorrow}`, status: 400, message: (m) => m === DURATION_MESSAGE },
    { query: `people=5&duration=60&date=${yesterday}`, status: 422, message: (m) => m === 'The search date cannot be in the past' },
  ];

  const blocks = [];
  const failures = [];
  for (const c of cases) {
    const url = `${API}/rooms/search?${c.query}`;
    const res = curl(['-H', `X-User-Id: ${user.id}`, url]);
    const body = JSON.parse(res.raw);
    const ok = res.status === c.status && body.statusCode === c.status && c.message(body.message) && /^[0-9a-f]{32}$/.test(body.traceId ?? '');
    if (!ok) failures.push(`${c.query} -> ${res.status} ${res.raw}`);
    console.log(`${ok ? 'ok' : 'FAIL'} ${c.query} -> HTTP ${res.status} ${res.raw}`);
    blocks.push(
      `<div class="cmd">$ curl -s -H "X-User-Id: ${user.id}" "${escape(url)}"</div>` +
        `<div class="out">${escape(JSON.stringify(body, null, 2))}</div>` +
        `<div class="status ${ok ? 'pass' : 'fail'}">HTTP ${res.status} ${ok ? '(matches AC-07)' : '(DOES NOT MATCH AC-07)'}</div>`,
    );
  }

  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#1e1e1e;color:#ddd;font:14px/1.45 Menlo,monospace;padding:18px}
    h1{font-size:14px;color:#9cdcfe;margin:0 0 12px}
    .cmd{color:#4ec9b0;margin-top:14px;word-break:break-all}
    .out{white-space:pre;color:#dcdcaa}.pass{color:#6a9955}.fail{color:#f44747}
  </style><h1>AC-07 search validation: real curl against ${API} (seed user ${escape(user.name)}), tomorrow=${tomorrow}, yesterday=${yesterday} in America/Sao_Paulo</h1>${blocks.join('')}`;

  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.setContent(html);
    if (failures.length) throw new Error(failures.join(' | '));
    await page.screenshot({ path: SHOT, fullPage: true });
    console.log('PASS AC-07', cases.map((c) => c.status).join(' '));
  } catch (error) {
    await page.screenshot({ path: SHOT.replace(/\.png$/, '-FAIL.png'), fullPage: true });
    console.error('FAIL AC-07', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
