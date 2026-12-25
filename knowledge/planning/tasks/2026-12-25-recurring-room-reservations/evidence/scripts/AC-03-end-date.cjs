// AC-03: an end date on the 4th Tuesday is included.
const { run, assert, addDays, start } = require('./series-page.cjs');

run('AC-03', async ({ fill, listed, capture }) => {
  const until = addDays(start, 22);
  await fill({ until });
  const dates = await listed();
  assert.equal(dates.length, 4);
  assert.equal(dates.at(-1), until);
  await capture('end-date');
  console.log('PASS AC-03 until', until, '=', dates.join(' '));
});
