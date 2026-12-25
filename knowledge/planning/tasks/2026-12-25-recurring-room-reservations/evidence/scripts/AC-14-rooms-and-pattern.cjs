// AC-14: in Swagger, a series of an equipment and a date outside the pattern are refused.
const { run, assert, setup, api } = require('./series-resolve.cjs');

run('AC-14', async ({ page }) => {
  const { me, room, dates, mine } = await setup('Auditório Amazônia', 2);
  const { json: resources } = await api('/resources', me.id);
  const equipment = resources.find((r) => r.type === 'EQUIPMENT');
  const body = {
    resourceId: room.id,
    time: '10:00',
    durationMinutes: 60,
    frequency: 'weekly',
    weekday: 2,
    startDate: dates[0],
    count: 4,
    bookings: [{ date: dates[0], time: '10:00' }],
  };
  const base = process.env.BASE_URL ?? 'http://localhost:5173';
  await page.goto(`${base}/api/docs`);
  await page.getByRole('button', { name: 'Authorize' }).first().click();
  const dialog = page.locator('.dialog-ux');
  await dialog.locator('input').fill(me.id);
  await dialog.getByRole('button', { name: 'Apply credentials' }).click();
  await dialog.getByRole('button', { name: 'Close' }).last().click();

  const operation = page.locator('#operations-reservation-series-SeriesController_create');
  await operation.locator('.opblock-summary-control').click();
  await operation.getByRole('button', { name: 'Try it out' }).click();

  const refused = async (payload, message, file) => {
    await operation.locator('textarea').fill(JSON.stringify(payload, null, 2));
    await operation.getByRole('button', { name: 'Execute' }).click();
    const live = operation.locator('.live-responses-table');
    await live.getByText(message).waitFor();
    const status = await live.locator('.response .response-col_status').first().innerText();
    assert.equal(status.trim(), '400');
    await live.screenshot({ path: `${__dirname}/../AC-14-${file}.png` });
    console.log('PASS AC-14', status.trim(), message);
  };

  await refused(
    { ...body, resourceId: equipment.id },
    'Recurring reservations are only available for rooms',
    'equipment',
  );
  await refused(
    { ...body, bookings: [{ date: dates[0], time: '10:00' }, { date: addDay(dates[0]), time: '10:00' }] },
    'Date does not belong to the recurrence pattern',
    'outside-pattern',
  );
  assert.equal((await mine()).length, 0);
});

function addDay(date) {
  return new Date(Date.parse(`${date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}
