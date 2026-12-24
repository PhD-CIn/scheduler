// AC-03: hint and "4 horas" visible; blocks last 4 hours, the last one 16:00-20:00.
// Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shot = (name) => path.join(__dirname, '..', `AC-03-${name}.png`);
// A calendar day in São Paulo, counted from today.
const day = (offset) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    Date.now() + offset * 86_400_000,
  );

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
    await open();
    const options = await duration.locator('option:not([value=""])').allTextContents();
    console.log('AC-03 options', options);
    assert.equal(options.length, 8);
    await search({ people: '4', duration: { index: 8 }, date: day(103) });
    await rooms.first().waitFor();
    await page.getByText('A duração vai de 30 minutos a 4 horas, em intervalos de 30 minutos.').waitFor();
    assert.equal(await duration.locator('option:checked').textContent(), '4 horas');
    for (const room of await rooms.allTextContents()) {
      const blocks = await blocksOf(room).allTextContents();
      for (const block of blocks) {
        const [from, to] = block.split('–').map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
        assert.equal(to - from, 240, `${room} ${block}`);
      }
      assert.equal(blocks.at(-1), '16:00–20:00', room);
      console.log('PASS AC-03', room, `${blocks.length} blocks, ${blocks[0]} .. ${blocks.at(-1)}`);
    }
    await capture('duration');
  } catch (error) {
    await capture('FAIL');
    console.error('FAIL AC-03', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
