const csvCell = value => {
  let text = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"','""')}"`;
};

export function buildExport(type, plan) {
  if (type !== 'csv') return JSON.stringify(plan, null, 2);
  const rows = [
    ['SKU','Product','Supplier','Quantity','Unit cost','Sell price','Margin','Line total','Current-stock waste units','Current-stock waste value'],
    ...(plan?.lines ?? []).map(line => [line.sku,line.name,line.supplier,line.qty,line.price,line.sellPrice,line.margin,line.cost ?? 0,line.projectedWaste ?? 0,line.wasteValue ?? 0]),
    ['SUMMARY','Order total / waste at risk (current stock)','','','','',plan?.summary?.totalMargin ?? 0,plan?.total ?? 0,plan?.summary?.wasteUnits ?? 0,plan?.summary?.wasteAtRisk ?? 0],
  ];
  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`;
}
