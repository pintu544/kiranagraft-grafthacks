import { RECEIVER_SURFACE } from '../receivers/surface.js';
import { groupBySupplier } from '../receivers/grouping.js';
import { buildSupplierMessage } from '../receivers/message.js';

const nonNegative = value => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
};

const parseReliability = value => {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return NaN;
  const text = value.trim();
  const numeric = /^[+-]?(?:(?:\d(?:_?\d)*)(?:\.(?:\d(?:_?\d)*)?)?|\.(?:\d(?:_?\d)*))(?:[eE][+-]?(?:\d(?:_?\d)*))?$/;
  return numeric.test(text) ? Number(text.replaceAll('_', '')) : NaN;
};

export function validateSku(input, inventory = []) {
  const errors = {};
  const finiteNumber = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));
  const sku = String(input.sku ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,12}$/.test(sku)) errors.sku = 'Use 2–12 letters, numbers, or hyphens.';
  if (inventory.some(x => x.sku === sku)) errors.sku = 'SKU already exists.';
  if (!String(input.name ?? '').trim()) errors.name = 'Enter a product name.';
  for (const key of ['stock', 'dailySales', 'price', 'packSize', 'leadDays']) {
    const value = Number(input[key]);
    if (!Number.isFinite(value) || value < (key === 'price' ? 0.01 : 0)) errors[key] = 'Enter a valid non-negative number.';
  }
  if (!Number.isInteger(Number(input.packSize)) || Number(input.packSize) < 1) errors.packSize = 'Pack size must be a whole number of at least 1.';
  if (input.expiryDays !== undefined && (!finiteNumber(input.expiryDays) || Number(input.expiryDays) < 0)) errors.expiryDays = 'Expiry days must be a finite non-negative number.';
  if (input.supplierReliability !== undefined && (!finiteNumber(input.supplierReliability) || Number(input.supplierReliability) <= 0 || Number(input.supplierReliability) > 1)) errors.supplierReliability = 'Supplier reliability must be greater than 0 and at most 1.';
  return errors;
}

export function forecast(item, targetDays = 7) {
  // Daily sales is the editable source of truth; scale the saved shape so history
  // still contributes its pattern without making inline edits stale.
  const dailySales = nonNegative(item.dailySales);
  const rawHistory = Array.isArray(item.history) && item.history.length ? item.history : [dailySales];
  const history = rawHistory.map(nonNegative);
  const historyMean = history.reduce((sum, value) => sum + value, 0) / history.length;
  const scale = historyMean > 0 ? dailySales / historyMean : 0;
  const scaledHistory = history.map(value => value * scale);
  const alpha = 0.35;
  let level = scaledHistory[0] ?? dailySales;
  for (const value of scaledHistory.slice(1)) level = alpha * value + (1 - alpha) * level;
  const demand = Math.max(0, Number.isFinite(level) ? level : dailySales);
  const leadDays = nonNegative(item.leadDays);
  const reliabilityValue = parseReliability(item.supplierReliability);
  const reliability = Number.isFinite(reliabilityValue) ? Math.min(1, Math.max(0.1, reliabilityValue)) : 1;
  const effectiveLeadDays = leadDays / reliability;
  const days = nonNegative(targetDays);
  const stock = nonNegative(item.stock);
  const leadDemand = demand * effectiveLeadDays;
  const safetyStock = Math.ceil(demand * Math.sqrt(effectiveLeadDays) * 0.8);
  const daysCover = demand ? stock / demand : Infinity;
  const unconstrainedTarget = Math.max(0, Math.ceil(demand * (days + effectiveLeadDays) + safetyStock - stock));
  const expiryDays = nonNegative(item.expiryDays);
  const cappedTarget = expiryDays > 0 ? Math.min(unconstrainedTarget, Math.max(0, Math.floor(demand * expiryDays) - stock)) : unconstrainedTarget;
  return {
    dailyDemand: demand,
    leadDemand,
    safetyStock,
    daysCover,
    effectiveLeadDays,
    risk: daysCover <= effectiveLeadDays ? 'high' : daysCover <= effectiveLeadDays + 3 ? 'watch' : 'healthy',
    targetQty: cappedTarget,
    expiryCapApplied: cappedTarget < unconstrainedTarget,
  };
}

export function expiryRisk(item) {
  const expiryDays = nonNegative(item.expiryDays);
  if (expiryDays <= 0) return { expiryDays: 0, projectedWaste: 0, wasteValue: 0, level: 'none' };
  const demand = forecast(item).dailyDemand;
  const projectedWaste = Math.max(0, Math.ceil(nonNegative(item.stock) - demand * expiryDays));
  const wasteValue = Math.round(projectedWaste * nonNegative(item.price) * 100) / 100;
  return { expiryDays, projectedWaste, wasteValue, level: projectedWaste > 0 ? (expiryDays <= 2 ? 'high' : 'watch') : 'healthy' };
}

export function planReorder(items, { budget = Infinity, targetDays = 7 } = {}) {
  const lines = items.map(item => {
    const f = forecast(item, targetDays);
    const pack = Math.max(1, Math.floor(nonNegative(item.packSize) || 1));
    const packRoundedQty = f.targetQty ? Math.ceil(f.targetQty / pack) * pack : 0;
    let qty = packRoundedQty;
    const expiryDays = nonNegative(item.expiryDays);
    if (expiryDays > 0) {
      const maxQty = Math.max(0, Math.floor(f.dailyDemand * expiryDays) - nonNegative(item.stock));
      qty = Math.min(qty, Math.floor(maxQty / pack) * pack);
    }
    const price = nonNegative(item.price);
    const sellPrice = nonNegative(item.sellPrice);
    const cost = Math.round(qty * price * 100) / 100;
    const margin = Math.round(qty * (sellPrice - price) * 100) / 100;
    const marginPercent = sellPrice > 0 ? (sellPrice - price) / sellPrice * 100 : 0;
    const waste = expiryRisk(item);
    return { ...item, ...f, ...waste, qty, expiryCapApplied: f.expiryCapApplied || qty < packRoundedQty, cost, margin, marginPercent };
  }).filter(line => line.qty > 0);
  const total = lines.reduce((sum, line) => sum + line.cost, 0);
  const numericBudget = Number(budget);
  const budgetLimit = Number.isFinite(numericBudget) ? Math.max(0, numericBudget) : Infinity;
  const totalMargin = Math.round(lines.reduce((sum, line) => sum + line.margin, 0) * 100) / 100;
  const salesValue = lines.reduce((sum, line) => sum + line.qty * nonNegative(line.sellPrice), 0);
  const allWaste = items.map(expiryRisk);
  const expiryCappedCount = items.filter(item => {
    const f = forecast(item, targetDays);
    const pack = Math.max(1, Math.floor(nonNegative(item.packSize) || 1));
    const packRoundedQty = f.targetQty ? Math.ceil(f.targetQty / pack) * pack : 0;
    const expiryDays = nonNegative(item.expiryDays);
    if (expiryDays <= 0) return false;
    const headroom = Math.max(0, Math.floor(f.dailyDemand * expiryDays) - nonNegative(item.stock));
    const qty = Math.min(packRoundedQty, Math.floor(headroom / pack) * pack);
    return f.expiryCapApplied || qty < packRoundedQty;
  }).length;
  const summary = {
    totalMargin,
    marginPercent: salesValue ? totalMargin / salesValue * 100 : 0,
    wasteAtRisk: Math.round(allWaste.reduce((sum, result) => sum + result.wasteValue, 0) * 100) / 100,
    wasteUnits: allWaste.reduce((sum, result) => sum + result.projectedWaste, 0),
    highRiskCount: items.filter(item => forecast(item, targetDays).risk === 'high').length,
    expiryCappedCount,
  };
  return { lines, total, budget: budgetLimit, overBudget: total > budgetLimit, grouped: groupBySupplier(lines), summary };
}

export const manifest = RECEIVER_SURFACE.map(receiver => ({ ...receiver }));
export { buildSupplierMessage };
