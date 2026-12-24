// AC-11: the upcoming reservations of AC-09's user, run in Swagger, carry no people field.
// Run AC-09 first. Rerun: NODE_PATH=<from setup-playwright.sh> PRJ_PROVE_BROWSER=<chromium|chrome> node <this file>
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const API = process.env.API_URL ?? 'http://localhost:3001';
const SHOT = path.join(__dirname, '..', 'AC-11-no-people.png');

(async () => {
  const browser = await chromium.launch(process.env.PRJ_PROVE_BROWSER === 'chrome' ? { channel: 'chrome' } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  const operation = page.locator('#operations-reservations-ReservationsController_listMine');
  try {
    // The user the app selects by default, as in AC-09. The API has no login: X-User-Id picks the user.
    const [me] = await (await fetch(`${API}/api/users`)).json();

    await page.goto(`${API}/api/docs`);
    await page.getByRole('button', { name: 'Authorize' }).click();
    const dialog = page.locator('.modal-ux');
    await dialog.getByRole('textbox').fill(me.id);
    await dialog.getByRole('button', { name: 'Apply credentials' }).click();
    await dialog.getByRole('button', { name: 'Close' }).last().click();
    await operation.locator('.opblock-summary-control').click();
    await operation.getByRole('button', { name: 'Try it out' }).click();
    await operation.locator('select').first().selectOption('upcoming');
    const answered = page.waitForResponse((response) =>
      response.url().endsWith('/api/me/reservations?scope=upcoming'),
    );
    await operation.getByRole('button', { name: 'Execute' }).click();
    const response = await answered;
    assert.equal(response.status(), 200);
    const reservations = await response.json();

    const fromAc09 = reservations.find((r) => r.resource.name === 'Sala Caatinga');
    assert.ok(fromAc09, 'no Sala Caatinga reservation: run AC-09 first');
    const keys = JSON.stringify(reservations).match(/"[^"]+":/g);
    assert.ok(!keys.some((key) => /people|pessoa|attendee|participant|guest/i.test(key)));

    await operation.locator('.live-responses-table').waitFor();
    // Lets the whole response show in the picture instead of a scrolling box.
    await page.addStyleTag({ content: '.swagger-ui pre { max-height: none !important; }' });
    await operation.screenshot({ path: SHOT });
    console.log('PASS AC-11 keys =', Object.keys(fromAc09).join(', '), '| AC-09 start =', fromAc09.start);
  } catch (error) {
    await page.screenshot({ path: SHOT.replace(/\.png$/, '-FAIL.png'), fullPage: true });
    console.error('FAIL AC-11', error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
