// AC-11: move the conflicting date, skip the full one and a free one; 2 reservations are made.
const { run, assert, br, setup, rowTools, BASE } = require('./series-resolve.cjs');

run('AC-11', async (screen) => {
  const { dates, book, form, mine } = await setup('Sala Caatinga', 4);
  await book(dates[1], '10:00', '11:00');
  await book(dates[2], '08:00', '12:00');
  await book(dates[2], '12:00', '16:00');
  await book(dates[2], '16:00', '20:00');
  await screen.open();
  await screen.fill(form);
  const { row, status, skip, pick, confirm, say } = rowTools(screen);
  await pick(dates[1], '14:00–15:00');
  await status(dates[1], 'Horário trocado');
  await skip(dates[2]);
  await skip(dates[0]);
  await status(dates[0], 'Pulada');
  await status(dates[2], 'Pulada');
  await say('2 datas serão reservadas');
  await screen.capture('choices');
  await confirm();
  await say('2 reservas criadas');
  assert.equal(await screen.rows.count(), 0, 'the review is still on screen');
  await screen.capture('created');

  const booked = (await mine()).map((r) => `${r.start} ${r.seriesId ? 'series' : 'single'}`);
  assert.deepEqual(booked, [
    `${dates[1]}T17:00:00.000Z series`,
    `${dates[3]}T13:00:00.000Z series`,
  ]);
  await screen.page.goto(`${BASE}/minhas-reservas`);
  await row(dates[1]).getByText('14:00–15:00').waitFor();
  await row(dates[3]).getByText('10:00–11:00').waitFor();
  // Exactly those 2 of the 4 dates, none after the 4th.
  const listed = await Promise.all(dates.map((date) => row(date).filter({ hasText: 'Sala Caatinga' }).count()));
  assert.deepEqual(listed, [0, 1, 0, 1]);
  assert.ok((await mine()).every((r) => r.start.slice(0, 10) <= dates[3]));
  await screen.capture('my-reservations');
  console.log('PASS AC-11 2 booked:', br(dates[1]), '14:00 and', br(dates[3]), '10:00');
});
