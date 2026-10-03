import { SymbolView } from 'expo-symbols';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, HomeButton, Money, Surface } from '@/components/budget/ui';
import { palette, radii } from '@/components/budget/theme';
import { formatMoney, itemIsIncome } from '@/domain/budget';
import { getForecastRows } from '@/data/mockBudgetRepository';
import { useBudget } from '@/providers/BudgetProvider';

const maxMonthOffset = 12;

function dateHeading(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${date}T12:00:00`));
}

function dateNumber(date: string) {
  return Number(date.slice(-2));
}

function todayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export default function ForecastScreen() {
  const { state, setOccurrencePaid, saveAccount } = useBudget();
  const [monthOffset, setMonthOffset] = useState(0);
  const [isEditingBalance, setIsEditingBalance] = useState(false);
  const [balanceDraft, setBalanceDraft] = useState('');

  const monthDate = useMemo(() => {
    const current = new Date();
    return new Date(current.getFullYear(), current.getMonth() + monthOffset, 1);
  }, [monthOffset]);
  const monthLabel = new Intl.DateTimeFormat(state?.locale ?? 'en-US', { month: 'long', year: 'numeric' }).format(monthDate);
  const account = state?.accounts.find((entry) => entry.type === 'checking') ?? state?.accounts[0];
  const rows = state && account ? getForecastRows(state, account, monthDate.getFullYear(), monthDate.getMonth()) : [];
  const groups = rows.reduce<Record<string, typeof rows>>((result, row) => {
    (result[row.date] ??= []).push(row);
    return result;
  }, {});

  if (!state || !account) return <AppScreen><Text style={styles.loading}>Loading forecast...</Text></AppScreen>;

  const updateBalance = (value: string) => {
    setBalanceDraft(value);
    const balance = Number(value.replace(/,/g, ''));
    if (value.trim() && Number.isFinite(balance) && balance >= 0) {
      void saveAccount({ ...account, balance, asOfDate: todayString() });
    }
  };

  const beginBalanceEdit = () => {
    setBalanceDraft(String(account.balance));
    setIsEditingBalance(true);
  };

  return (
    <AppScreen>
      <View style={styles.pageHeader}>
        <View style={styles.pageTitleRow}>
          <View style={styles.pageBackButton}><HomeButton /></View>
          <Text style={styles.pageTitle}>Monthly forecast</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={() => router.push('/settings')} style={styles.profileButton}>
            <Text style={styles.profileInitial}>B</Text>
          </Pressable>
        </View>
        <View style={styles.monthSwitch}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            accessibilityState={{ disabled: monthOffset === 0 }}
            disabled={monthOffset === 0}
            onPress={() => setMonthOffset((offset) => Math.max(offset - 1, 0))}
            style={[styles.monthArrow, monthOffset === 0 && styles.monthArrowDisabled]}
          >
            <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.ink} size={17} />
          </Pressable>
          <Text style={styles.monthNavLabel}>{monthLabel}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            accessibilityState={{ disabled: monthOffset >= maxMonthOffset }}
            disabled={monthOffset >= maxMonthOffset}
            onPress={() => setMonthOffset((offset) => Math.min(offset + 1, maxMonthOffset))}
            style={[styles.monthArrow, monthOffset >= maxMonthOffset && styles.monthArrowDisabled]}
          >
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.ink} size={17} />
          </Pressable>
        </View>
      </View>

      <View style={styles.balanceRow}>
        <Text style={styles.balanceLabel}>Starting balance</Text>
        <View style={styles.balanceValueGroup}>
          {isEditingBalance ? (
            <>
              <TextInput
                accessibilityLabel="Starting balance"
                autoFocus
                keyboardType="decimal-pad"
                value={balanceDraft}
                onChangeText={updateBalance}
                style={styles.balanceInput}
              />
              <Text style={styles.balanceCurrency}>{account.currency}</Text>
            </>
          ) : (
            <Text style={styles.balanceAmount}>{formatMoney(account.balance, account.currency, state.locale)}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isEditingBalance ? 'Done editing starting balance' : 'Edit starting balance'}
            onPress={() => isEditingBalance ? setIsEditingBalance(false) : beginBalanceEdit()}
            style={styles.editBalanceButton}
          >
            <SymbolView
              name={isEditingBalance ? { ios: 'checkmark', android: 'check', web: 'check' } : { ios: 'pencil', android: 'edit', web: 'edit' }}
              tintColor={palette.ink}
              size={17}
            />
          </Pressable>
        </View>
      </View>

      {Object.entries(groups).map(([date, dayRows]) => (
        <View key={date} style={styles.dayGroup}>
          <View style={styles.dayHeading}>
            <Text style={styles.dayNumber}>{dateNumber(date)}</Text>
            <Text style={styles.dayTitle}>{dateHeading(date, state.locale)}</Text>
          </View>
          <Surface style={styles.daySurface}>
            {dayRows.map((row, index) => {
              const paid = row.occurrence.status === 'paid';
              const income = itemIsIncome(row.item.type);
              const pastAnchor = row.date < account.asOfDate;
              return (
                <View key={row.occurrence.id}>
                  <View style={styles.transactionRow}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: paid }}
                      accessibilityLabel={`${paid ? (income ? 'Mark not received' : 'Mark unpaid') : (income ? 'Mark received' : 'Mark paid')}: ${row.item.name}`}
                      onPress={() => setOccurrencePaid(row.occurrence.id, !paid)}
                      style={styles.checkButton}
                    >
                      <SymbolView
                        name={paid ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } : { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' }}
                        tintColor={paid ? palette.green : palette.muted}
                        size={23}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => router.push({ pathname: '/item/[id]', params: { id: row.item.id, occurrence: row.occurrence.id } })}
                      style={styles.transactionMain}
                    >
                      <Text numberOfLines={1} style={[styles.itemName, paid && styles.itemNamePaid]}>{row.item.name}</Text>
                      {paid ? <Text style={styles.paidLabel}>{income ? 'Received' : 'Paid'}</Text> : pastAnchor ? <Text style={styles.overdueLabel}>Overdue</Text> : null}
                    </Pressable>
                    <View style={styles.amountColumn}>
                      <Money amount={income ? row.amount : -row.amount} currency={row.item.currency} locale={state.locale} signed style={styles.transactionAmount} />
                      <Text style={styles.afterLabel}>after</Text>
                      <Text style={[styles.afterAmount, row.projectedBalance > 0 && styles.positive, row.projectedBalance < 0 && styles.negative]}>{formatMoney(row.projectedBalance, account.currency, state.locale)}</Text>
                    </View>
                  </View>
                  {index < dayRows.length - 1 ? <View style={styles.rowRule} /> : null}
                </View>
              );
            })}
          </Surface>
        </View>
      ))}

      {rows.length === 0 ? (
        <Surface style={styles.empty}>
          <Text style={styles.emptyTitle}>Nothing planned</Text>
        </Surface>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  loading: { color: palette.muted, paddingTop: 30 },
  pageHeader: { height: 86, gap: 2 },
  pageTitleRow: { height: 42, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  pageBackButton: { position: 'absolute', top: 0, bottom: 0, left: 0, justifyContent: 'center' },
  profileButton: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: palette.greenWash },
  profileInitial: { color: palette.ink, fontSize: 18, fontWeight: '700' },
  pageTitle: { color: '#000000', fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  balanceLabel: { flex: 1, color: palette.ink, fontSize: 13, fontWeight: '600' },
  balanceValueGroup: { flex: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7 },
  balanceAmount: { color: palette.ink, fontSize: 20, lineHeight: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  balanceInput: { flex: 1, minWidth: 80, color: palette.ink, fontSize: 20, lineHeight: 24, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'right', paddingVertical: 0 },
  balanceCurrency: { color: palette.muted, fontSize: 10, fontWeight: '600' },
  editBalanceButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  monthSwitch: { height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 42 },
  monthArrow: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.greenWash, borderRadius: radii.small },
  monthArrowDisabled: { opacity: 0.35 },
  monthNavLabel: { flex: 1, color: '#000000', fontSize: 20, lineHeight: 24, fontWeight: '500', textAlign: 'center' },
  dayGroup: { gap: 5 },
  dayHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2 },
  dayNumber: { width: 28, color: palette.muted, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  dayTitle: { color: palette.muted, fontSize: 12, fontWeight: '600' },
  daySurface: { paddingVertical: 0, paddingHorizontal: 9 },
  transactionRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 7 },
  checkButton: { width: 25, height: 38, alignItems: 'center', justifyContent: 'center' },
  transactionMain: { flex: 1, minWidth: 0, gap: 3 },
  itemName: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  itemNamePaid: { color: palette.muted, textDecorationLine: 'line-through' },
  paidLabel: { color: palette.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.3, textTransform: 'uppercase' },
  overdueLabel: { color: '#D32F2F', fontSize: 9, fontWeight: '700', letterSpacing: 0.3, textTransform: 'uppercase' },
  amountColumn: { width: 90, alignItems: 'flex-end', gap: 0 },
  transactionAmount: { fontSize: 11 },
  afterLabel: { color: palette.muted, fontSize: 8 },
  afterAmount: { color: palette.muted, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  positive: { color: '#16803D' },
  negative: { color: '#D32F2F' },
  rowRule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line, marginLeft: 36 },
  empty: { alignItems: 'center', paddingVertical: 25 },
  emptyTitle: { color: palette.muted, fontSize: 14, fontWeight: '600' },
});