import { StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type EmptyStateProps = {
  title: string;
  body: string;
  /** En ret at tegne som tallerken. Uden ret står der ingen illustration. */
  dish?: string;
  action?: { title: string; onPress: () => void; variant?: 'primary' | 'ink' | 'secondary' };
};

/**
 * En tom skærm, der forklarer, hvad der kommer til at stå her, og giver det
 * første skridt. Tallerkenen er snit-illustrationen, aldrig et foto.
 */
export function EmptyState({ title, body, dish, action }: EmptyStateProps) {
  const theme = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: theme.card }]}>
      {dish && <Plate dish={dish} size={88} style={styles.plate} />}
      <ThemedText type="title" style={styles.center}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={[styles.center, styles.body]}>
        {body}
      </ThemedText>
      {action && (
        <Button title={action.title} variant={action.variant ?? 'ink'} onPress={action.onPress} style={styles.action} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: Spacing.two,
    alignItems: 'center',
  },
  plate: {
    marginBottom: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  body: {
    maxWidth: 420,
  },
  action: {
    marginTop: Spacing.three,
    alignSelf: 'stretch',
  },
});
