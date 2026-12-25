// AC-17: in Swagger, another user cannot cancel the series.
const { run, api, assert, BASE } = require('./series-mine.cjs');

run('AC-17', async ({ page, data }) => {
  const { seriesId, userId } = data;
  const { json: users } = await api('/users');
  const other = users.find((user) => user.id !== userId);
  const mine = async () =>
    (await api('/me/reservations?scope=upcoming', userId)).json.filter((r) => r.seriesId === seriesId);
  const statuses = (await mine()).map((r) => r.status);

  await page.goto(`${BASE}/api/docs`);
  await page.getByRole('button', { name: 'Authorize' }).first().click();
  const dialog = page.locator('.dialog-ux');
  await dialog.locator('input').fill(other.id);
  await dialog.getByRole('button', { name: 'Apply credentials' }).click();
  await dialog.getByRole('button', { name: 'Close' }).last().click();

  const operation = page.locator('.opblock', { hasText: '/api/reservation-series/{id}/cancel' });
  await operation.locator('.opblock-summary-control').click();
  await operation.getByRole('button', { name: 'Try it out' }).click();
  await operation.locator('input[placeholder="id"]').fill(seriesId);
  await operation.getByRole('button', { name: 'Execute' }).click();

  const live = operation.locator('.live-responses-table');
  await live.getByText('Only the owner can cancel this reservation').waitFor();
  assert.equal(await live.locator('.response .response-col_status').first().innerText().then((t) => t.trim()), '403');
  assert.deepEqual((await mine()).map((r) => r.status), statuses);
  await operation.locator('.responses-wrapper').screenshot({ path: `${__dirname}/../AC-17-not-owner.png` });
  console.log('PASS AC-17', other.name, 'got 403 and nothing changed');

  const unknown = await api('/reservation-series/00000000-0000-4000-8000-000000000000/cancel', userId, {});
  assert.equal(unknown.status, 404);
  assert.equal(unknown.json.message, 'Series not found');
  assert.equal((await api('/reservation-series/abc/cancel', userId, {})).status, 400);
  assert.equal((await api(`/reservation-series/${seriesId}/cancel`, undefined, {})).status, 401);
  console.log('PASS AC-17 unknown series 404, bad id 400, no user 401');
});
