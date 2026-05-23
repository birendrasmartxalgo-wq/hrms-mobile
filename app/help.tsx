/**
 * Help & Support — quick contact tiles, FAQ accordion, resource links.
 * Ported from design_screen/screens-e.jsx:265-346. Pure UI; no API.
 */
import { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { StyleSheet } from 'react-native-unistyles';
import { Icon, type IconName } from '../src/components/core/Icon';
import { ListCard, SectionHeader } from '../src/components/ui';

type Tint = 'primary' | 'success' | 'info' | 'warn';

const QUICK_CONTACTS: Array<{
  label: string;
  sub: string;
  icon: IconName;
  tint: Tint;
  onPress: () => void;
}> = [
  {
    label: 'Chat with HR',
    sub: 'Usually replies in 2h',
    icon: 'chat',
    tint: 'primary',
    onPress: () => router.push('/(tabs)/chat'),
  },
  {
    label: 'Call IT Support',
    sub: '9am – 6pm',
    icon: 'phone',
    tint: 'success',
    onPress: () => {
      Linking.openURL('tel:+919999999999').catch(() => undefined);
    },
  },
  {
    label: 'Email HR',
    sub: 'hr@smartxalgo.com',
    icon: 'mail',
    tint: 'info',
    onPress: () => {
      Linking.openURL('mailto:hr@smartxalgo.com').catch(() => undefined);
    },
  },
  {
    label: 'Raise a ticket',
    sub: 'Track via Tasks',
    icon: 'flag',
    tint: 'warn',
    onPress: () => router.push('/tasks'),
  },
];

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How do I apply for leave?',
    a: 'Go to Home → Leaves → Apply, choose a leave type, dates and a reason. Your manager will be notified.',
  },
  {
    q: 'Why is my punch-in being rejected?',
    a: 'You must be within the office geofence and your selfie must be clear. If geofence fails, contact HR to mark you present.',
  },
  {
    q: 'When is salary credited each month?',
    a: "Salaries are processed on the 28th and credited by the 30th. You’ll receive a notification.",
  },
  {
    q: 'How do I update my bank details?',
    a: 'Profile → Edit Profile. Or contact HR via this app.',
  },
  {
    q: 'Where can I find Form 16?',
    a: 'My Documents → Financial tab. Form 16 is generated annually after FY closes.',
  },
];

const RESOURCES: { label: string; icon: IconName; href?: string }[] = [
  { label: 'Employee Handbook', icon: 'fileText' },
  { label: 'Leave Policy', icon: 'briefcase' },
  { label: 'Privacy Policy', icon: 'lock' },
  { label: 'Report an Issue', icon: 'flag' },
  { label: 'About SmartX HRMS', icon: 'sparkle' },
];

export default function HelpScreen() {
  const [open, setOpen] = useState<number>(0);

  return (
    <>
      <Stack.Screen options={{ title: 'Help & Support', headerBackTitle: 'Back' }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
        <View style={styles.tilesGrid}>
          {QUICK_CONTACTS.map((c) => (
            <QuickTile key={c.label} {...c} />
          ))}
        </View>

        <SectionHeader>Frequently asked</SectionHeader>
        <View style={styles.sectionPad}>
          <ListCard>
            {FAQS.map((f, i) => {
              const isOpen = open === i;
              return (
                <View key={f.q}>
                  <Pressable
                    onPress={() => setOpen(isOpen ? -1 : i)}
                    style={({ pressed }) => [styles.faqHead, pressed && styles.faqHeadPressed]}
                  >
                    <Text style={styles.faqQ}>{f.q}</Text>
                    <Icon name={isOpen ? 'chevronU' : 'chevronD'} size={18} />
                  </Pressable>
                  {isOpen ? <Text style={styles.faqA}>{f.a}</Text> : null}
                </View>
              );
            })}
          </ListCard>
        </View>

        <SectionHeader>Resources</SectionHeader>
        <View style={styles.sectionPad}>
          <ListCard>
            {RESOURCES.map((r) => {
              const onPress = r.href
                ? () => Linking.openURL(r.href!).catch(() => undefined)
                : undefined;
              return (
                <Pressable
                  key={r.label}
                  onPress={onPress}
                  style={({ pressed }) => [
                    styles.resourceRow,
                    pressed && styles.resourceRowPressed,
                  ]}
                >
                  <View style={styles.resourceIcon}>
                    <Icon name={r.icon} size={16} stroke={2} />
                  </View>
                  <Text style={styles.resourceLabel}>{r.label}</Text>
                  <Icon name="chevronR" size={16} />
                </Pressable>
              );
            })}
          </ListCard>
        </View>
      </ScrollView>
    </>
  );
}

function QuickTile({
  label,
  sub,
  icon,
  tint,
  onPress,
}: {
  label: string;
  sub: string;
  icon: IconName;
  tint: Tint;
  onPress: () => void;
}) {
  tileStyles.useVariants({ tint });
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [tileStyles.tile, pressed && tileStyles.tilePressed]}
    >
      <View style={tileStyles.iconWrap}>
        <Icon name={icon} size={18} stroke={2} />
      </View>
      <Text style={tileStyles.label}>{label}</Text>
      <Text style={tileStyles.sub}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { paddingBottom: theme.spacing.xl },

  tilesGrid: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },

  sectionPad: { paddingHorizontal: theme.spacing.lg },

  faqHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
  },
  faqHeadPressed: { opacity: theme.opacity.dimmed },
  faqQ: {
    flex: 1,
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  faqA: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    lineHeight: 20,
  },

  resourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: 14,
  },
  resourceRowPressed: { opacity: theme.opacity.dimmed },
  resourceIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: theme.colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resourceLabel: {
    flex: 1,
    fontSize: theme.typography.size.lg,
    fontWeight: '500',
    color: theme.colors.text,
  },
}));

const tileStyles = StyleSheet.create((theme) => ({
  tile: {
    width: '48%',
    padding: 14,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    ...theme.shadow.s1,
  },
  tilePressed: { opacity: theme.opacity.dimmed },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    variants: {
      tint: {
        primary: { backgroundColor: theme.colors.primary100 },
        success: { backgroundColor: theme.colors.success100 },
        info: { backgroundColor: theme.colors.info100 },
        warn: { backgroundColor: theme.colors.warn100 },
      },
    },
  },
  label: {
    fontWeight: '600',
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
    marginTop: 8,
  },
  sub: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
}));
