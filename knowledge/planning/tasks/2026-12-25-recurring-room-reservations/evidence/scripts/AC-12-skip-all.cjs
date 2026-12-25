// AC-12: with every date skipped there is nothing to book.
const { run, assert, setup, rowTools } = require('./series-resolve.cjs');

run('AC-12', async (screen) => {
  const { dates, form, mine } = await setup('Sala Caatinga', 5);
  await screen.open();
  await screen.fill(form);
  const { skip, confirm, say, status } = rowTools(screen);
  for (const date of dates) {
    await skip(date);
    await status(date, 'Pulada');
  }
  await say('Nenhuma data para reservar.');
  await confirm();
  await say('Nenhuma data para reservar.');
  await screen.capture('skip-all');
  assert.equal((await mine()).length, 0);
  console.log('PASS AC-12 nothing to book, nothing booked');
});
