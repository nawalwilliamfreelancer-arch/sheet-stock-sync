// Small CSV parser: handles quoted fields, escaped quotes and CRLF.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  text = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

const QTY_NAMES = ['qty', 'quantity', 'stock', 'available'];

export function readStock(text) {
  const [header, ...body] = parseCsv(text);
  if (!header) throw new Error('Source is empty');

  const names = header.map((h) => h.trim().toLowerCase());
  const skuCol = names.indexOf('sku');
  const qtyCol = names.findIndex((n) => QTY_NAMES.includes(n));
  if (skuCol === -1 || qtyCol === -1) {
    throw new Error(`Need a "sku" and a "qty" column, found: ${header.join(', ')}`);
  }

  const stock = new Map();
  const bad = [];
  for (const r of body) {
    const sku = (r[skuCol] || '').trim();
    const raw = (r[qtyCol] || '').trim();
    if (!sku) continue;
    const qty = Number(raw);
    if (!Number.isInteger(qty) || qty < 0) {
      bad.push({ sku, value: raw });
      continue;
    }
    stock.set(sku, qty);
  }
  return { stock, bad };
}
