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
    expiryDays: { type: 'number', minimum: 0 },
    supplierReliability: { type: 'number', exclusiveMinimum: 0, maximum: 1 },
    supplier: { type: 'string' },
  },
  required: [],
  additionalProperties: true,
};

const supplierMessageLineSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    qty: { type: 'number', minimum: 0 },
    price: { type: 'number', minimum: 0 },
    cost: { type: 'number', minimum: 0 },
  },
  required: [],
  additionalProperties: true,
};

export const RECEIVER_SURFACE = [
  {
    name: 'forecast', receiver: 'DemandForecaster', runtime: 'python',
    signature: 'forecast(item, target_days=7)',
    description: 'Forecast demand, lead-time demand, safety stock, and cover risk.',
    descriptionHi: 'मांग, आपूर्ति समय की मांग, सुरक्षा स्टॉक और स्टॉक अवधि का जोखिम बताएँ।',
    inputSchema: {
      type: 'object', properties: {
        item: itemSchema,
        target_days: { type: 'number', minimum: 0, default: 7 },
      }, required: ['item'], additionalProperties: false,
    }, resultField: 'targetQty',
  },
  {
    name: 'expiryRisk', receiver: 'DemandForecaster', runtime: 'python',
    signature: 'expiryRisk(item)',
    description: 'Estimate projected stock waste and its value from shelf life.',
    descriptionHi: 'शेल्फ लाइफ़ के आधार पर अनुमानित बर्बादी और उसका मूल्य बताएँ।',
    inputSchema: { type: 'object', properties: { item: itemSchema }, required: ['item'], additionalProperties: false },
    resultField: 'wasteValue',
  },
  {
    name: 'quote', receiver: 'OrderService', runtime: 'nodejs',
    signature: 'quote(items, { budget = Infinity } = {})',
    description: 'Quote supplier order quantities, costs, margin, grouping, and budget status.',
    descriptionHi: 'सप्लायर ऑर्डर की मात्रा, लागत, मार्जिन, समूह और बजट की स्थिति बताएँ।',
    inputSchema: {
      type: 'object', properties: {
        items: { type: 'array', items: itemSchema },
        options: { type: 'object', properties: { budget: { type: 'number', minimum: 0 } }, additionalProperties: false },
      }, required: ['items'], additionalProperties: false,
    }, resultField: 'total',
  },
  {
    name: 'supplierMessage', receiver: 'OrderService', runtime: 'nodejs',
    signature: "supplierMessage(lines, supplier, lang='en')",
    description: 'Generate a supplier message locally; it is not sent automatically.',
    descriptionHi: 'सप्लायर संदेश यहीं बनाएँ; यह अपने आप नहीं भेजा जाता।',
    inputSchema: {
      type: 'object', properties: {
        lines: { type: 'array', items: supplierMessageLineSchema },
        supplier: { type: 'string' },
        lang: { type: 'string', enum: ['en', 'hi'], default: 'en' },
      }, required: ['lines', 'supplier'], additionalProperties: false,
    }, resultField: 'text',
  },
  {
    name: 'placeOrder', receiver: 'OrderService', runtime: 'nodejs',
    signature: 'placeOrder(quote, confirmed)',
    description: 'Place a quoted supplier order after explicit confirmation. Receiver is illustrative.',
    descriptionHi: 'स्पष्ट पुष्टि के बाद उद्धृत सप्लायर ऑर्डर रखें। रिसीवर केवल उदाहरण है।',
    inputSchema: {
      type: 'object', properties: {
        quote: { type: 'object', properties: { total: { type: 'number' }, lines: { type: 'array', items: itemSchema } }, required: ['total', 'lines'] },
        confirmed: { type: 'boolean', const: true, description: 'Must be explicitly true to place the order.' },
      }, required: ['quote', 'confirmed'], additionalProperties: false,
    }, resultField: 'status',
  },
];
