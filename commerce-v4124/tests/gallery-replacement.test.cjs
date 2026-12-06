const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { prepare } = require('../assets/js/gallery-replacement.js');

test('duplicate replacement is rejected before the current gallery or cover changes', async () => {
  const a = { url: 'a' }, b = { url: 'b' }, images = [a, b];
  await assert.rejects(prepare(images, a, { url: 'b' }, a, x => x.url), /duplicate_gallery_image/);
  assert.deepEqual(images, [a, b]);
  assert.equal(images[0], a);
});

test('failed image encoding leaves the existing gallery intact', async () => {
  const a = { url: 'a' }, images = [a];
  await assert.rejects(prepare(images, a, { url: 'unreadable' }, a, async () => {
    throw Error('read failed');
  }), /read failed/);
  assert.equal(images[0], a);
});

test('saved replacement retains the actual old image content in version history', async () => {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/synthetic-publication-registry.js'), 'utf8'), sandbox);
  const map = new Map();
  const registry = sandbox.EchoesSyntheticPublicationRegistry.create({
    getItem: key => map.get(key), setItem: (key, value) => map.set(key, value),
  }, { eligible: () => true });
  const a = { url: 'a' }, b = { url: 'b' }, c = { url: 'c' };
  const content = { a: 'data:image/png;base64,YQ==', b: 'data:image/png;base64,Yg==', c: 'data:image/png;base64,Yw==' };
  const state = { ownerId: 'producer', version: 1, placed: false };
  const details = { images: [content.a, content.b], cover: 0,
    variants: [{ id: 'v', stock: 1, price_ec: 100, color: '', size: '' }], story: null };
  registry.save(state, 'product', details);
  const plan = await prepare([a, b], a, c, a, x => content[x.url]);
  registry.save({ ...state, version: 2 }, 'product', { ...details, images: plan.encoded, cover: plan.coverIndex });
  assert.equal(registry.read()[0].details.images[0], content.c);
  assert.equal(registry.history('producer', 'product').find(v => v.version === 1).details.images[0], content.a);
  assert.equal(plan.cover, c);
});
