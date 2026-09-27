export type ItemType =
  | 'subscription'
  | 'utility'
  | 'credit_card'
  | 'personal_loan'
  | 'auto_loan'
  | 'home_loan'
  | 'insurance'
  | 'other_bill'
  | 'groceries'
  | 'fuel'
  | 'discretionary'
  | 'other_expense'
  | 'paycheck'
  | 'other_income';

export type ItemGroup = 'bill' | 'expense' | 'income';
export type OccurrenceStatus = 'planned' | 'paid' | 'skipped' | 'cancelled';

export type RecurrenceRule =
  | { frequency: 'monthly'; dayOfMonth: number }
  | { frequency: 'weekly'; dayOfWeek: number }
  | { frequency: 'twice_monthly'; firstDay: number; secondDay: number }
  | null;

export interface DebtDetails {
  currentBalance?: number;
  aprPercent?: number;
  creditLimit?: number;
}

export interface FinancialItem {
  id: string;
  name: string;
  type: ItemType;
  amount: number;
  currency: string;
  startDate: string;
  recurrence: RecurrenceRule;
  notes?: string;
  reminderDaysBefore?: number;
  debt?: DebtDetails;
  isActive: boolean;
}

export interface Occurrence {
  id: string;
  itemId: string;
  scheduledDate: string;
  effectiveDate?: string;
  amountOverride?: number;
  status: OccurrenceStatus;
}

export interface Account {
  id: string;
  name: string;
  type: 'checking';
  balance: number;
  currency: string;
  asOfDate: string;
}

export interface BudgetState {
  items: FinancialItem[];
  occurrences: Occurrence[];
  accounts: Account[];
  locale: string;
  timeZone: string;
  currency: string;
}

export interface ForecastRow {
  occurrence: Occurrence;
  item: FinancialItem;
  date: string;
  amount: number;
  projectedBalance: number;
}

export const ITEM_LABELS: Record<ItemType, string> = {
  subscription: 'Subscription',
  utility: 'Utility',
  credit_card: 'Credit card',
  personal_loan: 'Personal loan',
  auto_loan: 'Auto loan',
  home_loan: 'Home loan',
  insurance: 'Insurance',
  other_bill: 'Other bill',
  groceries: 'Groceries',
  fuel: 'Gas',
  discretionary: 'Personal spending',
  other_expense: 'Other expense',
  paycheck: 'Paycheck',
  other_income: 'Other income',
};

export const ITEM_GROUPS: Record<ItemType, ItemGroup> = {
  subscription: 'bill',
  utility: 'bill',
  credit_card: 'bill',
  personal_loan: 'bill',
  auto_loan: 'bill',
  home_loan: 'bill',
  insurance: 'bill',
  other_bill: 'bill',
  groceries: 'expense',
  fuel: 'expense',
  discretionary: 'expense',
  other_expense: 'expense',
  paycheck: 'income',
  other_income: 'income',
};

export function itemIsIncome(type: ItemType) {
  return ITEM_GROUPS[type] === 'income';
}

export function formatMoney(value: number, currency = 'USD', locale = 'en-US') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(value);
}

export function formatShortDate(date: string, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T12:00:00`));
}

const currencyByRegion: Record<string, string> = {
  US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', JP: 'JPY', IN: 'INR', CH: 'CHF',
  CN: 'CNY', HK: 'HKD', SG: 'SGD', MX: 'MXN', BR: 'BRL', KR: 'KRW', ZA: 'ZAR', IL: 'ILS',
  TR: 'TRY', RU: 'RUB', UA: 'UAH', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', BG: 'BGN',
  DK: 'DKK', SE: 'SEK', NO: 'NOK', IS: 'ISK', TH: 'THB', ID: 'IDR', MY: 'MYR', PH: 'PHP',
  VN: 'VND', TW: 'TWD', AE: 'AED', SA: 'SAR', EG: 'EGP', NG: 'NGN', KE: 'KES', PK: 'PKR',
  BD: 'BDT', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', CR: 'CRC',
};

const euroRegions = new Set([
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'MT', 'NL', 'PT', 'SI', 'SK',
]);

export function currencyForRegion(region: string | null | undefined) {
  if (!region) return 'USD';
  const normalizedRegion = region.toUpperCase();
  return currencyByRegion[normalizedRegion] ?? (euroRegions.has(normalizedRegion) ? 'EUR' : 'USD');
}