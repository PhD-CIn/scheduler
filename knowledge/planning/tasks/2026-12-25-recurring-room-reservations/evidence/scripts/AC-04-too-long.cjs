// AC-04: 30 weekly times go beyond 6 months.
const { run, start } = require('./series-page.cjs');

run('AC-04', async ({ fill, notice, capture }) => {
  await fill({ count: '30' });
  await notice('A última data deve ser no máximo 6 meses depois do início.');
  await capture('too-long');
  console.log('PASS AC-04 30 times from', start);
});
