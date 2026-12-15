// AC-02: with tomorrow's Atlântico 10:00–11:00 and Caatinga 08:00–20:00 booked, Caatinga is absent;
// Atlântico shows 09:00–10:00 and 11:00–12:00 but no 09:30, 10:00 or 10:30 start, in 30-minute steps.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('02', 'busy-and-full-rooms', async ({ page, base, book, search, roomCard, blocksOf, shot }) => {
  await book('Sala Atlântico', tomorrow, '10:00', '11:00');
  await book('Sala Caatinga', tomorrow, '08:00', '12:00');
  await book('Sala Caatinga', tomorrow, '12:00', '16:00');
  await book('Sala Caatinga', tomorrow, '16:00', '20:00');

  await page.goto(`${base}/encontrar-sala`);
  await search(5, '1 h', tomorrow);
  await roomCard('Sala Atlântico').waitFor();

  const names = await page.getByRole('heading', { level: 2 }).allInnerTexts();
  assert(!names.includes('Sala Caatinga'), `Caatinga listed: ${names}`);
  const blocks = await blocksOf('Sala Atlântico');
  assert(blocks.includes('09:00–10:00') && blocks.includes('11:00–12:00'), `Atlântico blocks: ${blocks}`);
  const starts = blocks.map((b) => b.split('–')[0]);
  for (const s of ['09:30', '10:00', '10:30']) assert(!starts.includes(s), `Atlântico lists start ${s}`);
  const minutes = starts.map((s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3)));
  assert(minutes.every((m) => m % 30 === 0), `starts not on 30-minute steps: ${starts}`);

  await page.screenshot({ path: shot(), fullPage: true });
  console.log('rooms', names.join(', '));
  console.log('Sala Atlântico starts', starts.join(' '));
});
