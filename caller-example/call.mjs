// Template only: verify the package import, GraftConfig constructor, and call API
// against the current generated Vision output before using this example.
import { GraftConfig, DemandForecaster, OrderService } from '<generated-package>';
const graft = new GraftConfig({ mode: 'in-memory' });

const inventory = [
  { sku: 'RICE-01', name: 'Sona Masoori Rice', stock: 42, dailySales: 8, leadDays: 3,
    price: 48, sellPrice: 64, packSize: 5, supplier: 'Shree Foods' },
];
const forecasts = await Promise.all(inventory.map(item =>
  graft.call(DemandForecaster, 'forecast', { item, target_days: 7 })
));
// Keep catalog/order fields from the caller while merging forecast result fields.
const quoteItems = inventory.map((item, index) => ({ ...item, ...forecasts[index] }));
const quote = await graft.call(OrderService, 'quote', quoteItems, { budget: 12000 });
console.log({ quoteItems, quote });
