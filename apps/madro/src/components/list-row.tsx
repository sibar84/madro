import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ListRowProps = {
  title: string;
  /** Den nuværende værdi, så man kan se den uden at trykke. */
  value?: string;
  onPress?: () => void;
  accessibilityHint?: string;
  /** Rød tekst til fx "Log ud" eller "Fjern". */
  danger?: boolean;
  /** Noget foran teksten, fx en persons avatar eller et plus. */
  leading?: ReactNode;
};

/** En række i en liste over indstillinger. Viser sin værdi og åbner en side ved tryk. */
export function ListRow({ title, value, onPress, accessibilityHint, danger, leading }: ListRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}. ${value}` : title}
      accessibilityHint={accessibilityHint}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: theme.line }, pressed && { backgroundColor: theme.surface }]}>
      {leading}
      <View style={styles.text}>
        <ThemedText themeColor={danger ? 'bad' : 'text'}>{title}</ThemedText>
        {value ? (
          <ThemedText type="sub" themeColor="textSecondary">
            {value}
          </ThemedText>
        ) : null}
      </View>
      {onPress && !danger && <Icon name="chevron-right" size={20} color="textSecondary" />}
    </Pressable>
  );
}

/** En gruppe rækker med en overskrift. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.group}>
      {title && (
        <ThemedText type="cap" themeColor="textSecondary" accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </ThemedText>
      )}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  groupTitle: {
    paddingHorizontal: Spacing.one,
  },
  card: {
    borderRadius: Radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
