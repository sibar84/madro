import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Hele navnet til skærmlæsere, når label er en forkortelse. */
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Valgt, og et tryk fjerner den: viser et kryds i stedet for at skrive det i teksten. */
  removable?: boolean;
};

/** En knap, der kan slås til og fra, fx et allergen eller en ugedag. */
export function Chip({ label, selected, onPress, accessibilityLabel, disabled, removable }: ChipProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole={removable ? 'button' : 'checkbox'}
      accessibilityState={removable ? { disabled: !!disabled } : { checked: selected, disabled: !!disabled }}
      // react-native-web læser ikke accessibilityState, så valgt-tilstanden sættes også som aria.
      aria-checked={removable ? undefined : selected}
      aria-disabled={!!disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        removable && styles.removable,
        selected
          ? { backgroundColor: theme.text, borderColor: theme.text }
          : { backgroundColor: theme.card, borderColor: theme.line },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <ThemedText type="sub" themeColor={selected ? 'background' : 'text'}>
        {label}
      </ThemedText>
      {removable && !disabled && <Icon name="close" size={16} weight={2.4} color={selected ? 'background' : 'text'} />}
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: Spacing.one + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removable: {
    paddingRight: Spacing.three - 2,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  dimmed: {
    opacity: 0.6,
  },
});
