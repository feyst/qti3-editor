// Shared set-up: paths 1–3 by keyboard (as run8a, without checks), for the scripts that start from there.
export async function paths123(t) {
  const { page } = t;
  const rowKey = (label) => page.$$eval('tr[data-row]', (rs, l) => rs.find((r) => r.getAttribute('aria-label').startsWith(l))?.dataset.k, label);
  await page.waitForTimeout(200);
  await t.focus(await rowKey('Section Section A')); await t.focus('pkg-list');
  for (let i = 0; i < 2; i++) { await t.key('Space'); await t.key('ArrowDown'); } await t.key('Space'); await t.key('Enter');
  await t.focus(await rowKey('Section Section A')); await t.key('Insert');
  await t.focus('pkg-list'); for (let i = 0; i < 2; i++) await t.key('ArrowDown');
  for (let i = 0; i < 5; i++) { await t.key('ArrowDown'); await t.key('Space'); } await t.key('Enter');
  await t.focus(await rowKey('Section Section B')); await t.key('Enter');
  await t.focus('p-select'); await t.type('3'); await t.key('Tab'); await t.focus('p-shuffle'); await t.key('Space');
  await t.focus(await rowKey('Test Mixed practice')); await t.key('Enter'); await t.focus('p-max'); await t.type('30'); await t.key('Tab');
  await t.focus(await rowKey('Section Section A')); await t.key('Enter'); await page.selectOption('[data-k="sc-max-attempts"]', '2'); await t.check('setup');
  return rowKey;
}
