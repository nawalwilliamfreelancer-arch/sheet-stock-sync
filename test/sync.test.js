import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readStock } from '../src/csv.js';
import { plan } from '../src/plan.js';

test('parses quotes, commas and CRLF', () => {
  const rows = parseCsv('a,b\r\n"x, y","say ""hi"""\r\n');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'say "hi"']]);
});

test('reads stock with other column names and trims skus', () => {
  const { stock, bad } = readStock('\uFEFFSKU,Name,Stock\nA-1 ,Tee,4\nB-2,Cap,-1\nC-3,Mug,abc\n');
  assert.equal(stock.get('A-1'), 4);
  assert.equal(stock.size, 1);
  assert.equal(bad.length, 2);
});

test('missing columns throws', () => {
  assert.throws(() => readStock('code,amount\nA,1\n'), /sku/);
});

test('plan only includes real changes', () => {
  const stock = new Map([['A', 5], ['B', 3], ['C', 1], ['D', 2]]);
  const bySku = new Map([
    ['A', { name: 'A', inventoryItemId: 'i1', tracked: true, stocked: true, available: 5 }],
    ['B', { name: 'B', inventoryItemId: 'i2', tracked: true, stocked: true, available: 9 }],
    ['C', { name: 'C', inventoryItemId: 'i3', tracked: false, stocked: true, available: 0 }],
  ]);
  const { changes, missing, untracked } = plan(stock, bySku);
  assert.deepEqual(changes.map((c) => [c.sku, c.from, c.to]), [['B', 9, 3]]);
  assert.deepEqual(missing, ['D']);
  assert.deepEqual(untracked, ['C']);
});
