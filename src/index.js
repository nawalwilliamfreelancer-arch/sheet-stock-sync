import 'dotenv/config';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { readStock } from './csv.js';
import { firstLocation, variantsBySku, setQuantities } from './shopify.js';
import { plan } from './plan.js';

const dryRun = process.argv.includes('--dry-run');
const { SOURCE, LOCATION_ID } = process.env;

if (!process.env.SHOP || !process.env.ADMIN_TOKEN || !SOURCE) {
  console.error('Set SHOP, ADMIN_TOKEN and SOURCE in .env');
  process.exit(1);
}

const text = /^https?:\/\//.test(SOURCE)
  ? await fetch(SOURCE).then((r) => {
      if (!r.ok) throw new Error(`Could not fetch source: ${r.status}`);
      return r.text();
    })
  : await readFile(SOURCE, 'utf8');

const { stock, bad } = readStock(text);
console.log(`Read ${stock.size} SKUs from source`);

const location = LOCATION_ID
  ? { id: LOCATION_ID.startsWith('gid://') ? LOCATION_ID : `gid://shopify/Location/${LOCATION_ID}`, name: LOCATION_ID }
  : await firstLocation();
console.log(`Location: ${location.name}`);

const { bySku, dupes } = await variantsBySku(location.id);
const { changes, missing, untracked } = plan(stock, bySku);

for (const c of changes) console.log(`  ${c.sku.padEnd(20)} ${String(c.from).padStart(5)} -> ${c.to}`);
console.log(`${changes.length} change(s)`);

if (!dryRun && changes.length) {
  await setQuantities(location.id, changes);

  await mkdir('reports', { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const lines = ['sku,name,from,to', ...changes.map((c) => `"${c.sku}","${c.name.replace(/"/g, '""')}",${c.from},${c.to}`)];
  await writeFile(`reports/sync-${stamp}.csv`, lines.join('\n') + '\n');
  console.log(`Updated. Report saved to reports/sync-${stamp}.csv`);
}

if (missing.length) console.log(`Not found in Shopify (${missing.length}): ${missing.join(', ')}`);
if (untracked.length) console.log(`Not tracked at this location (${untracked.length}): ${untracked.join(', ')}`);
if (dupes.size) console.log(`Same SKU on several variants, skipped: ${[...dupes].join(', ')}`);
if (bad.length) console.log(`Bad qty values: ${bad.map((b) => `${b.sku}="${b.value}"`).join(', ')}`);
