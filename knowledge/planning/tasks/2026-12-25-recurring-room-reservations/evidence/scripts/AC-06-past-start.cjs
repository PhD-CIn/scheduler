// AC-06: a start date yesterday is refused; today at a time already gone starts next week.
// Run after 08:00 America/Sao_Paulo: the API clock is real.
const { run, assert, day, addDays, weekdayOf } = require('./series-page.cjs');

const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

run('AC-06', async ({ fill, listed, notice, open, capture }) => {
  const today = day(0);
  await fill({ start: day(-1) });
  await notice('A data de início não pode estar no passado.');
  await capture('yesterday');
  console.log('PASS AC-06 start', day(-1), '-> past start notice');

  await open();
  await fill({ start: today, weekday: WEEKDAYS[weekdayOf(today)], time: '08:00' });
  const dates = await listed();
  assert.equal(dates[0], addDays(today, 7));
  assert.equal(dates.length, 4);
  await capture('today-time-gone');
  console.log('PASS AC-06 today', today, '08:00 =', dates.join(' '));
});
