// AC-02: weekly Tuesdays 4 times; monthly last Friday 3 times; only weekly and monthly are offered.
const { run, assert, addDays, weekdayOf, start } = require('./series-page.cjs');

run('AC-02', async ({ main, fill, listed, open, capture }) => {
  const repetition = main.getByRole('group', { name: 'Repetição' });
  assert.deepEqual(await repetition.locator('label').allTextContents(), ['Semanal', 'Mensal']);

  await fill();
  const tuesdays = await listed();
  // S is a Monday, so the first Tuesday on or after it is the next day.
  assert.deepEqual(tuesdays, [1, 8, 15, 22].map((n) => addDays(start, n)));
  await capture('weekly');
  console.log('PASS AC-02 weekly from', start, '=', tuesdays.join(' '));

  await open();
  await fill({ frequency: 'Mensal', ordinal: 'Última', weekday: 'Sexta-feira', count: '3' });
  const fridays = await listed();
  assert.equal(fridays.length, 3);
  for (const date of fridays) {
    assert.equal(weekdayOf(date), 5, `${date} is not a Friday`);
    assert.notEqual(addDays(date, 7).slice(0, 7), date.slice(0, 7), `${date} is not the last Friday`);
  }
  assert.ok(fridays[0] >= start);
  assert.equal(new Set(fridays.map((date) => date.slice(0, 7))).size, 3);
  await capture('monthly');
  console.log('PASS AC-02 monthly last Friday =', fridays.join(' '));
});
