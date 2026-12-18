import { groupBySupplier } from '../../grouping.js';
import { buildSupplierMessage } from '../../message.js';

const nonNegative = value => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
};

export class OrderService {
  supplierMessage(lines, supplier, lang = 'en') {
    return buildSupplierMessage(lines, supplier, lang);
  }

  quote(items, { budget = Infinity } = {}) {
    const lines = items.map(item => {
      const packSize = Math.max(1, Math.floor(nonNegative(item.packSize) || 1));
      const targetQty = nonNegative(item.targetQty);
      const packRoundedQty = targetQty ? Math.ceil(targetQty / packSize) * packSize : 0;
      let qty = packRoundedQty;
      const expiryDays = nonNegative(item.expiryDays);
      const dailyDemand = item.dailyDemand;
      if (expiryDays > 0 && Number.isFinite(dailyDemand)) {
        const headroom = Math.max(0, Math.floor(dailyDemand * expiryDays) - nonNegative(item.stock));
        qty = Math.min(packRoundedQty, Math.floor(headroom / packSize) * packSize);
      }
      const price = nonNegative(item.price);
      const sellPrice = nonNegative(item.sellPrice);
      const cost = Math.round(qty * price * 100) / 100;
      return {
        ...item,
        packSize,
        qty,
        expiryCapApplied: item.expiryCapApplied === true || qty < packRoundedQty,
        cost,
        margin: Math.round(qty * (sellPrice - price) * 100) / 100,
        marginPercent: sellPrice > 0 ? (sellPrice - price) / sellPrice * 100 : 0,
      };
    }).filter(item => item.qty > 0);
    const total = lines.reduce((sum, item) => sum + item.cost, 0);
    const numericBudget = Number(budget);
    const budgetLimit = Number.isFinite(numericBudget) ? Math.max(0, numericBudget) : Infinity;
    return { lines, total, budget: budgetLimit, overBudget: total > budgetLimit, grouped: groupBySupplier(lines) };
  }

  placeOrder(quote, confirmed) {
    if (confirmed !== true) throw new Error('Order requires explicit confirmation');
    return { status: 'placed', orderId: `SIM-${Date.now()}`, total: quote.total, lines: quote.lines };
  }
}
