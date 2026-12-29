import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useHousehold } from '@/providers/household';

/** Fanens overskrift med avataren, der åbner husstanden og indstillingerne. */
export function TabHeader({ title }: { title: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { household } = useHousehold();
  const initial = (household?.me?.display_name ?? household?.name ?? '?').trim().charAt(0).toUpperCase();

  return (
    <View style={styles.row}>
      <ThemedText type="large" accessibilityRole="header" style={styles.title}>
        {title}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Husstand og indstillinger"
        hitSlop={8}
        onPress={() => router.push('/husstand')}
        style={({ pressed }) => [styles.avatar, { backgroundColor: theme.surface }, pressed && styles.pressed]}>
        <ThemedText type="head">{initial}</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  title: {
    flexShrink: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
