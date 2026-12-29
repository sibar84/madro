import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, Universe } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ScreenTitleProps = {
  title: string;
  /** Universet skærmen hører til. Farven vises kun som en lille flise ved titlen, aldrig som flade. */
  universe?: keyof typeof Universe;
};

/** Skærmens store titel med universets markør, som i prototypen. */
export function ScreenTitle({ title, universe }: ScreenTitleProps) {
  const theme = useTheme();
  const tone = universe ? theme[Universe[universe]] : undefined;

  return (
    <View style={styles.row}>
      {tone && (
        <View style={[styles.tile, { backgroundColor: theme.card, borderColor: theme.line }]} aria-hidden>
          <View style={[styles.dot, { backgroundColor: tone }]} />
        </View>
      )}
      <ThemedText type="large" accessibilityRole="header">
        {title}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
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
});
