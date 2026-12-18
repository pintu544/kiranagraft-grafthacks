const csvCell = value => {
  let text = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"','""')}"`;
};

export function buildExport(type, plan) {
  if (type !== 'csv') return JSON.stringify(plan, null, 2);
  const rows = [
    ['SKU','Product','Supplier','Quantity','Unit cost','Sell price','Margin'],
    ...(plan?.lines ?? []).map(line => [line.sku,line.name,line.supplier,line.qty,line.price,line.sellPrice,line.margin]),
  ];
  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`;
}
