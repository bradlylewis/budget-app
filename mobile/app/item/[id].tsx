import { SymbolView } from 'expo-symbols';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen, Field, Surface, TypeTag } from '@/components/budget/ui';
import { palette, radii } from '@/components/budget/theme';
import { FinancialItem, formatMoney, formatShortDate, ITEM_LABELS, ItemType, RecurrenceRule } from '@/domain/budget';
import { useBudget } from '@/providers/BudgetProvider';

const itemTypes: ItemType[] = [
  'subscription', 'utility', 'credit_card', 'personal_loan', 'auto_loan', 'home_loan', 'insurance', 'other_bill',
  'groceries', 'fuel', 'discretionary', 'other_expense', 'paycheck', 'other_income',
];
const frequencies = ['monthly', 'weekly', 'twice_monthly', 'once'] as const;
type Frequency = (typeof frequencies)[number];

function todayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function getFrequency(rule: RecurrenceRule): Frequency {
  if (!rule) return 'once';
  return rule.frequency;
}

function recurrenceSummary(rule: RecurrenceRule) {
  if (!rule) return 'One time';
  if (rule.frequency === 'monthly') return `Every month · day ${rule.dayOfMonth}`;
  if (rule.frequency === 'twice_monthly') return `Twice monthly · ${rule.firstDay} & ${rule.secondDay}`;
  const weekday = rule.dayOfWeek == null ? 5 : rule.dayOfWeek;
  return `Every ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday]}`;
}

function parseOptional(value: string) {
  if (!value.trim()) return undefined;
  const number = Number(value.replace(/,/g, ''));
  return Number.isFinite(number) ? number : undefined;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function recurrenceFor(frequency: Frequency, date: string): RecurrenceRule {
  const day = Number(date.slice(-2)) || 1;
  if (frequency === 'once') return null;
  if (frequency === 'weekly') return { frequency, dayOfWeek: 5 };
  if (frequency === 'twice_monthly') return { frequency, firstDay: 1, secondDay: 15 };
  return { frequency, dayOfMonth: day };
}

export default function ItemDetailScreen() {
  const params = useLocalSearchParams<{ id?: string; occurrence?: string; type?: ItemType }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id ?? 'new';
  const occurrenceId = Array.isArray(params.occurrence) ? params.occurrence[0] : params.occurrence;
  const requestedType = Array.isArray(params.type) ? params.type[0] : params.type;
  const isNew = id === 'new';
  const initialType = requestedType && itemTypes.includes(requestedType) ? requestedType : 'other_bill';
  const { state, saveItem, updateOccurrence, cancelOccurrence } = useBudget();
  const item = state?.items.find((entry) => entry.id === id);
  const occurrence = state?.occurrences.find((entry) => entry.id === occurrenceId);
  const isOccurrenceEdit = Boolean(occurrenceId && occurrence);
  const [isEditing, setIsEditing] = useState(isNew);
  const [name, setName] = useState('');
  const [type, setType] = useState<ItemType>(isNew ? initialType : 'other_bill');
  const [amount, setAmount] = useState('');
  const [startDate, setStartDate] = useState(todayString());
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [balance, setBalance] = useState('');
  const [apr, setApr] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!state) return <AppScreen><Text style={styles.muted}>Loading item...</Text></AppScreen>;
  if (!isNew && !item) return <AppScreen><Text style={styles.muted}>This item is no longer available.</Text></AppScreen>;

  const debtType = ['credit_card', 'personal_loan', 'auto_loan', 'home_loan'].includes(type);
  const pageTitle = isNew ? 'Add a planned item' : item!.name;

  const beginEdit = () => {
    if (item) {
      setName(item.name);
      setType(item.type);
      setAmount(String(item.amount));
      setStartDate(item.startDate);
      setFrequency(getFrequency(item.recurrence));
      setBalance(item.debt?.currentBalance == null ? '' : String(item.debt.currentBalance));
      setApr(item.debt?.aprPercent == null ? '' : String(item.debt.aprPercent));
      setCreditLimit(item.debt?.creditLimit == null ? '' : String(item.debt.creditLimit));
    }
    if (occurrence) {
      setStartDate(occurrence.effectiveDate ?? occurrence.scheduledDate);
      setAmount(String(occurrence.amountOverride ?? item?.amount ?? ''));
    }
    setIsConfirmingDelete(false);
    setIsEditing(true);
  };

  const save = async () => {
    const parsedAmount = parseOptional(amount);
    if (!name.trim() || parsedAmount == null || parsedAmount < 0 || !isValidDate(startDate)) {
      setFormError('Enter a name, a non-negative amount, and a valid date.');
      return;
    }
    setFormError(null);
    if (isOccurrenceEdit && occurrence) {
      await updateOccurrence(occurrence.id, startDate, parsedAmount);
      router.back();
      return;
    }
    const nextItem: FinancialItem = {
      id: isNew ? `mock-${Date.now()}` : item!.id,
      name: name.trim(),
      type,
      amount: parsedAmount,
      currency: state.currency,
      startDate,
      recurrence: recurrenceFor(frequency, startDate),
      isActive: true,
      debt: debtType ? {
        currentBalance: parseOptional(balance),
        aprPercent: parseOptional(apr),
        creditLimit: parseOptional(creditLimit),
      } : undefined,
    };
    await saveItem(nextItem);
    router.back();
  };

  const deleteOccurrence = async () => {
    if (!occurrence) return;
    await cancelOccurrence(occurrence.id);
    router.back();
  };

  return (
    <AppScreen>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={palette.ink} size={19} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>{isOccurrenceEdit ? 'THIS MONTH ONLY' : isNew ? 'NEW PLAN' : 'ITEM DETAILS'}</Text>
          <Text numberOfLines={1} style={styles.title}>{pageTitle}</Text>
        </View>
        {!isEditing ? (
          <Pressable accessibilityRole="button" onPress={beginEdit} style={styles.editButton}>
            <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor="#FFFFFF" size={16} />
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>
        ) : null}
      </View>

      {isEditing ? (
        <View style={styles.form}>
          {isOccurrenceEdit ? (
            <Surface style={styles.scopeBanner}>
              <SymbolView name={{ ios: 'arrow.trianglehead.2.clockwise.rotate.90', android: 'event_repeat', web: 'event_repeat' }} tintColor={palette.green} size={18} />
              <View style={styles.scopeCopy}>
                <Text style={styles.scopeTitle}>This occurrence only</Text>
                <Text style={styles.scopeDetail}>The recurring plan stays unchanged.</Text>
              </View>
            </Surface>
          ) : null}
          {!isOccurrenceEdit ? <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Electricity" /> : null}
          {!isOccurrenceEdit ? (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Type</Text>
              <View style={styles.typeGrid}>
                {itemTypes.map((itemType) => (
                  <Pressable key={itemType} onPress={() => setType(itemType)} style={[styles.typeOption, type === itemType && styles.typeOptionSelected]}>
                    <Text style={[styles.typeOptionText, type === itemType && styles.typeOptionTextSelected]}>{ITEM_LABELS[itemType]}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
          <Field label={isOccurrenceEdit ? 'Occurrence date' : 'Start date'} value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
          {!isOccurrenceEdit ? (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Schedule</Text>
              <View style={styles.frequencyRow}>
                {frequencies.map((value) => (
                  <Pressable key={value} onPress={() => setFrequency(value)} style={[styles.frequencyOption, frequency === value && styles.frequencyOptionSelected]}>
                    <Text style={[styles.frequencyText, frequency === value && styles.frequencyTextSelected]}>
                      {value === 'twice_monthly' ? '2× month' : value === 'once' ? 'One time' : value[0].toUpperCase() + value.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {frequency === 'monthly' ? <Text style={styles.helper}>Monthly dates beyond the end of a month use month-end.</Text> : null}
            </View>
          ) : null}
          {!isOccurrenceEdit && debtType ? (
            <Surface style={styles.debtFields}>
              <Text style={styles.debtFieldsTitle}>Debt details · optional</Text>
              <Field label="Current balance" value={balance} onChangeText={setBalance} keyboardType="decimal-pad" placeholder="0.00" />
              <View style={styles.twoFields}>
                <Field label="APR %" value={apr} onChangeText={setApr} keyboardType="decimal-pad" placeholder="0.00" />
                {type === 'credit_card' ? <Field label="Credit limit" value={creditLimit} onChangeText={setCreditLimit} keyboardType="decimal-pad" placeholder="0.00" /> : null}
              </View>
            </Surface>
          ) : null}
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <Pressable accessibilityRole="button" onPress={save} style={styles.saveButton}>
            <Text style={styles.saveText}>{isNew ? 'Create item' : 'Save changes'}</Text>
          </Pressable>
          {isOccurrenceEdit ? (
            isConfirmingDelete ? (
              <Surface style={styles.confirmBox}>
                <Text style={styles.confirmTitle}>Remove only this date?</Text>
                <View style={styles.confirmActions}>
                  <Pressable accessibilityRole="button" onPress={() => setIsConfirmingDelete(false)} style={styles.keepButton}>
                    <Text style={styles.keepText}>Keep occurrence</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => { void deleteOccurrence(); }} style={styles.confirmDeleteButton}>
                    <Text style={styles.confirmDeleteText}>Delete date</Text>
                  </Pressable>
                </View>
              </Surface>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setIsConfirmingDelete(true)} style={styles.deleteButton}>
                <Text style={styles.deleteText}>Delete this occurrence</Text>
              </Pressable>
            )
          ) : null}
        </View>
      ) : (
        <View style={styles.details}>
          <Surface style={styles.amountCard}>
            <TypeTag label={ITEM_LABELS[item!.type]} tone={['personal_loan', 'auto_loan', 'home_loan', 'credit_card'].includes(item!.type) ? 'gold' : item!.type === 'utility' ? 'coral' : 'green'} />
            <Text style={styles.amountLabel}>{isOccurrenceEdit ? 'Occurrence amount' : 'Planned amount'}</Text>
            <Text style={styles.amountValue}>{formatMoney(isOccurrenceEdit ? occurrence?.amountOverride ?? item!.amount : item!.amount, item!.currency, state.locale)}</Text>
            {isOccurrenceEdit ? <Text style={styles.dateDetail}>{formatShortDate(occurrence?.effectiveDate ?? occurrence?.scheduledDate ?? item!.startDate, state.locale)}</Text> : null}
          </Surface>
          <Surface style={styles.detailCard}>
            <DetailLine label="Schedule" value={recurrenceSummary(item!.recurrence)} />
            <View style={styles.rule} />
            <DetailLine label="Starts" value={formatShortDate(item!.startDate, state.locale)} />
            {item!.debt?.currentBalance != null ? <><View style={styles.rule} /><DetailLine label="Current balance" value={formatMoney(item!.debt.currentBalance, item!.currency, state.locale)} /></> : null}
            {item!.debt?.aprPercent != null ? <><View style={styles.rule} /><DetailLine label="APR" value={`${item!.debt.aprPercent}%`} /></> : null}
            {item!.debt?.creditLimit != null ? <><View style={styles.rule} /><DetailLine label="Credit limit" value={formatMoney(item!.debt.creditLimit, item!.currency, state.locale)} /></> : null}
          </Surface>
          {item!.notes ? <Surface><Text style={styles.notes}>{item!.notes}</Text></Surface> : null}
        </View>
      )}
    </AppScreen>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailLine}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { color: palette.muted, paddingTop: 30 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 54 },
  backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: palette.line },
  headerCopy: { flex: 1, minWidth: 0, gap: 3 },
  eyebrow: { color: palette.green, fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.ink, fontSize: 20, fontWeight: '700' },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: palette.green, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 7 },
  editButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  form: { gap: 16 },
  field: { gap: 7 },
  fieldLabel: { color: palette.muted, fontSize: 12, fontWeight: '600' },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  typeOption: { width: '48%', minHeight: 39, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7, paddingVertical: 8, borderWidth: 1, borderColor: palette.line, borderRadius: 7, backgroundColor: '#FFFFFF' },
  typeOptionSelected: { backgroundColor: palette.greenWash, borderColor: palette.green },
  typeOptionText: { color: palette.muted, textAlign: 'center', fontSize: 10, fontWeight: '600' },
  typeOptionTextSelected: { color: palette.green },
  frequencyRow: { flexDirection: 'row', gap: 6 },
  frequencyOption: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 39, paddingHorizontal: 4, borderWidth: 1, borderColor: palette.line, borderRadius: 7, backgroundColor: '#FFFFFF' },
  frequencyOptionSelected: { backgroundColor: palette.dark, borderColor: palette.dark },
  frequencyText: { color: palette.muted, fontSize: 10, fontWeight: '600' },
  frequencyTextSelected: { color: '#FFFFFF' },
  helper: { color: palette.muted, fontSize: 10 },
  formError: { color: palette.coral, fontSize: 11, fontWeight: '600' },
  debtFields: { gap: 13 },
  debtFieldsTitle: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  twoFields: { flexDirection: 'row', gap: 10 },
  scopeBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: palette.greenWash, borderColor: '#D2E5D8' },
  scopeCopy: { gap: 3 },
  scopeTitle: { color: palette.green, fontSize: 12, fontWeight: '700' },
  scopeDetail: { color: palette.muted, fontSize: 10 },
  saveButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.green, borderRadius: radii.small },
  saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  deleteButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: palette.coral, fontSize: 12, fontWeight: '700' },
  confirmBox: { gap: 12, borderColor: '#E6C4B6', backgroundColor: '#FFF9F6' },
  confirmTitle: { color: palette.ink, fontSize: 12, fontWeight: '700' },
  confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  keepButton: { minHeight: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: palette.line },
  keepText: { color: palette.ink, fontSize: 10, fontWeight: '700' },
  confirmDeleteButton: { minHeight: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 6, backgroundColor: palette.coral },
  confirmDeleteText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  details: { gap: 12 },
  amountCard: { alignItems: 'flex-start', gap: 8, paddingVertical: 20 },
  amountLabel: { color: palette.muted, fontSize: 11, fontWeight: '600', marginTop: 6 },
  amountValue: { color: palette.ink, fontSize: 32, lineHeight: 39, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dateDetail: { color: palette.muted, fontSize: 12 },
  detailCard: { gap: 14 },
  detailLine: { minHeight: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  detailLabel: { color: palette.muted, fontSize: 12 },
  detailValue: { color: palette.ink, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  notes: { color: palette.ink, fontSize: 13, lineHeight: 19 },
});