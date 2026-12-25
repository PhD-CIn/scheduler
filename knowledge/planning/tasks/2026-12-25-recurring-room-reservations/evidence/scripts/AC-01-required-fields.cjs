// AC-01: the empty form gives one notice per missing field and no review.
const { run, assert } = require('./series-page.cjs');

const MISSING = [
  'Escolha a sala.',
  'Escolha o horário.',
  'Escolha a duração.',
  'Escolha o dia da semana.',
  'Escolha o dia de início.',
  'Informe quantas vezes ou até quando a série vai.',
];

run('AC-01', async ({ main, rows, notices, review, capture }) => {
  await review();
  assert.deepEqual(await notices.allTextContents(), MISSING);
  assert.equal(await rows.count(), 0);
  await capture('missing-fields');
  console.log('PASS AC-01 weekly', MISSING.length, 'notices');

  await main.getByRole('radio', { name: 'Mensal' }).check();
  await review();
  const monthly = [...MISSING.slice(0, 4), 'Escolha a posição no mês.', ...MISSING.slice(4)];
  assert.deepEqual(await notices.allTextContents(), monthly);
  await capture('missing-fields-monthly');
  console.log('PASS AC-01 monthly also asks for the position');
});
