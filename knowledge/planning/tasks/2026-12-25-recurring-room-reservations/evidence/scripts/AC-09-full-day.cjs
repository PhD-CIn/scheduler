// AC-09: a date booked all day has no block; only "Pular".
const { run, assert, br, setup, rowTools } = require('./series-resolve.cjs');

run('AC-09', async (screen) => {
  const { dates, book, form } = await setup('Sala Caatinga', 2);
  await book(dates[2], '08:00', '12:00');
  await book(dates[2], '12:00', '16:00');
  await book(dates[2], '16:00', '20:00');
  await screen.open();
  await screen.fill(form);
  const { row } = rowTools(screen);
  await row(dates[2]).getByText('Nenhum horário livre neste dia.').waitFor();
  assert.deepEqual(await row(dates[2]).getByRole('button').allTextContents(), ['Pular']);
  await screen.capture('full-day');
  console.log('PASS AC-09', br(dates[2]), 'no block, only Pular');
});
