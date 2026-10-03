import {
  Account,
  BudgetState,
  FinancialItem,
  ForecastRow,
  Occurrence,
  itemIsIncome,
} from '@/domain/budget';

const forecastMonthsAhead = 12;

export interface BudgetRepository {
  load(): Promise<BudgetState>;
  setOccurrencePaid(occurrenceId: string, paid: boolean): Promise<void>;
  updateOccurrence(occurrenceId: string, effectiveDate: string, amount: number): Promise<void>;
  cancelOccurrence(occurrenceId: string): Promise<void>;
  saveItem(item: FinancialItem): Promise<void>;
  saveAccount(account: Account): Promise<void>;
  savePreferences(locale: string, currency: string): Promise<void>;
}

function dateInMonth(monthOffset: number, day: number) {
  const today = new Date();
  const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  month.setDate(Math.min(day, lastDay));
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(month.getDate()).padStart(2, '0')}`;
}

function occurrencesForItem(item: FinancialItem, monthOffset: number): Occurrence[] {
  const month = new Date();
  month.setDate(1);
  month.setMonth(month.getMonth() + monthOffset);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const monthStart = new Date(year, monthIndex, 1);
  const monthEnd = new Date(year, monthIndex + 1, 0);

  const build = (date: Date): Occurrence => {
    const scheduledDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return {
      id: `${item.id}-${scheduledDate}`,
      itemId: item.id,
      scheduledDate,
      status: 'planned',
    };
  };

  if (!item.recurrence) {
    const start = new Date(`${item.startDate}T12:00:00`);
    return start.getFullYear() === year && start.getMonth() === monthIndex ? [build(start)] : [];
  }

  if (item.recurrence.frequency === 'monthly') {
    return [build(new Date(year, monthIndex, Math.min(item.recurrence.dayOfMonth, monthEnd.getDate())))].filter(
      (occurrence) => occurrence.scheduledDate >= item.startDate,
    );
  }

  if (item.recurrence.frequency === 'twice_monthly') {
    return [item.recurrence.firstDay, item.recurrence.secondDay].map((day) =>
      build(new Date(year, monthIndex, Math.min(day, monthEnd.getDate()))),
    ).filter((occurrence) => occurrence.scheduledDate >= item.startDate);
  }

  const dates: Occurrence[] = [];
  const date = new Date(monthStart);
  while (date <= monthEnd) {
    if (date.getDay() === item.recurrence.dayOfWeek) {
      const occurrence = build(new Date(date));
      if (occurrence.scheduledDate >= item.startDate) dates.push(occurrence);
    }
    date.setDate(date.getDate() + 1);
  }
  return dates;
}

function createInitialState(locale: string, currency: string, timeZone: string): BudgetState {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const baseItems: FinancialItem[] = [
    { id: 'rent', name: 'Home mortgage', type: 'home_loan', amount: 1640, currency: 'USD', startDate: dateInMonth(0, 1), recurrence: { frequency: 'monthly', dayOfMonth: 1 }, debt: { currentBalance: 218400, aprPercent: 6.25 }, isActive: true },
    { id: 'power', name: 'Electric utility', type: 'utility', amount: 142.6, currency: 'USD', startDate: dateInMonth(0, 8), recurrence: { frequency: 'monthly', dayOfMonth: 8 }, isActive: true },
    { id: 'streaming', name: 'Streamline+', type: 'subscription', amount: 18.99, currency: 'USD', startDate: dateInMonth(0, 12), recurrence: { frequency: 'monthly', dayOfMonth: 12 }, isActive: true },
    { id: 'car', name: 'Auto loan', type: 'auto_loan', amount: 428, currency: 'USD', startDate: dateInMonth(0, 16), recurrence: { frequency: 'monthly', dayOfMonth: 16 }, debt: { currentBalance: 12480, aprPercent: 4.9 }, isActive: true },
    { id: 'card', name: 'Everyday card', type: 'credit_card', amount: 185, currency: 'USD', startDate: dateInMonth(0, 21), recurrence: { frequency: 'monthly', dayOfMonth: 21 }, debt: { currentBalance: 2430, aprPercent: 19.99, creditLimit: 8000 }, isActive: true },
    { id: 'paycheck', name: 'Paycheck', type: 'paycheck', amount: 2180, currency: 'USD', startDate: dateInMonth(0, 1), recurrence: { frequency: 'twice_monthly', firstDay: 1, secondDay: 15 }, isActive: true },
    { id: 'groceries', name: 'Groceries', type: 'groceries', amount: 125, currency: 'USD', startDate: dateInMonth(0, 1), recurrence: { frequency: 'weekly', dayOfWeek: 5 }, isActive: true },
    { id: 'fuel', name: 'Gas', type: 'fuel', amount: 58, currency: 'USD', startDate: dateInMonth(0, 1), recurrence: { frequency: 'weekly', dayOfWeek: 2 }, isActive: true },
    { id: 'mobile', name: 'Mobile plan', type: 'subscription', amount: 64, currency: 'USD', startDate: dateInMonth(0, 31), recurrence: { frequency: 'monthly', dayOfMonth: 31 }, isActive: true },
    { id: 'personal', name: 'Personal loan', type: 'personal_loan', amount: 172, currency: 'USD', startDate: dateInMonth(0, 27), recurrence: { frequency: 'monthly', dayOfMonth: 27 }, debt: { currentBalance: 3860, aprPercent: 11.2 }, isActive: true },
    { id: 'music', name: 'Soundwave Music', type: 'subscription', amount: 10.99, currency: 'USD', startDate: dateInMonth(0, 4), recurrence: { frequency: 'monthly', dayOfMonth: 4 }, isActive: true },
    { id: 'water', name: 'Water service', type: 'utility', amount: 64.25, currency: 'USD', startDate: dateInMonth(0, 14), recurrence: { frequency: 'monthly', dayOfMonth: 14 }, isActive: true },
    { id: 'gas-utility', name: 'Natural gas', type: 'utility', amount: 82.4, currency: 'USD', startDate: dateInMonth(0, 20), recurrence: { frequency: 'monthly', dayOfMonth: 20 }, isActive: true },
    { id: 'travel-card', name: 'Travel card', type: 'credit_card', amount: 95, currency: 'USD', startDate: dateInMonth(0, 9), recurrence: { frequency: 'monthly', dayOfMonth: 9 }, debt: { currentBalance: 3250, aprPercent: 22.9, creditLimit: 12000 }, isActive: true },
    { id: 'student-loan', name: 'Student loan', type: 'personal_loan', amount: 210, currency: 'USD', startDate: dateInMonth(0, 5), recurrence: { frequency: 'monthly', dayOfMonth: 5 }, debt: { currentBalance: 18400, aprPercent: 5.5 }, isActive: true },
    { id: 'motorcycle-loan', name: 'Motorcycle loan', type: 'auto_loan', amount: 185, currency: 'USD', startDate: dateInMonth(0, 24), recurrence: { frequency: 'monthly', dayOfMonth: 24 }, debt: { currentBalance: 6800, aprPercent: 7.2 }, isActive: true },
    { id: 'rental-mortgage', name: 'Rental property loan', type: 'home_loan', amount: 1260, currency: 'USD', startDate: dateInMonth(0, 15), recurrence: { frequency: 'monthly', dayOfMonth: 15 }, debt: { currentBalance: 165000, aprPercent: 6.5 }, isActive: true },
    { id: 'auto-insurance', name: 'Auto insurance', type: 'insurance', amount: 132, currency: 'USD', startDate: dateInMonth(0, 18), recurrence: { frequency: 'monthly', dayOfMonth: 18 }, isActive: true },
    { id: 'home-insurance', name: 'Home insurance', type: 'insurance', amount: 96, currency: 'USD', startDate: dateInMonth(0, 10), recurrence: { frequency: 'monthly', dayOfMonth: 10 }, isActive: true },
    { id: 'internet', name: 'Home internet', type: 'other_bill', amount: 79, currency: 'USD', startDate: dateInMonth(0, 22), recurrence: { frequency: 'monthly', dayOfMonth: 22 }, isActive: true },
    { id: 'daycare', name: 'Childcare', type: 'other_bill', amount: 525, currency: 'USD', startDate: dateInMonth(0, 3), recurrence: { frequency: 'monthly', dayOfMonth: 3 }, isActive: true },
  ];
  const items = baseItems.map((item) => ({ ...item, currency }));
  const occurrences = items.flatMap((item) => occurrencesForHorizon(item));

  return {
    items,
    occurrences,
    accounts: [
      { id: 'checking', name: 'Everyday checking', type: 'checking', balance: 3680.25, currency, asOfDate: today },
    ],
    locale,
    timeZone,
    currency,
  };
}

function occurrencesForHorizon(item: FinancialItem, firstMonthOffset = 0) {
  return Array.from({ length: forecastMonthsAhead + 1 }, (_, index) =>
    occurrencesForItem(item, firstMonthOffset + index),
  ).flat();
}
function copyState(state: BudgetState): BudgetState {
  return {
    ...state,
    items: state.items.map((item) => ({ ...item, recurrence: item.recurrence ? { ...item.recurrence } : null, debt: item.debt ? { ...item.debt } : undefined })),
    occurrences: state.occurrences.map((occurrence) => ({ ...occurrence })),
    accounts: state.accounts.map((account) => ({ ...account })),
  };
}

export function getForecastRows(state: BudgetState, account: Account, year: number, monthIndex: number): ForecastRow[] {
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthEnd = new Date(year, monthIndex + 1, 0);
  const monthEndKey = `${monthEnd.getFullYear()}-${String(monthEnd.getMonth() + 1).padStart(2, '0')}-${String(monthEnd.getDate()).padStart(2, '0')}`;
  const itemsById = new Map(state.items.map((item) => [item.id, item]));
  const occurrences = state.occurrences
    .filter((occurrence) => occurrence.status !== 'cancelled')
    .map((occurrence) => ({
      occurrence,
      date: occurrence.effectiveDate ?? occurrence.scheduledDate,
      item: itemsById.get(occurrence.itemId),
    }))
    .filter((row) => row.item?.isActive && row.date <= monthEndKey)
    .sort((left, right) => left.date.localeCompare(right.date) || left.item!.name.localeCompare(right.item!.name));

  let projectedBalance = account.balance;
  const targetRows: ForecastRow[] = [];
  for (const { occurrence, date, item } of occurrences) {
    const amount = occurrence.amountOverride ?? item!.amount;
    if (occurrence.status === 'planned') {
      projectedBalance += itemIsIncome(item!.type) ? amount : -amount;
    }
    if (date.startsWith(monthKey)) targetRows.push({ occurrence, item: item!, date, amount, projectedBalance });
  }
  return targetRows;
}

export class MockBudgetRepository implements BudgetRepository {
  private state: BudgetState;

  constructor(locale: string, currency: string, timeZone: string) {
    this.state = createInitialState(locale, currency, timeZone);
  }

  async load() {
    return copyState(this.state);
  }

  async setOccurrencePaid(occurrenceId: string, paid: boolean) {
    const occurrence = this.state.occurrences.find((entry) => entry.id === occurrenceId);
    if (occurrence) occurrence.status = paid ? 'paid' : 'planned';
  }

  async updateOccurrence(occurrenceId: string, effectiveDate: string, amount: number) {
    const occurrence = this.state.occurrences.find((entry) => entry.id === occurrenceId);
    if (occurrence) {
      occurrence.effectiveDate = effectiveDate;
      occurrence.amountOverride = amount;
    }
  }

  async cancelOccurrence(occurrenceId: string) {
    const occurrence = this.state.occurrences.find((entry) => entry.id === occurrenceId);
    if (occurrence) occurrence.status = 'cancelled';
  }

  async saveItem(item: FinancialItem) {
    const existingIndex = this.state.items.findIndex((entry) => entry.id === item.id);
    if (existingIndex >= 0) {
      this.state.items[existingIndex] = { ...item };
      const today = new Date();
      const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const preserved = this.state.occurrences.filter((occurrence) =>
        occurrence.itemId !== item.id
        || occurrence.scheduledDate < todayKey
        || occurrence.status !== 'planned'
        || occurrence.effectiveDate != null
        || occurrence.amountOverride != null,
      );
      const preservedIds = new Set(preserved.map((occurrence) => occurrence.id));
      const regenerated = occurrencesForHorizon(item).filter((occurrence) => !preservedIds.has(occurrence.id));
      this.state.occurrences = [...preserved, ...regenerated];
      return;
    }
    this.state.items.push({ ...item });
    this.state.occurrences.push(...occurrencesForHorizon(item));
  }

  async saveAccount(account: Account) {
    const index = this.state.accounts.findIndex((entry) => entry.id === account.id);
    if (index >= 0) this.state.accounts[index] = { ...account };
  }

  async savePreferences(locale: string, currency: string) {
    this.state.locale = locale;
    this.state.currency = currency;
    // The prototype uses synthetic amounts, so its fixtures follow the selected currency label.
    this.state.items = this.state.items.map((item) => ({ ...item, currency }));
    this.state.accounts = this.state.accounts.map((account) => ({ ...account, currency }));
  }
}