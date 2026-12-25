// AC-16: "Cancelar datas futuras" cancels the 3 future dates and leaves the past one.
const { run, api, ensureSingle, assert, br, BASE } = require('./series-mine.cjs');

run('AC-16', async ({ page, main, rows, row, capture, data }) => {
  const { future, past, cancelled, userId, seriesId } = data;
  await ensureSingle(userId);
  await page.goto(`${BASE}/minhas-reservas`);
  const all = () => row(future[1]).getByRole('button', { name: 'Cancelar datas futuras' });
  await all().waitFor();
  assert.equal(await row(cancelled).getByRole('button').count(), 0);

  // Saying no to the question cancels nothing.
  let question;
  page.once('dialog', (dialog) => {
    question = dialog.message();
    return dialog.dismiss();
  });
  await all().click();
  assert.equal(question, 'Cancelar todas as datas futuras desta série?');
  assert.equal(await main.getByText('Cancelada').count(), 1);
  await capture('before');

  page.once('dialog', (dialog) => dialog.accept());
  await all().click();
  for (const date of future) await row(date).getByText('Cancelada').waitFor();
  assert.equal(await main.getByRole('button', { name: 'Cancelar datas futuras' }).count(), 0);
  const single = rows.filter({ hasText: 'Sala Atlântico' });
  assert.equal(await single.getByText('Cancelada').count(), 0);
  await capture('cancel-future');
  console.log('PASS AC-16 cancelled', future.map(br).join(' '), '; the single reservation stays');

  await main.getByRole('tab', { name: 'Anteriores' }).click();
  await row(past).getByText('Série', { exact: true }).waitFor();
  assert.equal(await row(past).getByText('Cancelada').count(), 0);
  assert.equal(await row(past).getByRole('button').count(), 0);
  await capture('past');
  console.log('PASS AC-16 past date', br(past), 'has no "Cancelada" mark');

  const again = await api(`/reservation-series/${seriesId}/cancel`, userId, {});
  assert.equal(again.status, 422);
  console.log('PASS AC-16 nothing left: 422', again.json.message);
});
