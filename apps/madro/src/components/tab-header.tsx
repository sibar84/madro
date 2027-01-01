import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, Universe } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useHousehold } from '@/providers/household';

/**
 * Fanens overskrift med avataren, der åbner husstanden og indstillingerne.
 * Universets farve vises kun som en lille flise ved titlen, aldrig som flade.
 */
export function TabHeader({ title, universe }: { title: string; universe?: keyof typeof Universe }) {
  const router = useRouter();
  const theme = useTheme();
  const { household } = useHousehold();
  const tone = universe ? theme[Universe[universe]] : undefined;
  const initial = (household?.me?.display_name ?? household?.name ?? '?').trim().charAt(0).toUpperCase();

  return (
    <View style={styles.row}>
      <View style={styles.titleRow}>
        {tone && (
          <View style={[styles.tile, { backgroundColor: theme.card, borderColor: theme.line }]} aria-hidden>
            <View style={[styles.dot, { backgroundColor: tone }]} />
          </View>
        )}
        <ThemedText type="large" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
      </View>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    flexShrink: 1,
  },
  title: {
    flexShrink: 1,
  },
  tile: {
    width: 32,
    height: 32,
    borderRadius: Radius.small + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: Radius.pill,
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
