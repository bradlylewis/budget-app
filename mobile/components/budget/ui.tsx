import { PropsWithChildren, ReactNode } from 'react';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette, radii } from '@/components/budget/theme';
import { formatMoney, ItemType } from '@/domain/budget';

export const itemTypeIcons = {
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

export const itemTypeIconBackgrounds = {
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

export function AppScreen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function PageHeading({ eyebrow, title, trailing, backToHome = false, fontSizeOffset = 0, titleColor = palette.ink, centered = false }: { eyebrow?: string; title: string; trailing?: ReactNode; backToHome?: boolean; fontSizeOffset?: number; titleColor?: string; centered?: boolean }) {
  return (
    <View style={[styles.heading, centered && styles.centeredHeading]}>
      {backToHome ? centered ? <View style={styles.centeredBackButton}><HomeButton /></View> : <HomeButton /> : null}
      <View style={[styles.headingCopy, centered && styles.centeredHeadingCopy]}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
        <Text style={[styles.title, centered && styles.centeredTitle, { color: centered ? '#000000' : titleColor, fontSize: centered ? 24 : 28 + fontSizeOffset, lineHeight: centered ? 30 : 34 + fontSizeOffset }]}>{title}</Text>
      </View>
      {trailing ? centered ? <View style={styles.centeredTrailing}>{trailing}</View> : trailing : null}
    </View>
  );
}

export function HomeButton() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back to home" onPress={() => router.push('/')} style={styles.homeButton}>
      <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={palette.ink} size={17} />
    </Pressable>
  );
}

export function Surface({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

export function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{title}</Text>
      {detail ? <Text style={styles.sectionDetail}>{detail}</Text> : null}
    </View>
  );
}

export function TypeTag({ label, tone = 'green', size = 'default', backgroundColor, textColor }: { label: string; tone?: 'green' | 'coral' | 'gold'; size?: 'small' | 'default'; backgroundColor?: string; textColor?: string }) {
  const tones = {
    green: [palette.greenWash, palette.green],
    coral: [palette.coralWash, palette.coral],
    gold: [palette.goldWash, palette.gold],
  } as const;
  return <Text style={[styles.typeTag, size === 'small' && styles.smallTypeTag, { backgroundColor: backgroundColor ?? tones[tone][0], color: textColor ?? tones[tone][1] }]}>{label}</Text>;
}

export function Money({ amount, currency = 'USD', locale = 'en-US', style, signed = false }: {
  amount: number;
  currency?: string;
  locale?: string;
  style?: StyleProp<TextStyle>;
  signed?: boolean;
}) {
  const positive = amount >= 0;
  const value = formatMoney(Math.abs(amount), currency, locale);
  return <Text style={[styles.money, style]}>{signed ? `${positive ? '+' : '-'}${value}` : formatMoney(amount, currency, locale)}</Text>;
}

export function Field({ label, inputStyle, ...props }: TextInputProps & { label: string; inputStyle?: StyleProp<TextStyle> }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor={palette.muted}
        style={[styles.input, inputStyle]}
        {...props}
      />
    </View>
  );
}

export function Rule() {
  return <View style={styles.rule} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.canvas },
  content: { paddingHorizontal: 19, paddingTop: 15, paddingBottom: 30, gap: 12 },
  heading: { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, position: 'relative' },
  headingCopy: { flex: 1},
  centeredHeading: { justifyContent: 'center' },
  centeredHeadingCopy: { position: 'absolute', left: 46, right: 46, alignItems: 'center' },
  centeredBackButton: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  centeredTrailing: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
  centeredTitle: { textAlign: 'center' },
  homeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.greenWash, borderRadius: 18 },
  eyebrow: { color: palette.green, fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  title: { color: palette.ink, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  surface: { backgroundColor: palette.surface, borderRadius: radii.medium, padding: 16, borderWidth: 1, borderColor: palette.line },
  sectionTitle: { minHeight: 24, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  sectionText: { color: palette.ink, fontSize: 16, fontWeight: '700' },
  sectionDetail: { color: palette.muted, fontSize: 12 },
  typeTag: { overflow: 'hidden', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, fontSize: 10, fontWeight: '700' },
  smallTypeTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, fontSize: 9 },
  money: { color: palette.ink, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  field: { gap: 7 },
  fieldLabel: { color: palette.muted, fontSize: 12, fontWeight: '600' },
  input: { minHeight: 46, backgroundColor: '#FAFBF8', borderColor: palette.line, borderWidth: 1, borderRadius: radii.small, paddingHorizontal: 12, color: palette.ink, fontSize: 15 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
});