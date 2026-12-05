const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
for (const [file, view, defaultHash] of [
  ['marketplace.html', 'marketplace', ''],
  ['merchandise.html', 'merchandise', ''],
  ['ec-wallet-preview.html', null, '#wallet'],
]) {
  for (const hash of ['', '#library', '#orders', '#wallet']) {
    test(`${file} retains query and ${hash || 'default destination'}`, () => {
      const html = fs.readFileSync(path.join(root, file), 'utf8');
      const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
      let result;
      const location = {
        href: `https://example.test/Echoes-5/${file}?channel=media&utm_source=qa&view=wrong${hash}`,
        search: '?channel=media&utm_source=qa&view=wrong', hash,
        replace(value) { result = new URL(value); },
      };
      vm.runInNewContext(source, { location, URL });
      assert.equal(result.origin, 'https://example.test');
      assert.equal(result.pathname, '/Echoes-5/commerce-v4124/index.html');
      assert.equal(result.searchParams.get('channel'), 'media');
      assert.equal(result.searchParams.get('utm_source'), 'qa');
      if (view) assert.equal(result.searchParams.get('view'), view);
      assert.equal(result.hash, hash || defaultHash);
    });
  }
}
