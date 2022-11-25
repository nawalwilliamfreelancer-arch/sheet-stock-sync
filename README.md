# Shopify Inventory Sync

Keeps Shopify stock in line with a spreadsheet. A lot of small shops keep their real stock in Google Sheets or get a CSV from a warehouse every morning. This reads that file, matches rows to variants by SKU, and sets the available quantity at one location.

## Usage

```bash
npm install
cp .env.example .env
npm run sync:dry   # prints what would change, touches nothing
npm run sync
```

The source needs a `sku` column and a `qty` column. Header names are not case sensitive, and `quantity`, `stock` and `available` also work for the qty column. Extra columns are ignored.

```csv
sku,qty
TS-BLK-S,12
TS-BLK-M,0
```

### Google Sheets

Publish the sheet as CSV (File → Share → Publish to web → choose the tab → CSV) and put that URL in `SOURCE`. The sheet stays private to edit; only the published values are readable.

## What it does

- Loads every variant SKU in the store (paged, 250 at a time)
- Compares the sheet qty with Shopify's current `available` at the location
- Sends only the changes, in batches of 100, with `inventorySetQuantities`
- Writes a report to `reports/sync-<timestamp>.csv` with old and new numbers

SKUs that are in the sheet but not in Shopify, or in Shopify twice, are listed at the end and skipped.

Token scopes: `read_products`, `read_inventory`, `write_inventory`, `read_locations`.

## Scheduling

Run it from cron, Windows Task Scheduler or a GitHub Actions schedule. It's safe to run often; when nothing changed it makes no writes.

## License

MIT
