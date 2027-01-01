import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { backOr } from '@/lib/navigation';

/**
 * Tilbage-knappen i bjælken på sider under navigationen. Den er der altid, også
 * når siden er åbnet direkte fra et link eller genindlæst på web, hvor der ikke
 * er noget at gå tilbage til. Så går den til `fallback`.
 */
export function BackButton({ label = 'Tilbage', fallback = '/' }: { label?: string; fallback?: Href }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => backOr(router, fallback)}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Icon name="chevron-left" size={24} />
      <ThemedText>{label}</ThemedText>
    </Pressable>
  );
}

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
