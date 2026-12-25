// AC-10: confirming with a conflict unresolved names the date, highlights the row and books nothing.
const { run, assert, br, setup, rowTools } = require('./series-resolve.cjs');

run('AC-10', async (screen) => {
  const { dates, book, form, mine } = await setup('Sala Caatinga', 3);
  await book(dates[1], '10:00', '11:00');
  await screen.open();
  await screen.fill(form);
  const { row, status, confirm, say } = rowTools(screen);
  await status(dates[1], 'Conflito');
  await confirm();
  await say(`Resolva os conflitos antes de confirmar: ${br(dates[1])}`);
  assert.match(await row(dates[1]).getAttribute('class'), /pending/);
  assert.doesNotMatch(await row(dates[0]).getAttribute('class'), /pending/);
  await screen.capture('unresolved');
  assert.equal((await mine()).length, 0);
  console.log('PASS AC-10 notice names', br(dates[1]), '; nothing booked');
});
