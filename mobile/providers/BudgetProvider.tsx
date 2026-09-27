import { createContext, PropsWithChildren, useContext, useEffect, useState } from 'react';
import { useCalendars, useLocales } from 'expo-localization';

import { MockBudgetRepository } from '@/data/mockBudgetRepository';
import { Account, BudgetState, currencyForRegion, FinancialItem } from '@/domain/budget';

interface BudgetContextValue {
  state: BudgetState | null;
  setOccurrencePaid: (occurrenceId: string, paid: boolean) => Promise<void>;
  updateOccurrence: (occurrenceId: string, effectiveDate: string, amount: number) => Promise<void>;
  cancelOccurrence: (occurrenceId: string) => Promise<void>;
  saveItem: (item: FinancialItem) => Promise<void>;
  saveAccount: (account: Account) => Promise<void>;
  savePreferences: (locale: string, currency: string) => Promise<void>;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetProvider({ children }: PropsWithChildren) {
  const [deviceLocale] = useLocales();
  const [deviceCalendar] = useCalendars();
  const [repository] = useState(() => new MockBudgetRepository(
    deviceLocale.languageTag,
    deviceLocale.currencyCode ?? deviceLocale.languageCurrencyCode ?? currencyForRegion(deviceLocale.regionCode),
    deviceCalendar.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
  ));
  const [state, setState] = useState<BudgetState | null>(null);

  useEffect(() => {
    void repository.load().then(setState);
  }, [repository]);

  async function refresh() {
    setState(await repository.load());
  }

  async function setOccurrencePaid(occurrenceId: string, paid: boolean) {
    await repository.setOccurrencePaid(occurrenceId, paid);
    await refresh();
  }

  async function updateOccurrence(occurrenceId: string, effectiveDate: string, amount: number) {
    await repository.updateOccurrence(occurrenceId, effectiveDate, amount);
    await refresh();
  }

  async function cancelOccurrence(occurrenceId: string) {
    await repository.cancelOccurrence(occurrenceId);
    await refresh();
  }

  async function saveItem(item: FinancialItem) {
    await repository.saveItem(item);
    await refresh();
  }

  async function saveAccount(account: Account) {
    await repository.saveAccount(account);
    await refresh();
  }

  async function savePreferences(locale: string, currency: string) {
    await repository.savePreferences(locale, currency);
    await refresh();
  }

  return (
    <BudgetContext.Provider
      value={{
        state,
        setOccurrencePaid,
        updateOccurrence,
        cancelOccurrence,
        saveItem,
        saveAccount,
        savePreferences,
      }}
    >
      {children}
    </BudgetContext.Provider>
  );
}

export function useBudget() {
  const context = useContext(BudgetContext);
  if (!context) throw new Error('useBudget must be used inside BudgetProvider');
  return context;
}