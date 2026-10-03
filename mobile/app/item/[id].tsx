import { SymbolView } from 'expo-symbols';
import regularSymbolWeight from 'expo-symbols/androidWeights/regular';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, Field, Surface, TypeTag } from '@/components/budget/ui';
import { palette, radii } from '@/components/budget/theme';
import { FinancialItem, formatMoney, formatShortDate, ITEM_GROUPS, ITEM_LABELS, ItemType, RecurrenceRule } from '@/domain/budget';
import { useBudget } from '@/providers/BudgetProvider';

const itemTypes: ItemType[] = [
  'subscription', 'utility', 'credit_card', 'personal_loan', 'auto_loan', 'home_loan', 'insurance', 'other_bill',
  'groceries', 'fuel', 'discretionary', 'other_expense', 'paycheck', 'other_income',
];
const frequencies = ['monthly', 'weekly', 'twice_monthly', 'once'] as const;
type Frequency = (typeof frequencies)[number];
type PlanFamily = 'loanCredit' | 'subscription' | 'utility' | 'expense' | 'income';
type SymbolName = import('react').ComponentProps<typeof SymbolView>['name'];

const familyTypes: Record<PlanFamily, ItemType[]> = {
  loanCredit: ['credit_card', 'personal_loan', 'auto_loan', 'home_loan'],
  subscription: ['subscription'],
  utility: ['utility'],
  expense: ['groceries', 'fuel', 'discretionary', 'other_expense', 'insurance', 'other_bill'],
  income: ['paycheck', 'other_income'],
};

const planFamilies: { key: PlanFamily; label: string; icon: SymbolName }[] = [
  { key: 'loanCredit', label: 'Loan / Credit', icon: { ios: 'creditcard', android: 'credit_card', web: 'credit_card' } },
  { key: 'subscription', label: 'Subscription', icon: { ios: 'tv', android: 'live_tv', web: 'live_tv' } },
  { key: 'utility', label: 'Utility', icon: { ios: 'house', android: 'home', web: 'home' } },
  { key: 'expense', label: 'Expense', icon: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' } },
  { key: 'income', label: 'Income', icon: { ios: 'arrow.down.left', android: 'south_west', web: 'south_west' } },
];

function familyForType(type: ItemType): PlanFamily {
  if (ITEM_GROUPS[type] === 'income') return 'income';
  if (['credit_card', 'personal_loan', 'auto_loan', 'home_loan'].includes(type)) return 'loanCredit';
  if (type === 'subscription') return 'subscription';
  if (type === 'utility') return 'utility';
  return 'expense';
}

function todayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function dateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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
  const initialType = requestedType && itemTypes.includes(requestedType) ? requestedType : 'credit_card';
  const { state, saveItem, updateOccurrence, cancelOccurrence } = useBudget();
  const item = state?.items.find((entry) => entry.id === id);
  const occurrence = state?.occurrences.find((entry) => entry.id === occurrenceId);
  const isOccurrenceEdit = Boolean(occurrenceId && occurrence);
  const [isEditing, setIsEditing] = useState(isNew);
  const [name, setName] = useState('');
  const [type, setType] = useState<ItemType>(isNew ? initialType : 'other_bill');
  const [hasSelectedCategory, setHasSelectedCategory] = useState(Boolean(requestedType && itemTypes.includes(requestedType)));
  const [amount, setAmount] = useState('');
  const [startDate, setStartDate] = useState(isNew ? '' : todayString());
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [notes, setNotes] = useState('');
  const [reminderDaysBefore, setReminderDaysBefore] = useState<number | undefined>(3);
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
      setNotes(item.notes ?? '');
      setReminderDaysBefore(item.reminderDaysBefore);
      setHasSelectedCategory(true);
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
    if (!name.trim() || parsedAmount == null || parsedAmount < 0 || !isValidDate(startDate) || (isNew && !hasSelectedCategory)) {
      setFormError(isNew && !hasSelectedCategory
        ? 'Choose a category, enter a name and amount, and select a valid due date.'
        : 'Enter a name, a non-negative amount, and a valid date.');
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
      notes: notes.trim() || undefined,
      reminderDaysBefore,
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
      <View style={[styles.header, styles.detailPageHeader, isNew && styles.newPlanHeader]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={[styles.backButton, isNew && styles.newBackButton, styles.detailPageBackButton]}>
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={palette.ink} size={19} />
        </Pressable>
        <View style={styles.detailPageHeaderCopy}>
          <Text numberOfLines={1} style={styles.detailPageTitle}>{isNew ? 'New plan' : pageTitle}</Text>
          {isNew ? <Text style={styles.headerSubtitle}>Add a bill, subscription or recurring expense.</Text> : null}
        </View>
        {!isEditing ? (
          <Pressable accessibilityRole="button" onPress={beginEdit} style={[styles.editButton, styles.detailPageEditButton]}>
            <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor="#FFFFFF" size={16} />
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>
        ) : null}
      </View>

      {isEditing && isNew ? (
        <NewPlanForm
          initialType={initialType}
          type={type}
          onTypeChange={setType}
          hasSelectedCategory={hasSelectedCategory}
          onCategorySelected={setHasSelectedCategory}
          name={name}
          onNameChange={setName}
          amount={amount}
          onAmountChange={setAmount}
          startDate={startDate}
          onStartDateChange={setStartDate}
          frequency={frequency}
          onFrequencyChange={setFrequency}
          notes={notes}
          onNotesChange={setNotes}
          reminderDaysBefore={reminderDaysBefore}
          onReminderChange={setReminderDaysBefore}
          debtType={debtType}
          balance={balance}
          onBalanceChange={setBalance}
          apr={apr}
          onAprChange={setApr}
          creditLimit={creditLimit}
          onCreditLimitChange={setCreditLimit}
          formError={formError}
          onSave={() => { void save(); }}
        />
      ) : isEditing ? (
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
          <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={200} inputStyle={styles.notesEditInput} />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <Pressable accessibilityRole="button" onPress={save} style={styles.saveButton}>
            <Text style={styles.saveText}>Save changes</Text>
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
            {item!.reminderDaysBefore != null ? <><DetailLine label="Reminder" value={`${item!.reminderDaysBefore} days before`} /><View style={styles.rule} /></> : null}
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

type NewPlanFormProps = {
  initialType: ItemType;
  type: ItemType;
  onTypeChange: (type: ItemType) => void;
  hasSelectedCategory: boolean;
  onCategorySelected: (selected: boolean) => void;
  name: string;
  onNameChange: (value: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  startDate: string;
  onStartDateChange: (value: string) => void;
  frequency: Frequency;
  onFrequencyChange: (value: Frequency) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  reminderDaysBefore: number | undefined;
  onReminderChange: (value: number | undefined) => void;
  debtType: boolean;
  balance: string;
  onBalanceChange: (value: string) => void;
  apr: string;
  onAprChange: (value: string) => void;
  creditLimit: string;
  onCreditLimitChange: (value: string) => void;
  formError: string | null;
  onSave: () => void;
};

function NewPlanForm({
  initialType,
  type,
  onTypeChange,
  hasSelectedCategory,
  onCategorySelected,
  name,
  onNameChange,
  amount,
  onAmountChange,
  startDate,
  onStartDateChange,
  frequency,
  onFrequencyChange,
  notes,
  onNotesChange,
  reminderDaysBefore,
  onReminderChange,
  debtType,
  balance,
  onBalanceChange,
  apr,
  onAprChange,
  creditLimit,
  onCreditLimitChange,
  formError,
  onSave,
}: NewPlanFormProps) {
  const [expandedPicker, setExpandedPicker] = useState<'category' | 'reminder' | 'frequency' | 'date' | null>(null);
  const [showDebtDetails, setShowDebtDetails] = useState(true);
  const [calendarMonthOffset, setCalendarMonthOffset] = useState(0);
  const calendarAnchor = new Date(`${isValidDate(startDate) ? startDate : todayString()}T12:00:00`);
  const calendarMonth = new Date(calendarAnchor.getFullYear(), calendarAnchor.getMonth() + calendarMonthOffset, 1);
  const calendarDays = Array.from(
    { length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() + new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate() },
    (_, index) => index < calendarMonth.getDay() ? null : index - calendarMonth.getDay() + 1,
  );
  const calendarMonthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(calendarMonth);
  const selectedDate = isValidDate(startDate) ? new Date(`${startDate}T12:00:00`) : null;
  const family = familyForType(type);
  const families = familyForType(initialType) === 'income' ? planFamilies : planFamilies.filter((option) => option.key !== 'income');
  const categoryOptions = familyTypes[family];
  const reminderOptions: { label: string; days: number | undefined }[] = [
    { label: 'None', days: undefined },
    { label: 'On due date', days: 0 },
    { label: '1 day before', days: 1 },
    { label: '3 days before', days: 3 },
    { label: '1 week before', days: 7 },
    { label: '2 weeks before', days: 14 },
  ];
  const reminderLabel = reminderOptions.find((option) => option.days === reminderDaysBefore)?.label ?? '3 days before';
  const frequencyLabel = frequency === 'once' ? 'One time' : frequency === 'twice_monthly' ? 'Twice monthly' : frequency[0].toUpperCase() + frequency.slice(1);

  const chooseFamily = (selectedFamily: PlanFamily) => {
    const options = familyTypes[selectedFamily];
    if (!options.includes(type)) {
      onTypeChange(options[0]);
      onCategorySelected(false);
    }
  };

  return (
    <View style={styles.newPlanForm}>
      <Surface style={styles.formPanel}>
        <Text style={styles.formSectionTitle}>Plan type</Text>
        <View style={styles.planFamilyGrid}>
          {families.map((option) => {
            const selected = family === option.key;
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => chooseFamily(option.key)}
                style={[styles.planFamilyTile, selected && styles.planFamilyTileSelected]}
              >
                <SymbolView name={option.icon} tintColor={selected ? '#FFFFFF' : '#000000'} size={25} weight={{ ios: 'regular', android: regularSymbolWeight }} />
                <Text numberOfLines={1} style={[styles.planFamilyLabel, selected && styles.planFamilyLabelSelected]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Surface>

      <Surface style={styles.formPanel}>
        <Text style={styles.formSectionTitle}>Plan name</Text>
        <PlanInput
          accessibilityLabel="Plan name"
          icon={{ ios: 'list.bullet', android: 'list', web: 'list' }}
          value={name}
          onChangeText={onNameChange}
          placeholder="e.g. Auto loan, Netflix, Electric utility"
          autoCapitalize="sentences"
        />
      </Surface>

      <Surface style={[styles.formPanel, styles.detailsPanel]}>
        <View style={styles.field}>
          <Text style={styles.formSectionTitle}>Amount</Text>
          <PlanInput
            accessibilityLabel="Amount"
            icon={{ ios: 'dollarsign', android: 'attach_money', web: 'attach_money' }}
            value={amount}
            onChangeText={onAmountChange}
            placeholder="0.00"
            keyboardType="decimal-pad"
          />
        </View>

        <View style={styles.pairedFields}>
          <View style={[styles.field, styles.halfField]}>
            <Text style={styles.formSectionTitle}>Due date</Text>
            <PickerButton
              icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
              label={selectedDate ? formatShortDate(startDate) : 'Select date'}
              expanded={expandedPicker === 'date'}
              onPress={() => { setCalendarMonthOffset(0); setExpandedPicker(expandedPicker === 'date' ? null : 'date'); }}
            />
          </View>
          <View style={[styles.field, styles.halfField]}>
            <Text style={styles.formSectionTitle}>Recurrence</Text>
            <PickerButton
              label={frequencyLabel}
              icon={{ ios: 'arrow.triangle.2.circlepath', android: 'autorenew', web: 'autorenew' }}
              expanded={expandedPicker === 'frequency'}
              onPress={() => setExpandedPicker(expandedPicker === 'frequency' ? null : 'frequency')}
            />
          </View>
        </View>
        {expandedPicker === 'date' ? (
          <View style={styles.calendar}>
            <View style={styles.calendarHeader}>
              <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setCalendarMonthOffset(calendarMonthOffset - 1)} style={styles.calendarArrow}>
                <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.ink} size={16} />
              </Pressable>
              <Text style={styles.calendarMonth}>{calendarMonthLabel}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setCalendarMonthOffset(calendarMonthOffset + 1)} style={styles.calendarArrow}>
                <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.ink} size={16} />
              </Pressable>
            </View>
            <View style={styles.calendarGrid}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <Text key={`${day}-${index}`} style={styles.calendarWeekday}>{day}</Text>)}
              {calendarDays.map((day, index) => {
                if (day == null) return <View key={`blank-${index}`} style={styles.calendarDay} />;
                const date = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
                const isSelected = Boolean(selectedDate && dateString(selectedDate) === dateString(date));
                return (
                  <Pressable
                    key={dateString(date)}
                    accessibilityRole="button"
                    accessibilityLabel={new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(date)}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => { onStartDateChange(dateString(date)); setExpandedPicker(null); }}
                    style={[styles.calendarDay, isSelected && styles.calendarDaySelected]}
                  >
                    <Text style={[styles.calendarDayText, isSelected && styles.calendarDayTextSelected]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        {expandedPicker === 'frequency' ? (
          <View style={styles.choiceList}>
            {frequencies.map((option) => (
              <ChoiceButton
                key={option}
                label={option === 'once' ? 'One time' : option === 'twice_monthly' ? 'Twice monthly' : option[0].toUpperCase() + option.slice(1)}
                selected={frequency === option}
                onPress={() => { onFrequencyChange(option); setExpandedPicker(null); }}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={styles.formSectionTitle}>Category</Text>
          <PickerButton
            label={hasSelectedCategory ? ITEM_LABELS[type] : 'Select category'}
            icon={{ ios: 'tag', android: 'sell', web: 'sell' }}
            expanded={expandedPicker === 'category'}
            onPress={() => setExpandedPicker(expandedPicker === 'category' ? null : 'category')}
          />
          {expandedPicker === 'category' ? (
            <View style={styles.choiceList}>
              {categoryOptions.map((option) => (
                <ChoiceButton key={option} label={ITEM_LABELS[option]} selected={hasSelectedCategory && type === option} onPress={() => { onTypeChange(option); onCategorySelected(true); setExpandedPicker(null); }} />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.field}>
          <Text style={styles.formSectionTitle}>Reminder <Text style={styles.optionalLabel}>(optional)</Text></Text>
          <PickerButton
            label={reminderLabel}
            icon={{ ios: 'bell', android: 'notifications_none', web: 'notifications_none' }}
            expanded={expandedPicker === 'reminder'}
            onPress={() => setExpandedPicker(expandedPicker === 'reminder' ? null : 'reminder')}
          />
          {expandedPicker === 'reminder' ? (
            <View style={styles.choiceList}>
              {reminderOptions.map((option) => (
                <ChoiceButton key={option.label} label={option.label} selected={reminderDaysBefore === option.days} onPress={() => { onReminderChange(option.days); setExpandedPicker(null); }} />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.field}>
          <Text style={styles.formSectionTitle}>Notes <Text style={styles.optionalLabel}>(optional)</Text></Text>
          <PlanInput
            accessibilityLabel="Notes"
            icon={{ ios: 'note.text', android: 'sticky_note_2', web: 'sticky_note_2' }}
            value={notes}
            onChangeText={onNotesChange}
            placeholder="Add any notes about this plan..."
            multiline
            maxLength={200}
            style={styles.notesInput}
          />
          <Text style={styles.notesCount}>{notes.length}/200</Text>
        </View>
      </Surface>

      {debtType ? (
        <Surface style={[styles.formPanel, styles.debtDetailsPanel]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showDebtDetails }} onPress={() => setShowDebtDetails(!showDebtDetails)} style={styles.debtDetailsToggle}>
            <Text style={styles.formSectionTitle}>Debt details <Text style={styles.optionalLabel}>(optional)</Text></Text>
            <SymbolView name={{ ios: showDebtDetails ? 'chevron.up' : 'chevron.down', android: showDebtDetails ? 'keyboard_arrow_up' : 'keyboard_arrow_down', web: showDebtDetails ? 'keyboard_arrow_up' : 'keyboard_arrow_down' }} tintColor={palette.muted} size={18} />
          </Pressable>
          {showDebtDetails ? <>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Current balance</Text>
            <PlanInput accessibilityLabel="Current balance" icon={{ ios: 'dollarsign', android: 'attach_money', web: 'attach_money' }} value={balance} onChangeText={onBalanceChange} placeholder="0.00" keyboardType="decimal-pad" />
          </View>
          <View style={styles.pairedFields}>
            <View style={[styles.field, styles.halfField]}>
              <Text style={styles.fieldLabel}>APR %</Text>
              <PlanInput accessibilityLabel="APR" icon={{ ios: 'percent', android: 'percent', web: 'percent' }} value={apr} onChangeText={onAprChange} placeholder="0.00" keyboardType="decimal-pad" />
            </View>
            {type === 'credit_card' ? (
              <View style={[styles.field, styles.halfField]}>
                <Text style={styles.fieldLabel}>Credit limit</Text>
                <PlanInput accessibilityLabel="Credit limit" icon={{ ios: 'creditcard', android: 'credit_card', web: 'credit_card' }} value={creditLimit} onChangeText={onCreditLimitChange} placeholder="0.00" keyboardType="decimal-pad" />
              </View>
            ) : null}
          </View>
          </> : null}
        </Surface>
      ) : null}

      {formError ? <Text style={styles.formError}>{formError}</Text> : null}
      <Pressable accessibilityRole="button" onPress={onSave} style={styles.newSaveButton}>
        <Text style={styles.newSaveText}>Save plan</Text>
      </Pressable>
    </View>
  );
}

function PlanInput({ icon, trailingIcon, style, ...props }: React.ComponentProps<typeof TextInput> & { icon: SymbolName; trailingIcon?: SymbolName }) {
  return (
    <View style={[styles.planInput, props.multiline && styles.planInputMultiline]}>
      <View style={[styles.planInputIcon, props.multiline && styles.planInputIconMultiline]}>
        <SymbolView name={icon} tintColor="#000000" size={19} />
      </View>
      <TextInput
        {...props}
        accessibilityLabel={props.accessibilityLabel}
        placeholderTextColor="#768980"
        style={[styles.planInputText, props.multiline && styles.planNotesText, style]}
      />
      {trailingIcon ? (
        <View style={styles.planInputTrailing}>
          <SymbolView name={trailingIcon} tintColor={palette.muted} size={18} />
        </View>
      ) : null}
    </View>
  );
}

function PickerButton({ label, icon, expanded, onPress }: { label: string; icon: SymbolName; expanded: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress} style={styles.pickerButton}>
      <View style={styles.planInputIcon}>
        <SymbolView name={icon} tintColor="#000000" size={19} />
      </View>
      <Text numberOfLines={1} style={styles.pickerLabel}>{label}</Text>
      <SymbolView name={{ ios: expanded ? 'chevron.up' : 'chevron.down', android: expanded ? 'keyboard_arrow_up' : 'keyboard_arrow_down', web: expanded ? 'keyboard_arrow_up' : 'keyboard_arrow_down' }} tintColor={palette.muted} size={18} />
    </Pressable>
  );
}

function ChoiceButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.choiceButton, selected && styles.choiceButtonSelected]}>
      <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  muted: { color: palette.muted, paddingTop: 30 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 54 },
  detailPageHeader: { minHeight: 62, justifyContent: 'center', position: 'relative' },
  detailPageBackButton: { position: 'absolute', left: 0, zIndex: 1 },
  detailPageHeaderCopy: { position: 'absolute', left: 44, right: 44, alignItems: 'center', gap: 3 },
  detailPageTitle: { color: '#000000', fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  detailPageEditButton: { position: 'absolute', right: 0 },
  backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: palette.line },
  newBackButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.greenWash, borderWidth: 0 },
  newPlanHeader: { minHeight: 68 },
  headerSubtitle: { color: palette.muted, fontSize: 14, textAlign: 'center' },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: palette.green, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 7 },
  editButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  form: { gap: 16 },
  newPlanForm: { gap: 10, paddingBottom: 2 },
  formPanel: { padding: 12, borderRadius: 10, gap: 10 },
  detailsPanel: { gap: 13 },
  debtDetailsPanel: { gap: 12 },
  debtDetailsToggle: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  formSectionTitle: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  optionalLabel: { color: palette.muted, fontSize: 13, fontWeight: '400' },
  planFamilyGrid: { flexDirection: 'row', gap: 6 },
  planFamilyTile: { flex: 1, minWidth: 0, height: 64, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 3, borderWidth: 1, borderColor: palette.line, borderRadius: 8, backgroundColor: '#FAFCFA' },
  planFamilyTileSelected: { backgroundColor: palette.green, borderColor: palette.green },
  planFamilyLabel: { color: palette.muted, fontSize: 11, textAlign: 'center' },
  planFamilyLabelSelected: { color: '#FFFFFF' },
  planInput: { minHeight: 43, flexDirection: 'row', alignItems: 'stretch', overflow: 'hidden', borderWidth: 1, borderColor: palette.line, borderRadius: 8, backgroundColor: '#FFFFFF' },
  planInputMultiline: { minHeight: 66, alignItems: 'stretch' },
  planInputIcon: { width: 40, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F7F1' },
  planInputIconMultiline: { justifyContent: 'flex-start', paddingTop: 12 },
  planInputText: { flex: 1, minWidth: 0, minHeight: 41, paddingHorizontal: 10, paddingVertical: 9, color: palette.ink, fontSize: 14 },
  planInputTrailing: { width: 34, alignItems: 'center', justifyContent: 'center' },
  planNotesText: { minHeight: 64, textAlignVertical: 'top' },
  notesInput: { paddingTop: 10 },
  pairedFields: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1, minWidth: 0 },
  pickerButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: palette.line, borderRadius: 8, backgroundColor: '#FFFFFF' },
  pickerLabel: { flex: 1, minWidth: 0, color: palette.muted, fontSize: 14, paddingHorizontal: 9 },
  calendar: { padding: 10, gap: 8, borderWidth: 1, borderColor: palette.line, borderRadius: 8, backgroundColor: '#FFFFFF' },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calendarArrow: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: '#F1F7F1' },
  calendarMonth: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarWeekday: { width: '14.2857%', paddingVertical: 5, color: palette.muted, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  calendarDay: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  calendarDaySelected: { backgroundColor: palette.dark },
  calendarDayText: { color: palette.ink, fontSize: 12 },
  calendarDayTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  choiceList: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choiceButton: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: palette.line, borderRadius: 7, backgroundColor: '#FFFFFF' },
  choiceButtonSelected: { backgroundColor: palette.greenWash, borderColor: palette.green },
  choiceLabel: { color: palette.muted, fontSize: 12 },
  choiceLabelSelected: { color: palette.ink, fontWeight: '700' },
  notesCount: { alignSelf: 'flex-end', marginTop: -7, color: palette.muted, fontSize: 10 },
  notesEditInput: { minHeight: 72, textAlignVertical: 'top', paddingTop: 10 },
  newSaveButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: 1, backgroundColor: palette.green, borderRadius: 25 },
  newSaveText: { color: '#FFFFFF', fontSize: 18, fontWeight: '500' },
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