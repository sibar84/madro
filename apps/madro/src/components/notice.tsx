import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type NoticeProps = {
  /** Fejl bliver læst op med det samme; info og uden net læses, når skærmlæseren er klar. */
  tone?: 'error' | 'info' | 'offline';
  children: ReactNode;
  /** En handling, der løser problemet, fx "Prøv igen". */
  action?: { title: string; onPress: () => void; loading?: boolean };
};

/**
 * En kort besked i flowet: hvad der er galt, og hvad man kan gøre. Samme form
 * overalt, så en fejl ikke bare er rød tekst et tilfældigt sted på skærmen.
 */
export function Notice({ tone = 'error', children, action }: NoticeProps) {
  const theme = useTheme();
  const error = tone === 'error';

  return (
    <View
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion={error ? 'assertive' : 'polite'}
      style={[styles.box, { backgroundColor: error ? theme.badSoft : theme.card, borderColor: error ? theme.badSoft : theme.line }]}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name={tone === 'offline' ? 'cloud-off' : 'alert'} size={20} color={error ? 'bad' : 'textSecondary'} />
        </View>
        <ThemedText type="sub" style={styles.text}>
          {children}
        </ThemedText>
      </View>
      {action && (
        <Button title={action.title} variant="secondary" onPress={action.onPress} loading={action.loading} style={styles.action} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  icon: {
    paddingTop: 1,
  },
  text: {
    flex: 1,
  },
  action: {
    alignSelf: 'flex-start',
    minHeight: 44,
  },
});
