// AC-13: a chosen block and a free date are taken during the review; nothing is booked, choices stay.
const { run, assert, br, setup, rowTools } = require('./series-resolve.cjs');

run('AC-13', async (screen) => {
  const { dates, book, form, mine } = await setup('Sala Atlântico', 1);
  await book(dates[1], '10:00', '11:00');
  await screen.open();
  await screen.fill(form);
  const { row, status, skip, pick, confirm } = rowTools(screen);
  await pick(dates[1], '14:00–15:00');
  await skip(dates[2]);
  await status(dates[2], 'Pulada');
  await book(dates[1], '14:00', '15:00');
  await book(dates[3], '10:00', '11:00');
  await confirm();
  // The notice also carries the traceId, so no exact match here.
  await screen.main.getByText('Nada foi reservado: uma das datas acabou de ser reservada por outra pessoa. Revise as datas marcadas.').waitFor();
  await status(dates[1], 'Conflito');
  await status(dates[3], 'Conflito');
  await status(dates[2], 'Pulada');
  await status(dates[0], 'Livre');
  assert.equal(await row(dates[1]).getByRole('button', { name: '14:00–15:00' }).count(), 0);
  await screen.capture('taken-meanwhile');
  assert.equal((await mine()).length, 0);
  console.log('PASS AC-13 409 notice;', br(dates[1]), 'and', br(dates[3]), 'Conflito;', br(dates[2]), 'still Pulada');
});
