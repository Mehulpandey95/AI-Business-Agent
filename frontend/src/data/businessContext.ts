import type {
  AssistantConfig,
  BusinessModule,
  Conversation,
  SuggestedPrompt,
} from '../types/assistant.ts';

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  { text: 'Analyse my business performance.', category: 'Performance', icon: 'monitoring' },
  { text: 'How much revenue did I generate this month?', category: 'Sales & Revenue', icon: 'payments' },
  { text: 'Show my total expenses.', category: 'Expenses', icon: 'receipt_long' },
  { text: 'Which products are performing best?', category: 'Inventory', icon: 'inventory_2' },
  { text: 'Identify unusual expense increases.', category: 'Anomaly Check', icon: 'trending_up' },
  { text: 'How can I improve my business?', category: 'Strategy', icon: 'lightbulb' },
  { text: 'Prepare my monthly business report.', category: 'Reports', icon: 'summarize' },
  { text: 'Show pending customer payments.', category: 'Receivables', icon: 'account_balance_wallet' },
];

export const CONNECTED_MODULES: BusinessModule[] = [
  { name: 'Sales & revenue', status: 'Ready' },
  { name: 'Expenses', status: 'Ready' },
  { name: 'Profit & loss', status: 'Ready' },
  { name: 'Products & inventory', status: 'Ready' },
  { name: 'Employees & salaries', status: 'Restricted' },
  { name: 'Customers', status: 'Ready' },
  { name: 'Suppliers', status: 'Ready' },
  { name: 'Business documents', status: 'Uploadable' },
  { name: 'Business reports', status: 'Ready' },
];

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    title: 'Monthly performance & expense check',
    group: 'Today',
    saved: true,
    contextModules: ['Sales & revenue', 'Expenses', 'Profit & loss'],
    messages: [
      { id: 'msg-1-1', role: 'user', content: 'Analyse my business performance.' },
      {
        id: 'msg-1-2',
        role: 'assistant',
        content:
          '### Business Performance Summary (Dec 1 – Dec 13, 2026 MTD)\n\nHere is the verified snapshot for **Northstar Retail Group** across connected modules:\n\n- **Gross Revenue (MTD):** `$184,920.00` (+11.4% vs. prior MTD pace)\n- **Operating & COGS Expenses:** `$121,480.00` (+6.2% vs. prior MTD pace)\n- **Gross Operating Margin (excl. restricted payroll):** `34.3%` (`$63,440.00` contribution before salaries)\n\n#### Module Breakdown\n\n| Module | Backend Status | Verified MTD Figure |\n| :--- | :--- | :--- |\n| Sales & revenue | Ready | `$184,920.00` across 1,418 orders |\n| Expenses | Ready | `$121,480.00` (COGS + OpEx) |\n| Employees & salaries | Restricted | Missing information — owner payroll authorization required |\n\n**Recommendation:** Review the freight surcharge spike (+28.4% in Logistics & Freight) before closing mid-month vendor settlements, and attach payroll exports if you want net profit after salaries calculated.',
        meta: { hasVerifiedData: true, hasRecommendations: true, hasMissingInfo: true },
      },
    ],
  },
  {
    id: 'conv-2',
    title: 'Pending customer payments review',
    group: 'Today',
    saved: false,
    contextModules: ['Customers', 'Sales & revenue'],
    messages: [
      { id: 'msg-2-1', role: 'user', content: 'Show pending customer payments.' },
      {
        id: 'msg-2-2',
        role: 'assistant',
        content:
          '### Pending Customer Payments (Accounts Receivable)\n\nTotal open receivables for **Northstar Retail Group** as of `Dec 13, 2026` stand at **`$42,680.00`** across 6 wholesale accounts.\n\n| Customer Account | Aging Bucket | Balance Due | Status |\n| :--- | :--- | :--- | :--- |\n| Harborline Outfitters | 31–60 days | `$14,850.00` | Overdue — reminder sent |\n| Cascade Home & Supply | 0–30 days | `$11,200.00` | Due Dec 18 |\n| Alder Creek Market | 60+ days | `$7,940.00` | Escalation recommended |\n| Summit Mercantile | 0–30 days | `$5,190.00` | Due Dec 22 |\n| Beacon Goods Co. | 31–60 days | `$3,500.00` | Partial payment scheduled |\n\n1. Prioritize follow-up with **Alder Creek Market** (`$7,940.00`, 60+ days) and **Harborline Outfitters** (`$14,850.00`, 31–60 days).\n2. Combined, those two accounts represent `53.4%` of pending receivables.',
        meta: { hasVerifiedData: true, hasRecommendations: true, hasMissingInfo: false },
      },
    ],
  },
  {
    id: 'conv-3',
    title: 'Top performing inventory SKUs',
    group: 'Yesterday',
    saved: true,
    contextModules: ['Products & inventory'],
    messages: [
      { id: 'msg-3-1', role: 'user', content: 'Which products are performing best?' },
      {
        id: 'msg-3-2',
        role: 'assistant',
        content:
          '### Top Performing SKUs (Dec 1 – Dec 13, 2026)\n\nRanked by verified MTD net sales from **Products & inventory**:\n\n| SKU | Product Name | Units Sold | MTD Revenue | Stock On Hand |\n| :--- | :--- | :--- | :--- | :--- |\n| `NRG-401` | Merino Wool Travel Throw | 412 | `$48,616.00` | 64 units (Low stock) |\n| `NRG-218` | Matte Ceramic Pour-Over Set | 538 | `$36,584.00` | 190 units (Healthy) |\n| `NRG-109` | Insulated Stainless Carafe 1.2L | 490 | `$28,420.00` | 42 units (Reorder alert) |\n| `NRG-512` | Canvas Utility Tote (24L) | 385 | `$22,330.00` | 215 units (Healthy) |\n\n- **Reorder Alerts:** `NRG-401` (4.1 days cover) and `NRG-109` (2.8 days cover) are approaching safety-stock thresholds.',
        meta: { hasVerifiedData: true, hasRecommendations: true, hasMissingInfo: false },
      },
    ],
  },
  {
    id: 'conv-4',
    title: 'Supplier cost variance audit',
    group: 'Previous 7 Days',
    saved: false,
    contextModules: ['Suppliers', 'Expenses'],
    messages: [
      { id: 'msg-4-1', role: 'user', content: 'Identify unusual expense increases.' },
      {
        id: 'msg-4-2',
        role: 'assistant',
        content:
          '### Expense Variance Check (Dec 1 – Dec 13, 2026)\n\nThree expense categories exceeded their 3-month rolling baseline:\n\n- **Regional Freight & Cold-Chain Logistics (`Pacific Carrier Co.`):** `$14,820.00` vs. `$11,540.00` baseline (**+28.4%**) due to peak-season fuel surcharges and split-lot air shipments.\n- **Packaging & Corrugated Inserts (`BoxCraft Wholesale`):** `$8,460.00` vs. `$6,910.00` baseline (**+22.4%**) driven by rush replenishment orders.\n- **Paid Search & Marketplace Ads:** `$16,200.00` vs. `$13,900.00` baseline (**+16.5%**).\n\n**Next step:** Consolidate split-lot replenishment shipments with Pacific Carrier Co. to recover ~`$1,950.00` per cycle.',
        meta: { hasVerifiedData: true, hasRecommendations: true, hasMissingInfo: false },
      },
    ],
  },
];

export const DEFAULT_CONFIG: AssistantConfig = {
  backendMode: 'builtin',
  apiBaseUrl: '',
  wsUrl: '',
  strictVerification: true,
  authorizedLedger: true,
};

export const NORTHSTAR_VERIFIED_LEDGER = {
  businessName: 'Northstar Retail Group',
  owner: 'Elena Rostova (Owner)',
  category: 'Multi-Channel Retail & Wholesale',
  reportingPeriod: 'Dec 1 – Dec 13, 2026 (MTD)',
  currency: 'USD',
  salesAndRevenue: {
    status: 'Ready',
    mtdGrossRevenue: 184920,
    priorMtdGrossRevenue: 165995,
    mtdChangePct: '+11.4%',
    totalOrders: 1418,
    averageOrderValue: 130.41,
    channelSplit: {
      directEcommerce: 108450,
      wholesaleB2B: 54120,
      flagshipRetailStores: 22350,
    },
  },
  expenses: {
    status: 'Ready',
    mtdTotalExpensesExclPayroll: 121480,
    priorMtdExpensesExclPayroll: 114390,
    breakdown: [
      { category: 'Inventory & COGS Purchases', amount: 74200, baseline: 71800, variancePct: '+3.3%' },
      { category: 'Paid Search & Marketplace Ads', amount: 16200, baseline: 13900, variancePct: '+16.5%' },
      { category: 'Regional Freight & Logistics (Pacific Carrier Co.)', amount: 14820, baseline: 11540, variancePct: '+28.4%' },
      { category: 'Packaging & Supplies (BoxCraft Wholesale)', amount: 8460, baseline: 6910, variancePct: '+22.4%' },
      { category: 'Warehouse Rent & Utilities', amount: 7800, baseline: 7800, variancePct: '0.0%' },
    ],
  },
  profitAndLoss: {
    status: 'Ready (partial — payroll restricted)',
    grossContributionBeforePayroll: 63440,
    grossMarginBeforePayrollPct: '34.3%',
    note: 'Employees & salaries module is Restricted; net operating profit after payroll cannot be verified without owner payroll authorization or an uploaded payroll ledger.',
  },
  productsAndInventory: {
    status: 'Ready',
    activeSkus: 142,
    lowStockSkus: 4,
    topSkus: [
      { sku: 'NRG-401', name: 'Merino Wool Travel Throw', unitsSold: 412, revenue: 48616, grossMarginPct: '46.2%', stockOnHand: 64, stockStatus: 'Low stock (4.1 days cover)' },
      { sku: 'NRG-218', name: 'Matte Ceramic Pour-Over Set', unitsSold: 538, revenue: 36584, grossMarginPct: '41.8%', stockOnHand: 190, stockStatus: 'Healthy' },
      { sku: 'NRG-109', name: 'Insulated Stainless Carafe 1.2L', unitsSold: 490, revenue: 28420, grossMarginPct: '38.5%', stockOnHand: 42, stockStatus: 'Reorder alert (2.8 days cover)' },
      { sku: 'NRG-512', name: 'Canvas Utility Tote (24L)', unitsSold: 385, revenue: 22330, grossMarginPct: '44.0%', stockOnHand: 215, stockStatus: 'Healthy' },
      { sku: 'NRG-305', name: 'Oak Desk Organizer Tray', unitsSold: 294, revenue: 17640, grossMarginPct: '39.4%', stockStatus: 'Healthy', stockOnHand: 128 },
    ],
  },
  employeesAndSalaries: {
    status: 'Restricted',
    message: 'Access restricted by enterprise policy. Salary, headcount, and payroll totals are unavailable unless a payroll file is explicitly attached by the owner.',
  },
  customers: {
    status: 'Ready',
    totalPendingReceivables: 42680,
    openInvoices: [
      { account: 'Harborline Outfitters', bucket: '31–60 days', balance: 14850, status: 'Overdue — reminder sent' },
      { account: 'Cascade Home & Supply', bucket: '0–30 days', balance: 11200, status: 'Due Dec 18, 2026' },
      { account: 'Alder Creek Market', bucket: '60+ days', balance: 7940, status: 'Overdue — escalation recommended' },
      { account: 'Summit Mercantile', bucket: '0–30 days', balance: 5190, status: 'Due Dec 22, 2026' },
      { account: 'Beacon Goods Co.', bucket: '31–60 days', balance: 3500, status: 'Partial payment scheduled' },
    ],
  },
  suppliers: {
    status: 'Ready',
    keyVendors: [
      { name: 'Pacific Carrier Co.', category: 'Freight & Logistics', mtdSpend: 14820, varianceNote: '+28.4% fuel & split-lot surcharges' },
      { name: 'BoxCraft Wholesale', category: 'Packaging', mtdSpend: 8460, varianceNote: '+22.4% rush replenishment fees' },
      { name: 'Highland Textile Mills', category: 'Apparel & Throws', mtdSpend: 38200, varianceNote: 'On contract schedule' },
      { name: 'Kestrel Ceramics', category: 'Homeware', mtdSpend: 21400, varianceNote: 'On contract schedule' },
    ],
  },
};
