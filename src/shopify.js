const { SHOP, ADMIN_TOKEN, API_VERSION = '2025-07' } = process.env;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function gql(query, variables) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(`https://${SHOP}/admin/api/${API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': ADMIN_TOKEN },
      body: JSON.stringify({ query, variables }),
    });
    const body = await res.json();
    if (body.errors?.some((e) => e.extensions?.code === 'THROTTLED')) {
      await sleep(2000);
      continue;
    }
    if (body.errors) throw new Error(JSON.stringify(body.errors));
    return body.data;
  }
  throw new Error('Throttled too many times');
}

export async function firstLocation() {
  const data = await gql(`{ locations(first: 1, query: "active:true") { nodes { id name } } }`);
  return data.locations.nodes[0];
}

export async function variantsBySku(locationId) {
  const bySku = new Map();
  const dupes = new Set();
  let cursor = null;

  do {
    const data = await gql(
      `query ($cursor: String, $loc: ID!) {
        productVariants(first: 250, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            sku
            displayName
            inventoryItem {
              id
              tracked
              inventoryLevel(locationId: $loc) {
                quantities(names: ["available"]) { quantity }
              }
            }
          }
        }
      }`,
      { cursor, loc: locationId }
    );

    for (const v of data.productVariants.nodes) {
      const sku = (v.sku || '').trim();
      if (!sku) continue;
      if (bySku.has(sku)) dupes.add(sku);
      bySku.set(sku, {
        name: v.displayName,
        inventoryItemId: v.inventoryItem.id,
        tracked: v.inventoryItem.tracked,
        stocked: Boolean(v.inventoryItem.inventoryLevel),
        available: v.inventoryItem.inventoryLevel?.quantities[0]?.quantity ?? 0,
      });
    }

    cursor = data.productVariants.pageInfo.hasNextPage ? data.productVariants.pageInfo.endCursor : null;
  } while (cursor);

  for (const sku of dupes) bySku.delete(sku);
  return { bySku, dupes };
}

export async function setQuantities(locationId, changes) {
  for (let i = 0; i < changes.length; i += 100) {
    const batch = changes.slice(i, i + 100);
    const data = await gql(
      `mutation ($input: InventorySetQuantitiesInput!) {
        inventorySetQuantities(input: $input) { userErrors { field message } }
      }`,
      {
        input: {
          name: 'available',
          reason: 'correction',
          ignoreCompareQuantity: true,
          quantities: batch.map((c) => ({
            inventoryItemId: c.inventoryItemId,
            locationId,
            quantity: c.to,
          })),
        },
      }
    );
    const errors = data.inventorySetQuantities.userErrors;
    if (errors.length) throw new Error(errors.map((e) => e.message).join('; '));
  }
}
