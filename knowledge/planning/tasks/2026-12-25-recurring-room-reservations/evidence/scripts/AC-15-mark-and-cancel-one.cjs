// AC-15: series dates are listed one by one with "Série"; cancelling one leaves the others.
const { run, ensureSingle, assert, br, BASE } = require('./series-mine.cjs');

run('AC-15', async ({ page, main, rows, row, capture, data }) => {
  const { future, cancelled, userId, roomId } = data;
  await ensureSingle(userId);
  await page.goto(`${BASE}/minhas-reservas`);
  await row(future[0]).waitFor();
  assert.equal(await rows.count(), 5);
  for (const date of [...future, cancelled]) {
    await row(date).getByText('Série', { exact: true }).waitFor();
  }
  const single = rows.filter({ hasText: 'Sala Atlântico' });
  assert.equal(await single.getByText('Série', { exact: true }).count(), 0);
  assert.equal(await single.getByRole('button', { name: 'Cancelar datas futuras' }).count(), 0);

  page.once('dialog', (dialog) => dialog.accept());
  await row(future[0]).getByRole('button', { name: 'Cancelar', exact: true }).click();
  await row(future[0]).getByText('Cancelada').waitFor();
  assert.equal(await main.getByText('Cancelada').count(), 2, 'the seeded cancelled date and this one');
  await capture('mark-and-cancel-one');
  console.log('PASS AC-15 marked', future.length + 1, 'dates; cancelled only', br(future[0]));

  await page.goto(`${BASE}/agenda?resourceId=${roomId}&date=${future[1]}`);
  const slot = main.getByRole('button', { name: /^10:00/ });
  await slot.getByText('Ana Souza').waitFor();
  assert.equal(await slot.isDisabled(), true);
  await capture('agenda');
  console.log('PASS AC-15 Agenda of', br(future[1]), 'shows the date as any reservation');
});
