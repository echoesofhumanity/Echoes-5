const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../assets/js/commerce-mutation-lock.js');
const lifecycle = require('../assets/js/marketplace-stock-lifecycle.js');

function lockManager() {
  let queue = Promise.resolve();
  return { request(name, options, action) {
    assert.equal(name, 'echoes-demo-commerce-v1');
    assert.equal(options.mode, 'exclusive');
    const result = queue.then(action);
    queue = result.catch(() => {});
    return result;
  } };
}

test('two independent handlers cannot reserve the same last item or lose the winning order', async () => {
  const locks = lockManager(), errors = [];
  let orders = [];
  const stock = [{ id: 'last-item', size: null, color: null, stock: 1, price: 10 }];
  const buy = id => create(locks, e => errors.push(e))(async () => {
    const snapshot = structuredClone(orders);
    await new Promise(resolve => setImmediate(resolve));
    const order = { id, stock_version: 1, status: 'created', total_ec: 10,
      lines: [{ product_id: 'last-item', size: null, color: null, quantity: 1,
        unit_price_ec: 10, subtotal_ec: 10 }], history: [] };
    orders = lifecycle.reserve(stock, snapshot, order);
  });
  await Promise.all([buy('tab-a')(), buy('tab-b')()]);
  assert.deepEqual(orders.map(o => o.id), ['tab-a']);
  assert.equal(errors.length, 1);
  assert.equal(lifecycle.available(stock, orders, 'last-item', null, null), 0);
});

test('an unavailable lock fails closed without executing commerce mutations', async () => {
  const errors = []; let writes = 0;
  await create(undefined, e => errors.push(e))(() => { writes++; })();
  assert.equal(writes, 0);
  assert.match(errors[0].message, /Web Locks/);
});

test('double activation of the same pending control executes once and restores the control', async () => {
  const button = { disabled: false, isConnected: true }, errors = [];
  let calls = 0;
  const action = create(lockManager(), e => errors.push(e))(async () => {
    calls++;
    await new Promise(resolve => setImmediate(resolve));
  });
  const first = action({ currentTarget: button });
  assert.equal(button.disabled, true);
  await Promise.all([first, action({ currentTarget: button })]);
  assert.equal(calls, 1);
  assert.equal(button.disabled, false);
  assert.equal(errors.length, 0);
});

test('a failed action releases the lock so the next action can proceed', async () => {
  const locks = lockManager(), errors = []; let succeeded = false;
  await Promise.all([
    create(locks, e => errors.push(e))(() => { throw Error('fixture failure'); })(),
    create(locks, e => errors.push(e))(() => { succeeded = true; })(),
  ]);
  assert.equal(succeeded, true);
  assert.equal(errors.length, 1);
});
