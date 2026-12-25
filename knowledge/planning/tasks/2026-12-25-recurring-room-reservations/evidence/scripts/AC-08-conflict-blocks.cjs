// AC-08: the taken date says "Conflito" and offers exactly that day's free 1-hour blocks.
const { run, assert, br, setup, hourBlocks, rowTools } = require('./series-resolve.cjs');

run('AC-08', async (screen) => {
  const { dates, book, form } = await setup('Sala Caatinga', 1);
  await book(dates[1], '10:00', '11:00');
  await screen.open();
  await screen.fill(form);
  const { row, status } = rowTools(screen);
  await status(dates[1], 'Conflito');
  for (const date of [dates[0], dates[2], dates[3]]) await status(date, 'Livre');
  const expected = hourBlocks([['10:00', '11:00']]);
  await row(dates[1]).getByRole('button', { name: expected[0] }).waitFor();
  const offered = (await row(dates[1]).getByRole('button').allTextContents()).filter((t) => t !== 'Pular');
  assert.deepEqual(offered, expected);
  assert.deepEqual(await row(dates[0]).getByRole('button').allTextContents(), ['Pular']);
  await screen.capture('conflict-blocks');
  console.log('PASS AC-08', br(dates[1]), 'Conflito,', offered.length, 'blocks; the others Livre');
});
