import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { backOr } from '@/lib/navigation';

/**
 * Tilbage-knappen i bjælken på sider under navigationen. Den er der altid, også
 * når siden er åbnet direkte fra et link eller genindlæst på web, hvor der ikke
 * er noget at gå tilbage til. Så går den til `fallback`.
 */
export function BackButton({ label = 'Tilbage', fallback = '/' }: { label?: string; fallback?: Href }) {
  const router = useRouter();
  // På brede skærme står siden i en midterspalte. Knappen flyttes ind over spaltens
  // venstre kant, i stedet for at stå alene ude ved vinduets kant.
  const { width } = useWindowDimensions();
  const inset = Math.max(0, (width - MaxContentWidth) / 2 + Spacing.four - HeaderPadding - 4);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => backOr(router, fallback)}
      style={({ pressed }) => [styles.button, { marginLeft: inset }, pressed && styles.pressed]}>
      <Icon name="chevron-left" size={24} />
      <ThemedText>{label}</ThemedText>
    </Pressable>
  );
}

/** Navigationsbjælkens egen afstand til venstre kant på web. */
const HeaderPadding = 16;

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingRight: 8,
    paddingLeft: 4,
  },
  pressed: {
    opacity: 0.6,
  },
});
