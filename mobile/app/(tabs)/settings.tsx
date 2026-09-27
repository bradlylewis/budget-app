import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen, PageHeading, Surface } from '@/components/budget/ui';
import { palette, radii } from '@/components/budget/theme';
import { useBudget } from '@/providers/BudgetProvider';

const currencyOptions = [
  { code: 'USD', label: 'US dollar', symbol: '$' },
  { code: 'CAD', label: 'Canadian dollar', symbol: 'CA$' },
  { code: 'GBP', label: 'Pound sterling', symbol: '£' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'AUD', label: 'Australian dollar', symbol: 'A$' },
  { code: 'JPY', label: 'Japanese yen', symbol: '¥' },
];

const signInMethods = [
  { label: 'Email & password', icon: 'envelope', android: 'mail' },
  { label: 'Google', icon: 'g.circle', android: 'account_circle' },
  { label: 'Apple', icon: 'apple.logo', android: 'phone_iphone' },
] as const;

export default function SettingsScreen() {
  const { state, savePreferences } = useBudget();
  if (!state) return <AppScreen><Text style={styles.muted}>Loading settings...</Text></AppScreen>;
  const timeZone = state.timeZone;

  return (
    <AppScreen>
      <PageHeading eyebrow="Your preferences" title="Settings" backToHome />
      <Surface style={styles.profileCard}>
        <View style={styles.avatar}><Text style={styles.avatarText}>B</Text></View>
        <View style={styles.profileCopy}>
          <Text style={styles.profileName}>Budget profile</Text>
          <Text style={styles.profileStatus}>Local prototype · not signed in</Text>
        </View>
        <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.muted} size={16} />
      </Surface>

      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>Region</Text>
        <Surface style={styles.settingsCard}>
          <View style={styles.regionRow}>
            <View style={styles.settingIcon}><SymbolView name={{ ios: 'globe.americas', android: 'language', web: 'language' }} tintColor={palette.green} size={19} /></View>
            <View style={styles.settingCopy}>
              <Text style={styles.settingTitle}>Device locale</Text>
              <Text style={styles.settingDetail}>{state.locale} · {timeZone}</Text>
            </View>
          </View>
          <View style={styles.separator} />
          <Text style={styles.currencyLabel}>Display currency</Text>
          <View style={styles.currencyGrid}>
            {currencyOptions.map((option) => {
              const selected = state.currency === option.code;
              return (
                <Pressable
                  key={option.code}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => savePreferences(state.locale, option.code)}
                  style={[styles.currencyOption, selected && styles.currencyOptionSelected]}
                >
                  <Text style={[styles.currencySymbol, selected && styles.currencyTextSelected]}>{option.symbol}</Text>
                  <View style={styles.currencyCopy}>
                    <Text style={[styles.currencyCode, selected && styles.currencyTextSelected]}>{option.code}</Text>
                    <Text numberOfLines={1} style={[styles.currencyName, selected && styles.currencyTextSelected]}>{option.label}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Surface>
      </View>

      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>Sign-in methods</Text>
        <Surface style={styles.settingsCard}>
          {signInMethods.map((method, index) => (
            <View key={method.label}>
              <View style={styles.methodRow}>
                <View style={styles.settingIcon}><SymbolView name={{ ios: method.icon, android: method.android, web: method.android }} tintColor={palette.ink} size={18} /></View>
                <Text style={styles.methodName}>{method.label}</Text>
                <Text style={styles.methodStatus}>Not connected</Text>
              </View>
              {index < signInMethods.length - 1 ? <View style={styles.separator} /> : null}
            </View>
          ))}
        </Surface>
      </View>

      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>Data & privacy</Text>
        <Surface style={styles.settingsCard}>
          <View style={styles.methodRow}>
            <View style={styles.settingIcon}><SymbolView name={{ ios: 'hand.raised', android: 'privacy_tip', web: 'privacy_tip' }} tintColor={palette.ink} size={18} /></View>
            <Text style={styles.methodName}>Privacy & account controls</Text>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.muted} size={16} />
          </View>
        </Surface>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  muted: { color: palette.muted, paddingTop: 30 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: palette.greenWash, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: palette.green, fontSize: 17, fontWeight: '800' },
  profileCopy: { flex: 1, gap: 4 },
  profileName: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  profileStatus: { color: palette.muted, fontSize: 11 },
  sectionBlock: { gap: 8 },
  sectionTitle: { color: palette.ink, fontSize: 14, fontWeight: '700', paddingHorizontal: 2 },
  settingsCard: { padding: 14, gap: 13 },
  regionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: palette.greenWash },
  settingCopy: { flex: 1, gap: 3 },
  settingTitle: { color: palette.ink, fontSize: 12, fontWeight: '700' },
  settingDetail: { color: palette.muted, fontSize: 10 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  currencyLabel: { color: palette.muted, fontSize: 11, fontWeight: '600' },
  currencyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  currencyOption: { width: '31.5%', minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 7, borderRadius: radii.small, borderWidth: 1, borderColor: palette.line },
  currencyOptionSelected: { backgroundColor: palette.green, borderColor: palette.green },
  currencySymbol: { color: palette.green, fontSize: 13, fontWeight: '700' },
  currencyCopy: { flex: 1, minWidth: 0, gap: 2 },
  currencyCode: { color: palette.ink, fontSize: 10, fontWeight: '700' },
  currencyName: { color: palette.muted, fontSize: 8 },
  currencyTextSelected: { color: '#FFFFFF' },
  methodRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 10 },
  methodName: { flex: 1, color: palette.ink, fontSize: 12, fontWeight: '600' },
  methodStatus: { color: palette.muted, fontSize: 9 },
});