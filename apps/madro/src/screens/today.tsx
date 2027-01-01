import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { MealDay } from '@/components/meal-day';
import { RateMeal } from '@/components/rate-meal';
import { Ring } from '@/components/brand/ring';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { today } from '@/lib/meal-plan';
import { mondayOf } from '@/planner/engine';
import { useHousehold } from '@/providers/household';

// I dag: aftenens ret og, efter maden, hvordan den smagte. Husstand og indstillinger ligger bag avataren.
export function Today() {
  const router = useRouter();
  const { household } = useHousehold();
  const date = today();
  const meal = useMealPlan(mondayOf(date));
  const tonight = meal.plan?.days.find((d) => d.date === date);
  const canEdit = household?.role === 'owner' || household?.role === 'adult';

  return (
    <Screen tabs>
      <TabHeader title="I dag" />

      {meal.loading ? (
        <Ring label="Henter aftenens ret" />
      ) : tonight ? (
        <MealDay
          label={meal.plan?.agreedAt ? 'I aften' : 'I aften · forslag'}
          day={tonight}
          dish={tonight.dishId ? meal.dishes.get(tonight.dishId) : undefined}
          persons={meal.persons}
          art="band"
          offers={meal.offers}
        />
      ) : (
        <ThemedView type="card" style={styles.card}>
          <ThemedText type="title">Ugens plan mangler</ThemedText>
          <ThemedText themeColor="textSecondary">
            Vælg de dage, I har travlt, så får I et forslag til ugens aftensmad. I bytter det, I vil have noget andet.
          </ThemedText>
          {canEdit && <Button title="Lav et forslag til ugen" onPress={() => router.navigate('/plan')} />}
        </ThemedView>
      )}

      {!meal.loading && <RateMeal dishes={meal.dishes} persons={meal.persons} />}

      {meal.error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {meal.error}
        </ThemedText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.two,
  },
});
