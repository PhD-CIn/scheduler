// AC-07: today's reservation rules apply to a series; also, a taken date is listed as "Conflito" (R8).
const { run, api, assert, addDays, br, start, VALID } = require('./series-page.cjs');

run('AC-07', async ({ main, rows, fill, listed, open, capture }) => {
  await fill({ time: '19:00', duration: '120' });
  await main
    .getByText('Reservations must fit within business hours (08:00-20:00 America/Sao_Paulo) on a single day')
    .waitFor();
  assert.equal(await rows.count(), 0);
  await capture('business-hours');
  console.log('PASS AC-07 19:00 + 2h -> business hours notice, no review');

  const users = await api('/users');
  const [, other] = users;
  const room = (await api('/resources?type=ROOM', other)).find((r) => r.name === VALID.room);
  const taken = addDays(start, 8);
  const booked = await api(`/resources/${room.id}/reservations?date=${taken}`, other);
  if (booked.length === 0) {
    await api('/reservations', other, {
      resourceId: room.id,
      start: `${taken}T10:30:00-03:00`,
      end: `${taken}T11:30:00-03:00`,
    });
  }
  await open();
  await fill();
  await listed();
  // A row also holds its actions since S2, so read the status on its own.
  const statuses = await rows.getByText(/^(Livre|Conflito)$/).allTextContents();
  assert.deepEqual(statuses, ['Livre', 'Conflito', 'Livre', 'Livre']);
  assert.match(await rows.nth(1).textContent(), new RegExp(br(taken)));
  await capture('conflict');
  console.log('PASS R8 overlap on', taken, '-> Conflito, others Livre');
});
