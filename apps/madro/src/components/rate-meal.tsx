import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ratingDay } from '@/household/people';
import { errorText } from '@/lib/errors';
import { fetchDayRatings, fetchPlanDay, rateMeal } from '@/lib/household';
import { today, type CatalogDish, type FamilyMember } from '@/lib/meal-plan';
import { useHousehold } from '@/providers/household';

type Meal = { day: string; dish: CatalogDish; eaters: FamilyMember[] };

/**
 * "Hvordan smagte det?" efter maden. Hver ved bordet får en tommel, også
 * børnene. Tomlerne styrer, hvilke retter der kommer igen.
 */
export function RateMeal({ dishes, persons }: { dishes: Map<string, CatalogDish>; persons: FamilyMember[] }) {
  const { household } = useHousehold();
  const [meal, setMeal] = useState<Meal | null>(null);
  const [ratings, setRatings] = useState<Record<string, 1 | -1>>({});
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!household || dishes.size === 0 || persons.length === 0) return;
      let current = true;
      const day = ratingDay(today(), new Date().getHours(), household.dinner_time);
      Promise.all([fetchPlanDay(household.id, day), fetchDayRatings(household.id, day)])
        .then(([planned, given]) => {
          if (!current) return;
          const dish = planned ? dishes.get(planned.dish_id) : undefined;
          const eaters = persons.filter((p) => planned?.eaters.includes(p.id));
          setMeal(dish && eaters.length > 0 ? { day, dish, eaters } : null);
          setRatings(given);
        })
        .catch(() => current && setMeal(null));
      return () => {
        current = false;
      };
    }, [household, dishes, persons]),
  );

  if (!meal || !household) return null;

  async function rate(person: FamilyMember, value: 1 | -1) {
    if (!meal || !household) return;
    const before = ratings;
    const next = ratings[person.id] === value ? null : value;
    const updated = { ...ratings };
    if (next === null) delete updated[person.id];
    else updated[person.id] = next;
    setRatings(updated);
    setError(null);
    try {
      await rateMeal(household.id, meal.day, person.id, next);
    } catch (e) {
      setRatings(before);
      setError(errorText(e));
    }
  }

  const done = meal.eaters.every((p) => ratings[p.id]);
  const isToday = meal.day === today();

  return (
    <ThemedView type="card" style={styles.card}>
      <ThemedText type="cap" themeColor="textSecondary">
        {isToday ? 'Efter maden' : 'Maden i går'}
      </ThemedText>
      <ThemedText type="title">Hvordan smagte {meal.dish.name.charAt(0).toLowerCase() + meal.dish.name.slice(1)}?</ThemedText>

      <View style={styles.list} accessibilityRole="list">
        {meal.eaters.map((person) => (
          <View key={person.id} style={styles.row}>
            <ThemedText style={styles.name}>{person.display_name}</ThemedText>
            <Thumb
              up
              label={`${person.display_name} kunne lide det`}
              selected={ratings[person.id] === 1}
              onPress={() => rate(person, 1)}
            />
            <Thumb
              up={false}
              label={`${person.display_name} kunne ikke lide det`}
              selected={ratings[person.id] === -1}
              onPress={() => rate(person, -1)}
            />
          </View>
        ))}
      </View>

      <ThemedText type="sub" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {done ? 'Tak. Det tæller med, når næste uges forslag laves.' : 'Det, I ikke kunne lide, kommer ikke så hurtigt igen.'}
      </ThemedText>

      {error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </ThemedView>
  );
}

/** Tommel op eller ned. Tegnet i blæk, så knappen følger paletten. */
function Thumb({ up, label, selected, onPress }: { up: boolean; label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const color = selected ? theme.background : theme.text;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.thumb,
        selected ? { backgroundColor: theme.text, borderColor: theme.text } : { backgroundColor: theme.card, borderColor: theme.line },
        pressed && styles.pressed,
      ]}>
      <SymbolView
        name={{
          ios: up ? (selected ? 'hand.thumbsup.fill' : 'hand.thumbsup') : selected ? 'hand.thumbsdown.fill' : 'hand.thumbsdown',
          android: up ? 'thumb_up' : 'thumb_down',
          web: up ? 'thumb_up' : 'thumb_down',
        }}
        size={22}
        tintColor={color}
        fallback={<ThemedText style={{ color }}>{up ? 'Godt' : 'Nej'}</ThemedText>}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumb: {
    minWidth: 56,
    minHeight: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  list: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: {
    flex: 1,
  },
});
