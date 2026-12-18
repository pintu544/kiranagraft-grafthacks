import { RECEIVER_SURFACE } from '../receivers/surface.js';
import { groupBySupplier } from '../receivers/grouping.js';

const nonNegative = value => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
};

export function validateSku(input, inventory = []) {
  const errors = {};
  const sku = String(input.sku ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,12}$/.test(sku)) errors.sku = 'Use 2–12 letters, numbers, or hyphens.';
  if (inventory.some(x => x.sku === sku)) errors.sku = 'SKU already exists.';
  if (!String(input.name ?? '').trim()) errors.name = 'Enter a product name.';
  for (const key of ['stock', 'dailySales', 'price', 'packSize', 'leadDays']) {
    const value = Number(input[key]);
    if (!Number.isFinite(value) || value < (key === 'price' ? 0.01 : 0)) errors[key] = 'Enter a valid non-negative number.';
  }
  if (!Number.isInteger(Number(input.packSize)) || Number(input.packSize) < 1) errors.packSize = 'Pack size must be a whole number of at least 1.';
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
  const days = nonNegative(targetDays);
  const stock = nonNegative(item.stock);
  const leadDemand = demand * leadDays;
  const safetyStock = Math.ceil(demand * Math.sqrt(leadDays) * 0.8);
  const daysCover = demand ? stock / demand : Infinity;
  return {
    dailyDemand: demand,
    leadDemand,
    safetyStock,
    daysCover,
    risk: daysCover <= leadDays ? 'high' : daysCover <= leadDays + 3 ? 'watch' : 'healthy',
    targetQty: Math.max(0, Math.ceil(demand * (days + leadDays) + safetyStock - stock)),
  };
}

export function planReorder(items, { budget = Infinity, targetDays = 7 } = {}) {
  const lines = items.map(item => {
    const f = forecast(item, targetDays);
    const pack = Math.max(1, Math.floor(nonNegative(item.packSize) || 1));
    const qty = f.targetQty ? Math.ceil(f.targetQty / pack) * pack : 0;
    const price = nonNegative(item.price);
    const sellPrice = nonNegative(item.sellPrice);
    const cost = Math.round(qty * price * 100) / 100;
    const margin = Math.round(qty * (sellPrice - price) * 100) / 100;
    const marginPercent = sellPrice > 0 ? (sellPrice - price) / sellPrice * 100 : 0;
    return { ...item, ...f, qty, cost, margin, marginPercent };
  }).filter(line => line.qty > 0);
  const total = lines.reduce((sum, line) => sum + line.cost, 0);
  const numericBudget = Number(budget);
  const budgetLimit = Number.isFinite(numericBudget) ? Math.max(0, numericBudget) : Infinity;
  return { lines, total, budget: budgetLimit, overBudget: total > budgetLimit, grouped: groupBySupplier(lines) };
}

export const manifest = RECEIVER_SURFACE.map(receiver => ({ ...receiver }));
