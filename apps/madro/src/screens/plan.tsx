import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { MealDay } from '@/components/meal-day';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { today, type FamilyMember, type WeekPlan } from '@/lib/meal-plan';
import { addDays, mondayOf } from '@/planner/engine';
import { names, WEEKDAYS, WEEKDAYS_SHORT } from '@/planner/texts';
import { useHousehold } from '@/providers/household';

function dateLabel(date: string, weekday: number): string {
  const [, month, day] = date.split('-').map(Number);
  return `${WEEKDAYS[weekday - 1]} ${day}/${month}`;
}

/**
 * Ugens aftensmad. Planen er et forslag, som familien retter til og siger ja
 * til. Hvem der spiser med, og hvilke dage der er travle, står nederst.
 */
export function Plan() {
  const router = useRouter();
  const { household } = useHousehold();
  const thisWeek = mondayOf(today());
  const [weekStart, setWeekStart] = useState(thisWeek);
  const { persons, dishes, plan, loading, saving, error, makePlan, agree } = useMealPlan(weekStart);
  // Ændrede travle dage gælder kun den uge, de er valgt i. Ellers vises den gemte plans dage.
  const [draft, setDraft] = useState<{ week: string; days: number[] } | null>(null);
  const busyDays = draft?.week === weekStart ? draft.days : (plan?.busyDays ?? []);
  const setBusyDays = (days: number[]) => setDraft({ week: weekStart, days });
  const canEdit = household?.role === 'owner' || household?.role === 'adult';

  const busyChanged = !!plan && [...busyDays].sort((a, b) => a - b).join() !== [...plan.busyDays].sort((a, b) => a - b).join();

  const settings = canEdit && (
    <ThemedView type="card" style={styles.card}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <ThemedText type="sub" themeColor="textSecondary">
            Hvem spiser med
          </ThemedText>
          <ThemedText>{names(persons)}</ThemedText>
        </View>
        <Button title="Ret" variant="secondary" onPress={() => router.push('/husstand')} />
      </View>

      <ThemedText type="sub" themeColor="textSecondary">
        Hvilke dage har I travlt?
      </ThemedText>
      <ChipRow>
        {WEEKDAYS_SHORT.map((label, i) => (
          <Chip
            key={label}
            label={label}
            accessibilityLabel={WEEKDAYS[i]}
            selected={busyDays.includes(i + 1)}
            onPress={() =>
              setBusyDays(busyDays.includes(i + 1) ? busyDays.filter((d) => d !== i + 1) : [...busyDays, i + 1])
            }
          />
        ))}
      </ChipRow>

      {!plan ? (
        <Button title="Lav et forslag til ugen" onPress={() => makePlan(busyDays)} loading={saving} />
      ) : (
        <Button
          title={busyChanged ? 'Lav et nyt forslag med de nye dage' : 'Lav et helt nyt forslag'}
          variant="secondary"
          onPress={() => makePlan(busyDays)}
          disabled={saving}
        />
      )}
    </ThemedView>
  );

  return (
    <Screen tabs>
      <TabHeader title="Plan" />

      <ChipRow>
        <Chip label="Denne uge" selected={weekStart === thisWeek} onPress={() => setWeekStart(thisWeek)} />
        <Chip
          label="Næste uge"
          selected={weekStart !== thisWeek}
          onPress={() => setWeekStart(addDays(thisWeek, 7))}
        />
      </ChipRow>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Henter planen" />
      ) : (
        <>
          {!plan && settings}
          {!plan && !canEdit && (
            <ThemedText themeColor="textSecondary">Der er ikke lavet et forslag til ugen endnu.</ThemedText>
          )}

          {plan && (
            <Agreement plan={plan} persons={persons} canEdit={canEdit} saving={saving} onAgree={agree} />
          )}

          {plan?.days.map((day) => (
            <MealDay
              key={day.date}
              label={dateLabel(day.date, day.weekday)}
              day={day}
              dish={day.dishId ? dishes.get(day.dishId) : undefined}
              persons={persons}
              onSwap={
                canEdit
                  ? () => router.push({ pathname: '/byt-ret', params: { uge: weekStart, dag: day.date } })
                  : undefined
              }
            />
          ))}

          {plan && settings}
        </>
      )}

      {error && (
        <ThemedText themeColor="bad" accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </Screen>
  );
}

/** Om ugen er et forslag eller aftalt, og knappen til at sige ja. */
function Agreement({
  plan,
  persons,
  canEdit,
  saving,
  onAgree,
}: {
  plan: WeekPlan;
  persons: FamilyMember[];
  canEdit: boolean;
  saving: boolean;
  onAgree: () => void;
}) {
  if (plan.agreedAt) {
    const who = persons.find((p) => p.user_id && p.user_id === plan.agreedBy)?.display_name;
    const [, month, day] = plan.agreedAt.slice(0, 10).split('-').map(Number);
    return (
      <ThemedText type="sub" themeColor="textSecondary" accessibilityLiveRegion="polite">
        Ugen er aftalt{who ? `. ${who} sagde ja ${day}/${month}` : ''}. I kan stadig bytte en dag.
      </ThemedText>
    );
  }

  return (
    <ThemedView type="card" style={styles.card}>
      <ThemedText type="cap" themeColor="textSecondary">
        Forslag til ugen
      </ThemedText>
      <ThemedText>
        {canEdit
          ? 'Byt de dage, I vil have noget andet. Når I er enige, siger I ja, og så er ugen på plads.'
          : 'En voksen siger ja til ugen, når I er enige.'}
      </ThemedText>
      {canEdit && <Button title="Det gør vi" onPress={onAgree} loading={saving} />}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  grow: {
    flex: 1,
  },
});
