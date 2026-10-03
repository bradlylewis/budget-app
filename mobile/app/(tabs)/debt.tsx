import { useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { AppScreen, HomeButton, Money, Surface, TypeTag } from '@/components/budget/ui';
import { palette } from '@/components/budget/theme';
import { FinancialItem, formatMoney, ITEM_LABELS } from '@/domain/budget';
import { useBudget } from '@/providers/BudgetProvider';

function isCoreDebt(item: FinancialItem) {
  return item.type === 'credit_card' || item.type === 'personal_loan';
}

export default function DebtScreen() {
  const { state } = useBudget();
  const [includeAuto, setIncludeAuto] = useState(false);
  const [includeHome, setIncludeHome] = useState(false);

  const debts = useMemo(() => {
    if (!state) return [];
    return state.items.filter((item) => {
      if (!item.isActive || !item.debt) return false;
      if (isCoreDebt(item)) return true;
      if (item.type === 'auto_loan') return includeAuto;
      if (item.type === 'home_loan') return includeHome;
      return false;
    });
  }, [includeAuto, includeHome, state]);

  if (!state) return <AppScreen><Text style={styles.muted}>Loading debts...</Text></AppScreen>;
  const total = debts.reduce((sum, item) => sum + (item.debt?.currentBalance ?? 0), 0);

  return (
    <AppScreen>
      <View style={styles.pageHeader}>
        <View style={styles.pageBackButton}><HomeButton /></View>
        <Text style={styles.pageTitle}>Debt overview</Text>
      </View>
      <Surface style={styles.totalCard}>
        <Text style={styles.totalLabel}>Included debt</Text>
        <Text style={styles.totalAmount}>{formatMoney(total, state.currency, state.locale)}</Text>
        <View style={styles.totalFoot}>
          <Text style={styles.totalFootText}>{debts.length} accounts included</Text>
          <View style={styles.totalMark}><Text style={styles.totalMarkText}>DEBT</Text></View>
        </View>
      </Surface>

      <Surface style={styles.optionsCard}>
        <Text style={styles.optionTitle}>Include in total</Text>
        <View style={styles.optionRow}>
          <View style={styles.optionCopy}>
            <Text style={styles.optionName}>Auto loans</Text>
            <Text style={styles.optionDetail}>Off by default</Text>
          </View>
          <Switch value={includeAuto} onValueChange={setIncludeAuto} trackColor={{ false: '#D7DDD5', true: '#A8CDB8' }} thumbColor={includeAuto ? palette.green : '#FFFFFF'} />
        </View>
        <View style={styles.rule} />
        <View style={styles.optionRow}>
          <View style={styles.optionCopy}>
            <Text style={styles.optionName}>Home loans</Text>
            <Text style={styles.optionDetail}>Off by default</Text>
          </View>
          <Switch value={includeHome} onValueChange={setIncludeHome} trackColor={{ false: '#D7DDD5', true: '#A8CDB8' }} thumbColor={includeHome ? palette.green : '#FFFFFF'} />
        </View>
      </Surface>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Accounts</Text>
        <Text style={styles.sectionDetail}>Balance · APR</Text>
      </View>
      <View style={styles.debtList}>
        {debts.map((item) => (
          <Surface key={item.id} style={styles.debtCard}>
            <View style={styles.debtTop}>
              <View style={styles.debtNameWrap}>
                <Text style={styles.debtName}>{item.name}</Text>
                <TypeTag label={ITEM_LABELS[item.type]} tone={item.type === 'credit_card' ? 'coral' : 'gold'} />
              </View>
              <Money amount={item.debt?.currentBalance ?? 0} currency={item.currency} locale={state.locale} style={styles.debtBalance} />
            </View>
            <View style={styles.debtBottom}>
              <Text style={styles.debtMeta}>{item.debt?.aprPercent == null ? 'APR not set' : `${item.debt.aprPercent}% APR`}</Text>
              <Text style={styles.debtMeta}>Payment {formatMoney(item.amount, item.currency, state.locale)}/mo</Text>
            </View>
          </Surface>
        ))}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  muted: { color: palette.muted, paddingTop: 30 },
  pageHeader: { minHeight: 62, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  pageBackButton: { position: 'absolute', top: 0, bottom: 0, left: 0, justifyContent: 'center' },
  pageTitle: { color: '#000000', fontSize: 24, lineHeight: 30, fontWeight: '700' },
  totalCard: { backgroundColor: palette.dark, borderColor: palette.dark, padding: 18, gap: 9 },
  totalLabel: { color: '#C4D4CA', fontSize: 12, fontWeight: '600' },
  totalAmount: { color: '#FFFFFF', fontSize: 32, lineHeight: 39, fontWeight: '700', fontVariant: ['tabular-nums'] },
  totalFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalFootText: { color: '#C4D4CA', fontSize: 11 },
  totalMark: { paddingHorizontal: 7, paddingVertical: 4, borderWidth: 1, borderColor: '#62786B', borderRadius: 5 },
  totalMarkText: { color: '#DDE8E0', fontSize: 9, fontWeight: '700', letterSpacing: 0.8 },
  optionsCard: { gap: 8 },
  optionTitle: { color: palette.ink, fontSize: 13, fontWeight: '700', marginBottom: 2 },
  optionRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  optionCopy: { gap: 2 },
  optionName: { color: palette.ink, fontSize: 13, fontWeight: '600' },
  optionDetail: { color: palette.muted, fontSize: 10 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionTitle: { color: palette.ink, fontSize: 17, fontWeight: '700' },
  sectionDetail: { color: palette.muted, fontSize: 10 },
  debtList: { gap: 9 },
  debtCard: { gap: 8, padding: 11 },
  debtTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  debtNameWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  debtName: { flexShrink: 1, color: palette.ink, fontSize: 12, fontWeight: '700' },
  debtBalance: { fontSize: 13 },
  debtBottom: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  debtMeta: { color: palette.muted, fontSize: 10 },
});