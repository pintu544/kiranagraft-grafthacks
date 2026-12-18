// Receiver contract shared by the browser manifest and contract tests.
// Keep these schemas aligned with the Python and Node receiver signatures.
const itemSchema = {
  type: 'object',
  properties: {
    sku: { type: 'string' },
    name: { type: 'string' },
    stock: { type: 'number', minimum: 0 },
    dailySales: { type: 'number', minimum: 0 },
    history: { type: 'array', items: { type: 'number', minimum: 0 } },
    price: { type: 'number', minimum: 0 },
    sellPrice: { type: 'number', minimum: 0 },
    packSize: { type: 'integer', minimum: 1 },
    leadDays: { type: 'number', minimum: 0 },
    supplier: { type: 'string' },
  },
  required: [],
  additionalProperties: true,
};

export const RECEIVER_SURFACE = [
  {
    name: 'forecast', receiver: 'DemandForecaster', runtime: 'python',
    signature: 'forecast(item, target_days=7)',
    description: 'Forecast demand, lead-time demand, safety stock, and cover risk.',
    inputSchema: {
      type: 'object', properties: {
        item: itemSchema,
        target_days: { type: 'number', minimum: 0, default: 7 },
      }, required: ['item'], additionalProperties: false,
    }, resultField: 'targetQty',
  },
  {
    name: 'quote', receiver: 'OrderService', runtime: 'nodejs',
    signature: 'quote(items, { budget = Infinity } = {})',
    description: 'Quote supplier order quantities, costs, margin, grouping, and budget status.',
    inputSchema: {
      type: 'object', properties: {
        items: { type: 'array', items: itemSchema },
        options: { type: 'object', properties: { budget: { type: 'number', minimum: 0 } }, additionalProperties: false },
      }, required: ['items'], additionalProperties: false,
    }, resultField: 'total',
  },
  {
    name: 'placeOrder', receiver: 'OrderService', runtime: 'nodejs',
    signature: 'placeOrder(quote, confirmed)',
    description: 'Place a quoted supplier order after explicit confirmation. Receiver is illustrative.',
    inputSchema: {
      type: 'object', properties: {
        quote: { type: 'object', properties: { total: { type: 'number' }, lines: { type: 'array', items: itemSchema } }, required: ['total', 'lines'] },
        confirmed: { type: 'boolean', const: true, description: 'Must be explicitly true to place the order.' },
      }, required: ['quote', 'confirmed'], additionalProperties: false,
    }, resultField: 'status',
  },
];
