// AC-05: an end date on the first matching date leaves a single date.
const { run, addDays, start } = require('./series-page.cjs');

run('AC-05', async ({ fill, notice, capture }) => {
  const until = addDays(start, 1);
  await fill({ until });
  await notice('A série precisa ter pelo menos 2 datas.');
  await capture('too-short');
  console.log('PASS AC-05 until', until);
});
