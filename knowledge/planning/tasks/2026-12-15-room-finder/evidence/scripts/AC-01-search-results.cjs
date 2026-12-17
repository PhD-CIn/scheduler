// AC-01: "Encontrar sala" active; Caatinga (6), Atlântico (8), Cerrado (12), Amazônia (40) in order
// with capacity and location; no Pantanal, no equipment; no block before 08:00 or after 20:00.
// Rerun: NODE_PATH=<playwright> PRJ_PROVE_BROWSER=chrome node <this file>
const { runAc, assert, tomorrow } = require('./_temp-api.cjs');

runAc('01', 'search-results', async ({ page, base, search, shot }) => {
  await page.goto(`${base}/recursos`);
  await page.getByRole('link', { name: 'Encontrar sala' }).click();
  await search(5, '1 h', tomorrow);
  await page.getByRole('heading', { level: 2 }).first().waitFor();

  const active = await page.getByRole('link', { name: 'Encontrar sala' }).getAttribute('aria-current');
  assert(active === 'page', `nav not active: aria-current=${active}`);
  const cards = await page.getByRole('listitem').evaluateAll((items) =>
    items.map((li) => ({
      name: li.querySelector('h2')?.textContent,
      meta: li.querySelector('p')?.textContent,
      blocks: [...li.querySelectorAll('button[aria-expanded]')].map((b) => b.textContent),
    })),
  );
  const expected = [
    ['Sala Caatinga', '6 pessoas · 3º andar'],
    ['Sala Atlântico', '8 pessoas · 2º andar'],
    ['Sala Cerrado', '12 pessoas · 3º andar'],
    ['Auditório Amazônia', '40 pessoas · Térreo'],
  ];
  assert(JSON.stringify(cards.map((c) => [c.name, c.meta])) === JSON.stringify(expected), `rooms: ${JSON.stringify(cards)}`);
  for (const card of cards) {
    for (const block of card.blocks) {
      const [start, end] = block.split('–');
      assert(start >= '08:00' && end <= '20:00', `${card.name} block ${block} outside hours`);
    }
  }
  await page.screenshot({ path: shot(), fullPage: true });
  console.log('date', tomorrow, 'nav aria-current', active);
  for (const c of cards) console.log(`${c.name} | ${c.meta} | ${c.blocks.length} blocks | first ${c.blocks[0]} | last ${c.blocks.at(-1)}`);
});
