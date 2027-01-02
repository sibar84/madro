import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { kroner, shortDate } from '@/economy/budget';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { useTheme } from '@/hooks/use-theme';
import { familyFavorites, favoriteDay, spentBetween, thumbsByDay, type LetterRating } from '@/letter/letter';
import { fetchReceipts, spendLines } from '@/lib/economy';
import { fetchRatingRows } from '@/lib/household';
import { today } from '@/lib/meal-plan';
import { addDays, mondayOf } from '@/planner/engine';
import { names, WEEKDAYS_SHORT } from '@/planner/texts';
import { useHousehold } from '@/providers/household';

/**
 * Ugebrevet: ugen der gik som syv tallerkener med familiens tomler, ugens
 * favorit, hvad maden kostede, og familiens favoritter til at lave igen.
 */
export function Letter() {
  const router = useRouter();
  const theme = useTheme();
  const { household } = useHousehold();
  const thisWeek = mondayOf(today());
  const lastWeek = addDays(thisWeek, -7);
  const lastSunday = addDays(lastWeek, 6);
  const { plan, dishes, persons, loading } = useMealPlan(lastWeek);
  const next = useMealPlan(thisWeek);
  const [rows, setRows] = useState<LetterRating[]>([]);
  const [spent, setSpent] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!household) return;
      let current = true;
      // Et halvt år tilbage er nok til familiens favoritter.
      fetchRatingRows(household.id, addDays(thisWeek, -182))
        .then((r) => current && setRows(r))
        .catch(() => {});
      fetchReceipts(household.id)
        .then((r) => current && setSpent(spentBetween(spendLines(r), lastWeek, lastSunday)))
        .catch(() => current && setSpent(null));
      return () => {
        current = false;
      };
    }, [household, thisWeek, lastWeek, lastSunday]),
  );

  const title = `Ugen ${shortDate(lastWeek)} til ${shortDate(lastSunday)}`;
  if (loading) {
    return (
      <Screen title="Ugebrevet" subtitle={title}>
        <Ring label="Skriver ugebrevet" />
      </Screen>
    );
  }
  if (!plan) {
    return (
      <Screen title="Ugebrevet" subtitle={title}>
        <EmptyState
          title="Ingen plan i ugen der gik"
          body="Ugebrevet skriver sig selv ud fra ugens plan, tomlerne og kvitteringerne. Lav ugens forslag, så er der et brev næste uge."
          action={{ title: 'Til Plan', variant: 'secondary', onPress: () => router.navigate('/plan') }}
        />
      </Screen>
    );
  }

  const thumbs = thumbsByDay(rows, lastWeek, lastSunday);
  const fav = favoriteDay(thumbs);
  const favDish = fav ? dishes.get(plan.days.find((d) => d.date === fav.day)?.dishId ?? '') : undefined;
  const favFans = fav ? persons.filter((p) => fav.up.includes(p.id)) : [];
  const favorites = familyFavorites(rows)
    .map((f) => ({ ...f, dish: dishes.get(f.dishId) }))
    .filter((f) => f.dish);
  const cooked = plan.days.filter((d) => d.dishId).length;
  const nextWishes = next.wishes.length;

  return (
    <Screen title="Ugebrevet" subtitle={title}>
      <View style={styles.week} role="list">
        {plan.days.map((day) => {
          const dish = day.dishId ? dishes.get(day.dishId) : undefined;
          const t = thumbs.get(day.date);
          const up = t?.up.length ?? 0;
          const down = t?.down.length ?? 0;
          return (
            <View
              key={day.date}
              style={styles.day}
              role="listitem"
              accessibilityLabel={`${WEEKDAYS_SHORT[day.weekday - 1]}: ${dish?.name ?? 'ingen aftensmad'}${up ? `, ${up} tommel op` : ''}${down ? `, ${down} tommel ned` : ''}`}>
              {dish ? <Plate dish={dish.name} size={40} /> : <View style={[styles.empty, { borderColor: theme.line }]} />}
              <ThemedText type="foot" themeColor="textSecondary">
                {WEEKDAYS_SHORT[day.weekday - 1]}
              </ThemedText>
              <ThemedText type="foot" themeColor={down > up ? 'bad' : 'text'} style={styles.count}>
                {up || down ? `${up ? `+${up}` : ''}${up && down ? ' ' : ''}${down ? `−${down}` : ''}` : ' '}
              </ThemedText>
            </View>
          );
        })}
      </View>

      <ThemedText>
        I havde {cooked === 1 ? 'én aftensmad' : `${cooked} aftensmåltider`} på planen
        {spent !== null && spent > 0 ? ` og brugte ${kroner(spent)} på mad.` : '.'}
      </ThemedText>

      {favDish && (
        <ThemedView type="card" style={styles.card}>
          <Plate dish={favDish.name} size={72} />
          <View style={styles.grow}>
            <ThemedText type="cap" themeColor="textSecondary">
              Ugens favorit
            </ThemedText>
            <ThemedText type="title">{favDish.name}</ThemedText>
            <ThemedText type="sub" themeColor="textSecondary">
              {names(favFans)} gav tommel op
            </ThemedText>
          </View>
        </ThemedView>
      )}

      {favorites.length > 0 && (
        <View style={styles.section}>
          <ThemedText type="head">Familiens favoritter</ThemedText>
          <ThemedText type="sub" themeColor="textSecondary">
            De retter, flest har givet tommel op det sidste halve år.
          </ThemedText>
          {favorites.map((f, i) => (
            <View key={f.dishId} style={styles.favorite}>
              <ThemedText type="head" style={styles.rank}>
                {i + 1}
              </ThemedText>
              <Plate dish={f.dish!.name} size={40} />
              <ThemedText style={styles.grow}>{f.dish!.name}</ThemedText>
              <ThemedText type="sub" themeColor="textSecondary">
                +{f.up}
              </ThemedText>
            </View>
          ))}
        </View>
      )}

      <ThemedView type="card" style={styles.cardColumn}>
        <ThemedText type="cap" themeColor="textSecondary">
          Denne uge
        </ThemedText>
        <ThemedText>
          {next.plan ? (next.plan.agreedAt ? 'Ugens plan er aftalt.' : 'Ugens forslag er klar til at blive aftalt.') : 'Ugens forslag er ikke lavet endnu.'}{' '}
          {nextWishes > 0 ? `Der er ${nextWishes} ${nextWishes === 1 ? 'ønske' : 'ønsker'} til ugen.` : 'Ingen har ønsket noget endnu.'}
        </ThemedText>
        <View style={styles.actions}>
          <Button title="Til Plan" variant="secondary" onPress={() => router.navigate('/plan')} style={styles.grow} />
          <Button
            title="Ønsk retter"
            variant="secondary"
            onPress={() => router.push({ pathname: '/oensker', params: { uge: thisWeek } })}
            style={styles.grow}
          />
        </View>
      </ThemedView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  empty: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  count: {
    fontVariant: ['tabular-nums'],
    fontWeight: 600,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  cardColumn: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  grow: {
    flex: 1,
  },
  section: {
    gap: Spacing.two,
  },
  favorite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  rank: {
    width: 20,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
