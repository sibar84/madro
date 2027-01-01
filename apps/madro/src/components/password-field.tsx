import { useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputProps } from 'react-native';

import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type PasswordFieldProps = Omit<TextInputProps, 'secureTextEntry'> & {
  label: string;
  /** Ny adgangskode (opret, glemt) eller den, man allerede har (log ind). Styrer udfyldning og nøgleringen. */
  kind: 'current' | 'new';
  hint?: string;
};

/** Adgangskodefelt med "Vis", så man kan se, hvad man har skrevet på en lille telefon. */
export function PasswordField({ kind, hint, ...rest }: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.wrap}>
      <TextField
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={kind === 'new' ? 'new-password' : 'current-password'}
        textContentType={kind === 'new' ? 'newPassword' : 'password'}
        passwordRules={kind === 'new' ? 'minlength: 8;' : undefined}
        {...rest}
      />
      <View style={styles.row}>
        {hint ? (
          <ThemedText type="foot" themeColor="textSecondary" style={styles.hint}>
            {hint}
          </ThemedText>
        ) : (
          <View style={styles.hint} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Skjul adgangskoden' : 'Vis adgangskoden'}
          onPress={() => setShown(!shown)}
          hitSlop={8}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
          <ThemedText type="sub" style={styles.underline}>
            {shown ? 'Skjul' : 'Vis'}
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  hint: {
    flex: 1,
  },
  toggle: {
    minHeight: 32,
    justifyContent: 'center',
  },
  underline: {
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.6,
  },
});
