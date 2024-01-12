// Work out what needs to change. Kept separate from the API calls so it can be tested.
export function plan(stock, bySku) {
  const changes = [];
  const missing = [];
  const untracked = [];

  for (const [sku, qty] of stock) {
    const v = bySku.get(sku);
    if (!v) {
      missing.push(sku);
      continue;
    }
    if (!v.tracked || !v.stocked) {
      untracked.push(sku);
      continue;
    }
    if (v.available !== qty) {
      changes.push({ sku, name: v.name, inventoryItemId: v.inventoryItemId, from: v.available, to: qty });
    }
  }
  return { changes, missing, untracked };
}
