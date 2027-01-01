import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlateBand } from '@/components/brand/snit';
import { Button } from '@/components/button';
import { ListGroup, ListRow } from '@/components/list-row';
import { Ring } from '@/components/brand/ring';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { TabHeader } from '@/components/tab-header';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { useReminders } from '@/hooks/use-reminders';
import { today } from '@/lib/meal-plan';
import { clock, COOK_MINUTES, shortTime, startTime } from '@/kitchen/timing';
import { mondayOf } from '@/planner/engine';
import { RecipeCard } from '@/screens/recipe-card';
import { names } from '@/planner/texts';
import { fetchPantry } from '@/lib/pantry';
import { expiryLabel, useFirst, type PantryItem } from '@/pantry/pantry';
import { useHousehold } from '@/providers/household';

/** Dagens ret med tidsplan. Spisetid og påmindelse rettes under Spisetid og påmindelse. */
export function Kitchen() {
  const router = useRouter();
  const { household } = useHousehold();
  const date = today();
  const { plan, dishes, persons, loading } = useMealPlan(mondayOf(date));
  const reminder = useReminders();
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const loadPantry = useCallback(() => {
    if (household) fetchPantry(household.id).then(setPantry).catch(() => {});
  }, [household]);
  useFocusEffect(loadPantry);
  const first = useFirst(pantry, date);
  const dinner = shortTime(household?.dinner_time ?? '17:30');

  const tonight = plan?.days.find((d) => d.date === date);
  const dish = tonight?.dishId ? dishes.get(tonight.dishId) : undefined;
  const eaters = persons.filter((p) => tonight?.eaters.includes(p.id));

  return (
    <Screen tabs>
      <TabHeader title="Køkken" universe="kokken" />

      {loading ? (
        <Ring label="Henter dagens ret" />
      ) : dish && tonight ? (
        <ThemedView type="card" style={[styles.card, styles.clip]}>
          <View style={styles.band}>
            <PlateBand dish={dish.name} />
          </View>
          <ThemedText type="cap" themeColor="textSecondary">
            Dagens ret
          </ThemedText>
          <ThemedText type="title">{dish.name}</ThemedText>
          {eaters.length > 0 && (
            <ThemedText type="sub" themeColor="textSecondary">
              Til {names(eaters)}
            </ThemedText>
          )}

          <View style={styles.timeline} accessibilityRole="list">
            <TimeRow time={startTime(dinner, dish.effort)} label="Gå i gang" />
            <TimeRow time={dinner} label="Maden er klar" />
          </View>
          <ThemedText type="foot" themeColor="textSecondary">
            Regn med {COOK_MINUTES[dish.effort]} minutter til en {dish.effort === 'hurtig' ? 'hurtig' : dish.effort === 'lang' ? 'lang' : 'almindelig'} ret.
          </ThemedText>
          {dish.note ? <ThemedText type="sub">{dish.note}</ThemedText> : null}

          {dish.recipe_url && (
            <Button
              title="Se opskriften"
              accessibilityHint="Åbner opskriften i browseren"
              onPress={() => WebBrowser.openBrowserAsync(dish.recipe_url!)}
            />
          )}
        </ThemedView>
      ) : (
        <ThemedView type="card" style={styles.card}>
          <ThemedText type="title">{tonight ? 'Ingen aftensmad i dag' : 'Ugens plan mangler'}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {tonight
              ? 'Ingen spiser hjemme i aften ifølge planen.'
              : 'Lav ugens plan, så står dagens ret og tidsplanen her.'}
          </ThemedText>
          {!tonight && <Button title="Lav ugens plan" onPress={() => router.navigate('/plan')} />}
        </ThemedView>
      )}

      {dish && tonight && <RecipeCard key={dish.id} dishId={dish.id} dishName={dish.name} />}

      <ThemedView type="card" style={styles.card}>
        <ThemedText type="head">Brug først</ThemedText>
        {first.length > 0 ? (
          first.slice(0, 5).map((item) => (
            <ThemedText key={item.id}>
              {item.name}: {expiryLabel(item, date).toLowerCase()}
            </ThemedText>
          ))
        ) : (
          <ThemedText themeColor="textSecondary">
            {pantry.length > 0
              ? 'Intet i lageret skal bruges de næste dage.'
              : 'Skriv, hvad I har i huset, så minder Madro jer om det, der skal bruges.'}
          </ThemedText>
        )}
        <Button title="Se lageret" variant="secondary" onPress={() => router.navigate('/lager')} />
      </ThemedView>

      <ListGroup>
        <ListRow
          title="Spisetid og påmindelse"
          value={`Kl. ${clock(dinner)} · ${reminder.on ? 'Påmindelse til' : 'Ingen påmindelse'}`}
          onPress={() => router.push('/spisetid')}
        />
      </ListGroup>
    </Screen>
  );
}

function TimeRow({ time, label }: { time: string; label: string }) {
  return (
    <View style={styles.timeRow} accessibilityRole="text" accessibilityLabel={`${label} kl. ${clock(time)}`}>
      <ThemedText type="head" style={styles.time}>
        {clock(time)}
      </ThemedText>
      <ThemedText>{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  clip: {
    overflow: 'hidden',
  },
  band: {
    marginTop: -Spacing.four,
    marginHorizontal: -Spacing.four,
    marginBottom: Spacing.two,
  },
  timeline: {
    gap: Spacing.two,
    marginVertical: Spacing.two,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.three,
  },
  time: {
    minWidth: 56,
    fontVariant: ['tabular-nums'],
  },
});
