import { SymbolView } from 'expo-symbols';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppScreen, Money, PageHeading, Surface } from '@/components/budget/ui';
import { palette } from '@/components/budget/theme';
import { getForecastRows } from '@/data/mockBudgetRepository';
import { formatMoney, formatShortDate, itemIsIncome, ItemType } from '@/domain/budget';
import { useBudget } from '@/providers/BudgetProvider';

const typeIcons = {
  subscription: { ios: 'play.rectangle', android: 'subscriptions', web: 'subscriptions' },
  utility: { ios: 'bolt', android: 'electrical_services', web: 'electrical_services' },
  credit_card: { ios: 'creditcard', android: 'credit_card', web: 'credit_card' },
  personal_loan: { ios: 'banknote', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  auto_loan: { ios: 'car', android: 'directions_car', web: 'directions_car' },
  home_loan: { ios: 'house', android: 'home', web: 'home' },
  insurance: { ios: 'shield.lefthalf.filled', android: 'shield', web: 'shield' },
  other_bill: { ios: 'doc.text', android: 'receipt_long', web: 'receipt_long' },
  groceries: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' },
  fuel: { ios: 'fuelpump', android: 'local_gas_station', web: 'local_gas_station' },
  discretionary: { ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' },
  other_expense: { ios: 'creditcard', android: 'payments', web: 'payments' },
  paycheck: { ios: 'dollarsign.circle', android: 'payments', web: 'payments' },
  other_income: { ios: 'arrow.down.left.circle', android: 'south_west', web: 'south_west' },
} as const satisfies Record<ItemType, { ios: string; android: string; web: string }>;

const typeIconBackgrounds = {
  subscription: '#E6EFF2',
  utility: palette.coralWash,
  credit_card: '#E8EEF3',
  personal_loan: '#E9F0E6',
  auto_loan: palette.greenWash,
  home_loan: '#E4EFEA',
  insurance: '#EEF1E3',
  other_bill: '#EEF0ED',
  groceries: '#EAF2DF',
  fuel: '#F4EFDF',
  discretionary: '#F0EAE4',
  other_expense: palette.coralWash,
  paycheck: '#E3F0E5',
  other_income: '#E4EFF0',
} as const satisfies Record<ItemType, string>;

type SymbolName = ComponentProps<typeof SymbolView>['name'];

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function fullDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00`));
}

function todayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export default function HomeScreen() {
  const { state, saveAccount } = useBudget();
  const [isEditingBalance, setIsEditingBalance] = useState(false);
  const [balanceDraft, setBalanceDraft] = useState('');
  const now = new Date();

  if (!state) return <AppScreen><Text style={styles.loading}>Loading dashboard...</Text></AppScreen>;
  const account = state.accounts.find((entry) => entry.type === 'checking') ?? state.accounts[0];
  if (!account) return <AppScreen><Text style={styles.loading}>Add a checking balance to see your snapshot.</Text></AppScreen>;

  const monthRows = getForecastRows(state, account, now.getFullYear(), now.getMonth());
  const plannedIncome = monthRows.reduce((sum, row) => sum + (row.occurrence.status === 'planned' && itemIsIncome(row.item.type) ? row.amount : 0), 0);
  const plannedSpending = monthRows.reduce((sum, row) => sum + (row.occurrence.status === 'planned' && !itemIsIncome(row.item.type) ? row.amount : 0), 0);
  const projectedBalance = monthRows.at(-1)?.projectedBalance ?? account.balance;
  const totalFlow = plannedIncome + plannedSpending;
  const incomeShare = totalFlow > 0 ? (plannedIncome / totalFlow) * 100 : 0;
  const projectedShare = account.balance + plannedIncome > 0
    ? Math.max(0, Math.min(100, projectedBalance / (account.balance + plannedIncome) * 100))
    : 0;
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthName = new Intl.DateTimeFormat(state.locale, { month: 'long', year: 'numeric' }).format(now);
  const upcoming = state.occurrences
    .filter((occurrence) => occurrence.status === 'planned')
    .map((occurrence) => ({
      occurrence,
      date: occurrence.effectiveDate ?? occurrence.scheduledDate,
      item: state.items.find((entry) => entry.id === occurrence.itemId),
    }))
    .filter((row) => row.item?.isActive && !itemIsIncome(row.item.type) && row.date.startsWith(monthKey))
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(0, 3);
  const debts = state.items.filter((item) => item.isActive && item.debt && ['credit_card', 'personal_loan'].includes(item.type));
  const totalDebt = debts.reduce((sum, item) => sum + (item.debt?.currentBalance ?? 0), 0);
  const creditCardDebt = debts.filter((item) => item.type === 'credit_card').reduce((sum, item) => sum + (item.debt?.currentBalance ?? 0), 0);
  const personalLoanDebt = debts.filter((item) => item.type === 'personal_loan').reduce((sum, item) => sum + (item.debt?.currentBalance ?? 0), 0);

  const updateBalance = (value: string) => {
    setBalanceDraft(value);
    const balance = Number(value.replace(/,/g, ''));
    if (value.trim() && Number.isFinite(balance) && balance >= 0) {
      void saveAccount({ ...account, balance, asOfDate: todayString() });
    }
  };

  const toggleBalanceEdit = () => {
    if (isEditingBalance) {
      setIsEditingBalance(false);
      return;
    }
    setBalanceDraft(String(account.balance));
    setIsEditingBalance(true);
  };

  return (
    <AppScreen>
      <View style={styles.headerGroup}>
        <PageHeading
          eyebrow="Pace · Money plan"
          title={greeting()}
          fontSizeOffset={1}
          titleColor="#000000"
          trailing={
            <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={() => router.push('/settings')} style={styles.profileButton}>
              <Text style={styles.profileInitial}>B</Text>
            </Pressable>
          }
        />
        <Text style={styles.subtitle}>Here’s your financial snapshot.</Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.balanceHalf}>
          <Pressable onPress={toggleBalanceEdit} style={styles.metricHeading}>
            <Text style={styles.metricLabel}>Available balance</Text>
            <SymbolView name={{ ios: isEditingBalance ? 'checkmark' : 'chevron.right', android: isEditingBalance ? 'check' : 'chevron_right', web: isEditingBalance ? 'check' : 'chevron_right' }} tintColor="#D8E5DB" size={15} />
          </Pressable>
          {isEditingBalance ? (
            <TextInput
              accessibilityLabel="Available balance"
              autoFocus
              keyboardType="decimal-pad"
              value={balanceDraft}
              onChangeText={updateBalance}
              onSubmitEditing={() => setIsEditingBalance(false)}
              style={styles.primaryInput}
            />
          ) : (
            <Text style={styles.primaryMetric}>{formatMoney(account.balance, account.currency, state.locale)}</Text>
          )}
          <Text style={styles.metricFoot}>{isEditingBalance ? 'Tap check when finished' : `Updated ${formatShortDate(account.asOfDate, state.locale)}`}</Text>
        </View>
        <View style={styles.balanceDivider} />
        <Pressable accessibilityRole="button" accessibilityLabel="View monthly forecast" onPress={() => router.push('/forecast')} style={styles.balanceHalf}>
          <View style={styles.metricHeading}>
            <Text style={styles.metricLabel}>Projected month-end</Text>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor="#D8E5DB" size={15} />
          </View>
          <Text style={styles.secondaryMetric}>{formatMoney(projectedBalance, account.currency, state.locale)}</Text>
          <View style={styles.changeRow}>
            <SymbolView
              name={projectedBalance >= account.balance ? { ios: 'arrow.up.right', android: 'north_east', web: 'north_east' } : { ios: 'arrow.down.right', android: 'south_east', web: 'south_east' }}
              tintColor={projectedBalance >= account.balance ? '#8FC49A' : '#F08A7D'}
              size={12}
            />
            <Text style={styles.metricFoot}>
              <Text style={projectedBalance >= account.balance ? styles.positiveChange : styles.negativeChange}>
                {formatMoney(Math.abs(projectedBalance - account.balance), account.currency, state.locale)}
              </Text>
              {' from balance'}
            </Text>
          </View>
        </Pressable>
      </View>

      <Surface style={styles.outlookCard}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionCardTitle}>Monthly outlook</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/forecast')} style={styles.inlineLink}>
            <Text style={styles.inlineLinkText}>{monthName}</Text>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.muted} size={14} />
          </Pressable>
        </View>
        <View style={styles.flowTrack}>
          <View style={[styles.flowIncome, { width: `${incomeShare}%` }]} />
          <View style={[styles.flowMarker, { left: `${projectedShare}%` }]} />
        </View>
        <View style={styles.flowMetrics}>
          <Metric label="Income" amount={plannedIncome} currency={account.currency} locale={state.locale} />
          <Metric label="Planned spending" amount={-plannedSpending} currency={account.currency} locale={state.locale} align="center" />
          <Metric label="Projected balance" amount={projectedBalance} currency={account.currency} locale={state.locale} align="right" />
        </View>
      </Surface>

      <Surface style={styles.upcomingCard}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionCardTitle}>Upcoming bills</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/bills')} style={styles.inlineLink}>
            <Text style={styles.inlineLinkText}>See all</Text>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.muted} size={14} />
          </Pressable>
        </View>
        {upcoming.map(({ occurrence, date, item }, index) => {
          if (!item) return null;
          const overdue = date < account.asOfDate;
          return (
            <Pressable key={occurrence.id} onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id, occurrence: occurrence.id } })} style={styles.upcomingRow}>
              <View style={[styles.upcomingIcon, { backgroundColor: typeIconBackgrounds[item.type] }]}>
                <SymbolView name={typeIcons[item.type]} tintColor={palette.ink} size={19} />
              </View>
              <View style={styles.upcomingCopy}>
                <View style={styles.upcomingTitleRow}>
                  <Text numberOfLines={1} style={styles.upcomingName}>{item.name}</Text>
                  {overdue ? <Text style={styles.overdueTag}>Overdue</Text> : null}
                </View>
                <Text style={styles.dueText}>Due {fullDate(date, state.locale)}</Text>
              </View>
              <Money amount={occurrence.amountOverride ?? item.amount} currency={item.currency} locale={state.locale} style={styles.upcomingAmount} />
              {index < upcoming.length - 1 ? <View style={styles.upcomingDivider} /> : null}
            </Pressable>
          );
        })}
        {upcoming.length === 0 ? <Text style={styles.emptyMessage}>No upcoming bills</Text> : null}
      </Surface>

      <Surface style={styles.debtCard}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionCardTitle}>Debt snapshot</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/debt')} style={styles.inlineLink}>
            <Text style={styles.inlineLinkText}>See details</Text>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.muted} size={14} />
          </Pressable>
        </View>
        <View style={styles.debtSummary}>
          <View style={styles.debtTotalBlock}>
            <Text style={styles.debtTotal}>{formatMoney(totalDebt, state.currency, state.locale)}</Text>
            <Text style={styles.debtDetail}>Payoff debt · {debts.length} accounts</Text>
          </View>
          <DebtRing creditCardDebt={creditCardDebt} personalLoanDebt={personalLoanDebt} />
          <View style={styles.debtBreakdown}>
            {creditCardDebt > 0 ? <DebtBreakdown label="Credit cards" amount={creditCardDebt} currency={state.currency} locale={state.locale} /> : null}
            {personalLoanDebt > 0 ? <DebtBreakdown label="Personal loans" amount={personalLoanDebt} currency={state.currency} locale={state.locale} secondary /> : null}
            {debts.length === 0 ? <Text style={styles.debtDetail}>No debt details yet</Text> : null}
          </View>
        </View>
      </Surface>

      <View style={styles.quickActionsSection}>
        <Text style={styles.quickActionsTitle}>Quick actions</Text>
        <View style={styles.quickActions}>
          <QuickAction name={{ ios: 'pencil', android: 'edit', web: 'edit' }} label="Update balance" onPress={() => router.push('/forecast')} />
          <QuickAction name={{ ios: 'plus', android: 'add', web: 'add' }} label="Add plan" onPress={() => router.push({ pathname: '/item/[id]', params: { id: 'new' } })} />
          <QuickAction name={{ ios: 'arrow.down.left', android: 'south_west', web: 'south_west' }} label="Add income" onPress={() => router.push({ pathname: '/item/[id]', params: { id: 'new', type: 'paycheck' } })} />
          <QuickAction name={{ ios: 'creditcard', android: 'payments', web: 'payments' }} label="Record expense" onPress={() => router.push({ pathname: '/item/[id]', params: { id: 'new', type: 'other_expense' } })} />
        </View>
      </View>
    </AppScreen>
  );
}

function Metric({ label, amount, currency, locale, align = 'left' }: {
  label: string;
  amount: number;
  currency: string;
  locale: string;
  align?: 'left' | 'center' | 'right';
}) {
  return (
    <View style={[styles.metric, align === 'center' && styles.metricCenter, align === 'right' && styles.metricRight]}>
      <Money amount={amount} currency={currency} locale={locale} style={styles.flowAmount} />
      <Text style={styles.flowLabel}>{label}</Text>
    </View>
  );
}

function DebtRing({ creditCardDebt, personalLoanDebt }: { creditCardDebt: number; personalLoanDebt: number }) {
  const total = creditCardDebt + personalLoanDebt;
  const size = 72;
  const center = size / 2;
  const radius = 27;
  const circumference = 2 * Math.PI * radius;
  const creditLength = total > 0 ? creditCardDebt / total * circumference : 0;
  const loanLength = total > 0 ? personalLoanDebt / total * circumference : 0;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel="Debt composition">
      <Circle cx={center} cy={center} r={radius} fill="none" stroke={palette.greenWash} strokeWidth={14} />
      {creditLength > 0 ? (
        <Circle
          cx={center} cy={center} r={radius} fill="none" stroke={palette.dark} strokeWidth={14}
          strokeDasharray={`${creditLength} ${circumference - creditLength}`}
          transform={`rotate(-90 ${center} ${center})`}
        />
      ) : null}
      {loanLength > 0 ? (
        <Circle
          cx={center} cy={center} r={radius} fill="none" stroke={palette.paleGreen} strokeWidth={14}
          strokeDasharray={`${loanLength} ${circumference - loanLength}`}
          strokeDashoffset={-creditLength}
          transform={`rotate(-90 ${center} ${center})`}
        />
      ) : null}
    </Svg>
  );
}

function DebtBreakdown({ label, amount, currency, locale, secondary = false }: {
  label: string;
  amount: number;
  currency: string;
  locale: string;
  secondary?: boolean;
}) {
  return (
    <View style={styles.debtBreakdownRow}>
      <View style={[styles.debtDot, secondary && styles.debtDotSecondary]} />
      <View style={styles.debtBreakdownCopy}>
        <Text numberOfLines={1} style={styles.debtName}>{label}</Text>
        <Text style={styles.debtAmount}>{formatMoney(amount, currency, locale)}</Text>
      </View>
    </View>
  );
}

function QuickAction({ name, label, onPress }: { name: SymbolName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.quickAction}>
      <View style={styles.quickActionIcon}>
        <SymbolView name={name} tintColor={palette.ink} size={20} />
      </View>
      <Text style={styles.quickActionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loading: { color: palette.muted, paddingTop: 30 },
  profileButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: palette.greenWash },
  profileInitial: { color: palette.ink, fontSize: 18, fontWeight: '700' },
  headerGroup: { gap: 0 },
  subtitle: { color: '#000000', fontSize: 15, opacity: 0.8 },
  pressed: { opacity: 0.82 },
  summaryCard: { flexDirection: 'row', alignItems: 'stretch', backgroundColor: palette.dark, borderColor: palette.dark, borderRadius: 10, paddingVertical: 15, paddingHorizontal: 14 },
  balanceHalf: { flex: 1, justifyContent: 'center', gap: 5 },
  metricHeading: { minHeight: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  metricLabel: { flexShrink: 1, color: '#D8E5DB', fontSize: 11, fontWeight: '600' },
  primaryMetric: { color: '#FFFFFF', fontSize: 26, lineHeight: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  primaryInput: { color: '#FFFFFF', fontSize: 25, lineHeight: 31, fontWeight: '700', paddingVertical: 0 },
  secondaryMetric: { color: '#FFFFFF', fontSize: 23, lineHeight: 30, fontWeight: '700', fontVariant: ['tabular-nums'] },
  metricFoot: { color: '#D8E5DB', fontSize: 11 },
  changeRow: { minHeight: 13, flexDirection: 'row', alignItems: 'center', gap: 3 },
  positiveChange: { color: '#9BE3AB', fontWeight: '700' },
  negativeChange: { color: '#FF7669', fontWeight: '700' },
  balanceDivider: { width: StyleSheet.hairlineWidth, backgroundColor: '#678078', marginHorizontal: 12 },
  outlookCard: { gap: 12, borderColor: 'rgba(212, 228, 218, 0.6)', borderRadius: 10, borderTopLeftRadius: 10, borderBottomLeftRadius: 10, borderTopRightRadius: 10, borderBottomRightRadius: 10, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 14 },
  sectionHeading: { minHeight: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { color: palette.ink, fontSize: 17, fontWeight: '700' },
  quickActionsTitle: { color: '#000000', fontSize: 17, fontWeight: '700' },
  sectionCardTitle: { color: '#000000', fontSize: 17, fontWeight: '700' },
  inlineLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  inlineLinkText: { color: palette.muted, fontSize: 12 },
  flowTrack: { height: 14, overflow: 'visible', flexDirection: 'row', backgroundColor: '#E8EBE5', borderRadius: 10 },
  flowIncome: { height: '100%', backgroundColor: palette.green, borderRadius: 10 },
  flowMarker: { position: 'absolute', top: -3, bottom: -3, width: 2, backgroundColor: palette.ink },
  flowMetrics: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  metric: { flex: 1, gap: 2 },
  metricCenter: { alignItems: 'center' },
  metricRight: { alignItems: 'flex-end' },
  flowAmount: { color: '#000000', fontSize: 14 },
  flowLabel: { color: palette.muted, fontSize: 11 },
  upcomingCard: { gap: 4, borderColor: 'rgba(212, 228, 218, 0.6)', borderRadius: 10, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 14 },
  upcomingRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 9, position: 'relative' },
  upcomingIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  upcomingCopy: { flex: 1, minWidth: 0, gap: 3 },
  upcomingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  upcomingName: { flexShrink: 1, color: '#000000', fontSize: 13, fontWeight: '700' },
  overdueTag: { color: '#C62828', backgroundColor: '#FCE4E4', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 5, fontSize: 9, fontWeight: '700' },
  dueText: { color: palette.muted, fontSize: 11 },
  upcomingAmount: { color: '#000000', fontSize: 13 },
  upcomingDivider: { position: 'absolute', bottom: 0, left: 45, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  emptyMessage: { color: palette.muted, paddingVertical: 12, fontSize: 13 },
  debtCard: { gap: 10, borderColor: 'rgba(212, 228, 218, 0.6)', borderRadius: 10, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 14 },
  debtSummary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  debtTotalBlock: { flex: 1 },
  debtTotal: { color: '#000000', fontSize: 25, lineHeight: 31, fontWeight: '700', fontVariant: ['tabular-nums'] },
  debtDetail: { color: palette.muted, fontSize: 11 },
  debtAmount: { color: '#000000', fontSize: 11 },
  debtBreakdown: { flex: 1, gap: 8 },
  debtBreakdownRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  debtDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.green },
  debtDotSecondary: { backgroundColor: palette.paleGreen },
  debtBreakdownCopy: { flex: 1, minWidth: 0 },
  debtName: { color: palette.muted, fontSize: 11, fontWeight: '600' },
  quickActionsSection: { gap: 10 },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  quickAction: { flex: 1, minWidth: 0, minHeight: 82, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 3, paddingVertical: 8, borderWidth: 1, borderColor: palette.line, borderRadius: 8, backgroundColor: palette.surface },
  quickActionIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: palette.greenWash },
  quickActionLabel: { color: palette.ink, fontSize: 10, lineHeight: 13, fontWeight: '600', textAlign: 'center' },
});
