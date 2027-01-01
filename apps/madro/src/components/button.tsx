import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  /**
   * Primær er rødbede: højst én pr. skærm, og ingen hvis logoet står på skærmen.
   * Blæk er den stærke knap, når rødbeden er brugt et andet sted. Fare er kun til sletning.
   */
  variant?: 'primary' | 'ink' | 'secondary' | 'danger';
  loading?: boolean;
};

export function Button({ title, variant = 'primary', loading, disabled, style, ...rest }: ButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const ink = variant === 'ink';
  const danger = variant === 'danger';
  // Primær, blæk og fare er fyldte knapper; deaktiveret bliver de neutrale.
  const filled = primary || ink || danger;
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      style={(state) => [
        styles.base,
        filled
          ? { backgroundColor: disabled ? theme.line : primary ? theme.beet : danger ? theme.bad : theme.text }
          : { backgroundColor: theme.card, borderColor: theme.line, borderWidth: 1 },
        // En deaktiveret hovedknap er neutral, så den ikke står som en udvasket rødbede.
        (state.pressed || (inactive && !(filled && disabled))) && styles.dimmed,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={primary || danger ? theme.onBeet : ink ? theme.background : theme.text} />
      ) : (
        <ThemedText type="head" themeColor={
            filled
              ? disabled
                ? 'textSecondary'
                : primary || danger
                  ? 'onBeet'
                  : 'background'
              : inactive
                ? 'textSecondary'
                : 'text'
          }>
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: {
    opacity: 0.6,
  },
});
