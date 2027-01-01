import { Pressable, StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CatalogDish } from '@/lib/meal-plan';
import type { PlannedDay } from '@/planner/engine';
import { WEEKDAYS, WEEKDAYS_SHORT } from '@/planner/texts';

type WeekStripProps = {
  days: PlannedDay[];
  dishes: Map<string, CatalogDish>;
  /** Datoen, der vises under striben. */
  selected: string;
  today: string;
  onSelect: (date: string) => void;
};

/**
 * Ugen som syv små tallerkener. Tryk på en dag for at se den under striben.
 * Dage, der er gået, er dæmpede, og i dag har en prik.
 */
export function WeekStrip({ days, dishes, selected, today, onSelect }: WeekStripProps) {
  const theme = useTheme();

  return (
    <View style={styles.row} role="tablist" aria-label="Ugens dage">
      {days.map((day) => {
        const dish = day.dishId ? dishes.get(day.dishId) : undefined;
        const isSelected = day.date === selected;
        const isToday = day.date === today;
        const past = day.date < today;
        const when = isToday ? ', i dag' : past ? ', har været' : '';
        return (
          <Pressable
            key={day.date}
            role="tab"
            aria-selected={isSelected}
            accessibilityLabel={`${WEEKDAYS[day.weekday - 1]}: ${dish?.name ?? 'ingen aftensmad'}${when}`}
            onPress={() => onSelect(day.date)}
            style={({ pressed }) => [
              styles.day,
              isSelected && { backgroundColor: theme.card },
              past && !isSelected && styles.past,
              pressed && styles.pressed,
            ]}>
            {dish ? (
              <Plate dish={dish.name} size={38} />
            ) : (
              <View style={[styles.empty, { borderColor: theme.line }]} />
            )}
            <ThemedText type="foot" themeColor={isToday || isSelected ? 'text' : 'textSecondary'} style={isToday && styles.bold}>
              {WEEKDAYS_SHORT[day.weekday - 1]}
            </ThemedText>
            <View style={[styles.dot, { backgroundColor: isToday ? theme.text : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 2,
  },
  day: {
    flex: 1,
    minHeight: 80,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    borderRadius: Radius.small + 6,
  },
  empty: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  past: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  bold: {
    fontWeight: 700,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
