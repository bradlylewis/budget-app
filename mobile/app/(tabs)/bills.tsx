import { SymbolView } from 'expo-symbols';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, Money, PageHeading, Surface, TypeTag } from '@/components/budget/ui';
import { palette, radii } from '@/components/budget/theme';
import { useBudget } from '@/providers/BudgetProvider';
import { FinancialItem, ITEM_GROUPS, ITEM_LABELS, ItemType } from '@/domain/budget';

type Filter = 'All' | 'Loans' | 'Subscriptions' | 'Utilities' | 'Expenses';

const filters: Filter[] = ['All', 'Loans', 'Subscriptions', 'Utilities', 'Expenses'];
const categoryOrder = ['Loans & cards', 'Subscriptions', 'Utilities', 'Insurance', 'Food', 'Transport', 'Personal spending', 'Other expenses', 'Other bills'];

function categoryFor(type: ItemType) {
  if (['personal_loan', 'auto_loan', 'home_loan', 'credit_card'].includes(type)) return 'Loans & cards';
  if (type === 'subscription') return 'Subscriptions';
  if (type === 'utility') return 'Utilities';
  if (type === 'insurance') return 'Insurance';
  if (type === 'groceries') return 'Food';
  if (type === 'fuel') return 'Transport';
  if (type === 'discretionary') return 'Personal spending';
  return ITEM_GROUPS[type] === 'expense' ? 'Other expenses' : 'Other bills';
}

function matchesFilter(type: ItemType, filter: Filter) {
  if (filter === 'All') return true;
  if (filter === 'Loans') return ['personal_loan', 'auto_loan', 'home_loan', 'credit_card'].includes(type);
  if (filter === 'Subscriptions') return type === 'subscription';
  if (filter === 'Utilities') return type === 'utility';
  return ITEM_GROUPS[type] === 'expense';
}

function recurrenceLabel(item: FinancialItem) {
  const rule = item.recurrence;
  if (!rule) return 'One time';
  if (rule.frequency === 'monthly') return `Monthly · ${rule.dayOfMonth}${ordinal(rule.dayOfMonth ?? 1)}`;
  if (rule.frequency === 'twice_monthly') return `Twice monthly · ${ordinal(rule.firstDay)} & ${ordinal(rule.secondDay)}`;
  const weekday = rule.dayOfWeek == null ? 5 : rule.dayOfWeek;
  return `Weekly · ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday]}`;
}

function ordinal(day: number) {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) return 'th';
  return day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th';
}

export default function BillsScreen() {
  const { state } = useBudget();
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');

  const bills = useMemo(() => {
    if (!state) return [];
    const search = query.trim().toLowerCase();
    return state.items
      .filter((item) => item.isActive && ITEM_GROUPS[item.type] !== 'income')
      .filter((item) => matchesFilter(item.type, filter))
      .filter((item) => !search || `${item.name} ${ITEM_LABELS[item.type]}`.toLowerCase().includes(search))
      .sort((left, right) => categoryOrder.indexOf(categoryFor(left.type)) - categoryOrder.indexOf(categoryFor(right.type)) || left.name.localeCompare(right.name));
  }, [filter, query, state]);

  const sections = useMemo(() => {
    if (filter !== 'All') return [{ title: null, items: bills }];
    return categoryOrder
      .map((title) => ({ title, items: bills.filter((item) => categoryFor(item.type) === title) }))
      .filter((section) => section.items.length > 0);
  }, [bills, filter]);

  if (!state) return <AppScreen><Text style={styles.loading}>Loading bills...</Text></AppScreen>;

  return (
    <AppScreen>
      <PageHeading
        eyebrow="Pace · Money plan"
        title="Bills & plans"
        backToHome
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add planned item"
            onPress={() => router.push({ pathname: '/item/[id]', params: { id: 'new' } })}
            style={styles.addButton}
          >
            <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor="#FFFFFF" size={21} />
          </Pressable>
        }
      />

      <View style={styles.summaryRow}>
        <Text style={styles.summaryCount}>{bills.length} active plans</Text>
        <Text style={styles.summaryHint}>Bills and recurring expenses</Text>
      </View>

      <View style={styles.searchBox}>
        <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} tintColor={palette.muted} size={18} />
        <TextInput
          accessibilityLabel="Search bills"
          value={query}
          onChangeText={setQuery}
          placeholder="Search bills"
          placeholderTextColor={palette.muted}
          style={styles.searchInput}
        />
      </View>

      <View style={styles.filters}>
        {filters.map((value) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: filter === value }}
            onPress={() => setFilter(value)}
            style={[styles.filter, filter === value && styles.filterSelected]}
          >
            <Text style={[styles.filterText, filter === value && styles.filterTextSelected]}>{value}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sections}>
        {sections.map((section) => (
          <View key={section.title ?? filter} style={styles.categorySection}>
            {section.title ? (
              <View style={styles.categoryHeading}>
                <Text style={styles.categoryTitle}>{section.title}</Text>
                <Text style={styles.categoryCount}>{section.items.length}</Text>
              </View>
            ) : null}
            <View style={styles.list}>
              {section.items.map((item) => {
                const tone = item.type === 'utility' || item.type === 'fuel' ? 'coral' : ['auto_loan', 'home_loan', 'personal_loan', 'credit_card'].includes(item.type) ? 'gold' : 'green';
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
                    style={({ pressed }) => [styles.billPressable, pressed && styles.pressed]}
                  >
                    <Surface style={styles.billRow}>
                      <View style={styles.billMain}>
                        <View style={styles.billTitleLine}>
                          <Text numberOfLines={1} style={styles.billName}>{item.name}</Text>
                          <Money amount={item.amount} currency={item.currency} style={styles.amount} />
                        </View>
                        <View style={styles.billMeta}>
                          <TypeTag label={ITEM_LABELS[item.type]} tone={tone} />
                          <Text numberOfLines={1} style={styles.metaText}>{recurrenceLabel(item)}</Text>
                        </View>
                      </View>
                      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.muted} size={14} />
                    </Surface>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {bills.length === 0 ? (
          <Surface style={styles.empty}>
            <Text style={styles.emptyTitle}>No matches</Text>
            <Text style={styles.metaText}>Try another search or category.</Text>
          </Surface>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  loading: { color: palette.muted, paddingTop: 30 },
  addButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.green, borderRadius: radii.small },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryCount: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  summaryHint: { color: palette.muted, fontSize: 11 },
  searchBox: { height: 47, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.small, backgroundColor: '#FFFFFF', paddingHorizontal: 13, borderWidth: 1, borderColor: palette.line },
  searchInput: { flex: 1, color: palette.ink, fontSize: 14, height: '100%' },
  filters: { flexDirection: 'row', gap: 7 },
  filter: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.small, borderWidth: 1, borderColor: palette.line, backgroundColor: '#FFFFFF' },
  filterSelected: { backgroundColor: palette.dark, borderColor: palette.dark },
  filterText: { color: palette.muted, fontSize: 11, fontWeight: '600' },
  filterTextSelected: { color: '#FFFFFF' },
  sections: { gap: 15 },
  categorySection: { gap: 7 },
  categoryHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  categoryTitle: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  categoryCount: { color: palette.muted, fontSize: 10, fontWeight: '600' },
  list: { gap: 6 },
  billPressable: { borderRadius: radii.medium },
  pressed: { opacity: 0.78 },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 9 },
  billMain: { flex: 1, gap: 5 },
  billTitleLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  billName: { flex: 1, color: palette.ink, fontSize: 15, fontWeight: '700' },
  amount: { fontSize: 13 },
  billMeta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metaText: { color: palette.muted, fontSize: 10 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 28 },
  emptyTitle: { color: palette.ink, fontSize: 16, fontWeight: '700' },
});