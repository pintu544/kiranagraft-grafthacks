import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast, planReorder, validateSku, manifest } from '../lib/forecast.js';
import { buildExport } from '../lib/export.js';
import { OrderService } from '../receivers/node/order-service/index.js';

const item = { sku:'RICE-1',name:'Rice',stock:4,dailySales:3,history:Array(14).fill(3),price:40,sellPrice:60,packSize:5,leadDays:3,supplier:'Local Foods' };

test('editing daily sales changes forecast even when old history is present', () => {
  const before = forecast(item).dailyDemand;
  const after = forecast({ ...item, dailySales: 9 }).dailyDemand;
  assert.notEqual(before, after);
  assert.ok(after > before);
});

test('forecast includes lead-time demand in target quantity', () => {
  const f = forecast({ ...item, stock:0, dailySales:3, history:[3], leadDays:4 }, 7);
  assert.equal(f.leadDemand, 12);
  assert.equal(f.targetQty, Math.ceil(3 * (7 + 4) + f.safetyStock));
});

test('forecast guards missing, negative, and invalid demand fields', () => {
  const f = forecast({ stock:-3, dailySales:-2, leadDays:-5, history:[-4, NaN] }, -2);
  assert.equal(f.dailyDemand, 0);
  assert.equal(f.leadDemand, 0);
  assert.equal(f.targetQty, 0);
  assert.equal(f.daysCover, Infinity);
});

test('reorder rounds packs, computes cost and margin, and groups suppliers', () => {
  const plan = planReorder([item]);
  const line = plan.lines[0];
  assert.equal(line.qty % 5, 0);
  assert.equal(line.cost, line.qty * 40);
  assert.equal(line.margin, line.qty * 20);
  assert.equal(plan.grouped['Local Foods'][0].sku, item.sku);
});

test('budget empty and negative handling cannot create a negative overage', () => {
  assert.equal(planReorder([item], { budget:Infinity }).overBudget, false);
  const negativeBudgetPlan = planReorder([item], { budget:-100 });
  assert.equal(negativeBudgetPlan.budget, 0);
  assert.equal(negativeBudgetPlan.overBudget, true);
  assert.ok(negativeBudgetPlan.total - negativeBudgetPlan.budget >= 0);
});

test('supplier grouping works with Object.groupBy unavailable in both quote surfaces', () => {
  const original = Object.groupBy;
  try {
    Object.groupBy = undefined;
    assert.equal(planReorder([item]).grouped['Local Foods'].length, 1);
    const quote = new OrderService().quote([{ ...item, targetQty:7 }]);
    assert.equal(quote.grouped['Local Foods'].length, 1);
  } finally {
    if (original === undefined) delete Object.groupBy;
    else Object.groupBy = original;
  }
});

test('supplier names cannot collide with object prototype properties', () => {
  const hostileSupplier = { ...item, supplier:'__proto__' };
  assert.equal(planReorder([hostileSupplier]).grouped['__proto__'].length, 1);
  const quote = new OrderService().quote([{ ...hostileSupplier, targetQty:1 }]);
  assert.equal(quote.grouped['__proto__'].length, 1);
});

test('SKU validation trims ids and names and requires whole-number pack size', () => {
  assert.deepEqual(validateSku({ ...item, sku:' NEW-1 ', name:'  New item  ', packSize:'4' }), {});
  assert.ok(validateSku({ ...item, sku:' NEW-1 ', name:'   ' }).name);
  assert.ok(validateSku({ ...item, packSize:'1.5' }).packSize);
  assert.ok(validateSku({ ...item, sku:' RICE-1 ' }, [item]).sku);
});

test('manifest comes from receiver surface with schemas and explicit order confirmation', () => {
  assert.deepEqual(manifest.map(method=>method.name), ['forecast','quote','placeOrder']);
  assert.deepEqual(manifest[0].inputSchema.required, ['item']);
  assert.deepEqual(manifest[1].inputSchema.required, ['items']);
  assert.deepEqual(manifest[2].inputSchema.required, ['quote','confirmed']);
  assert.equal(manifest[2].inputSchema.properties.confirmed.const, true);
  assert.equal(manifest[1].resultField, 'total');
});

test('placeOrder requires explicit true confirmation', () => {
  const service = new OrderService();
  assert.throws(() => service.placeOrder({ total:0, lines:[] }), /confirmation/);
  assert.throws(() => service.placeOrder({ total:0, lines:[] }, false), /confirmation/);
  assert.equal(service.placeOrder({ total:0, lines:[] }, true).status, 'placed');
});

test('CSV has a header, quotes fields, guards formulas, and JSON has no BOM', () => {
  const plan = { lines:[{ sku:'SKU-1',name:'A, "Rice"',supplier:'=HYPERLINK("x")',qty:2,price:10,sellPrice:15,margin:10 }] };
  const csv = buildExport('csv',plan);
  assert.ok(csv.startsWith('\uFEFF"SKU","Product","Supplier"'));
  assert.match(csv, /"A, ""Rice"""/);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  const json = buildExport('json',plan);
  assert.ok(!json.startsWith('\uFEFF'));
  assert.deepEqual(JSON.parse(json),plan);
});
