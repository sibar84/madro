import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Plate } from '@/components/brand/snit';
import { Button } from '@/components/button';
import { ListGroup, ListRow } from '@/components/list-row';
import { Ring } from '@/components/brand/ring';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { TabHeader } from '@/components/tab-header';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Radius, Spacing, TextSize } from '@/constants/theme';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { useReminders } from '@/hooks/use-reminders';
import { today } from '@/lib/meal-plan';
import { clock, COOK_MINUTES, shortTime, startTime } from '@/kitchen/timing';
import { dishFit, mondayOf, pantryFor } from '@/planner/engine';
import { RecipeCard } from '@/screens/recipe-card';
import { names } from '@/planner/texts';
import { fetchPantry } from '@/lib/pantry';
import { daysLeft, expiryLabel, useFirst, type PantryItem } from '@/pantry/pantry';
import { useTheme } from '@/hooks/use-theme';
import { useHousehold } from '@/providers/household';

/** Dagens ret med tidsplan. Spisetid og påmindelse rettes under Spisetid og påmindelse. */
export function Kitchen() {
  const router = useRouter();
  const { household } = useHousehold();
  const date = today();
  const { plan, dishes, persons, loading, saving, choose } = useMealPlan(mondayOf(date));
  const canEdit = household?.role === 'owner' || household?.role === 'adult';
  const [chosen, setChosen] = useState<string | null>(null);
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

  // Bruger aftenens ret ikke det, der skal spises, foreslås en ret, der gør, og som alle ved bordet kan spise.
  const tonightUses = dish ? pantryFor(dish, first, date) : [];
  const idea =
    canEdit && tonight && eaters.length > 0 && first.length > 0 && tonightUses.length === 0
      ? [...dishes.values()]
          .filter((d) => dishFit(d, eaters).allergic.length === 0)
          .map((d) => ({ dish: d, uses: pantryFor(d, first, date) }))
          .filter((x) => x.uses.length > 0)
          .sort((a, b) => b.uses.length - a.uses.length || a.dish.name.localeCompare(b.dish.name))[0]
      : undefined;

  async function applyIdea() {
    if (!idea) return;
    if (await choose(date, idea.dish.id)) setChosen(idea.dish.name);
  }

  return (
    <Screen tabs>
      <TabHeader title="Køkken" universe="kokken" />

      <View style={styles.section}>
        <View style={styles.heading}>
          <ThemedText type="title">Brug først</ThemedText>
          {first.length > 0 && (
            <ThemedText type="sub" themeColor="textSecondary">
              {first.length === 1 ? 'Én ting skal spises snart' : `${first.length} ting skal spises snart`}
            </ThemedText>
          )}
        </View>
        {first.length > 0 ? (
          <View style={styles.shelf}>
            {first.slice(0, 6).map((item) => (
              <UseFirst key={item.id} item={item} date={date} />
            ))}
          </View>
        ) : (
          <ThemedText themeColor="textSecondary">
            {pantry.length > 0
              ? 'Intet i køleskabet skal bruges de næste dage.'
              : 'Skriv, hvad I har i køleskabet, så minder Madro jer om det, der skal bruges, før det bliver for gammelt.'}
          </ThemedText>
        )}
        {idea && (
          <ThemedView type="card" style={[styles.card, styles.dishRow]}>
            <Plate dish={idea.dish.name} size={56} />
            <View style={styles.grow}>
              <ThemedText type="cap" themeColor="textSecondary">
                Forslag til i aften
              </ThemedText>
              <ThemedText type="head">{idea.dish.name}</ThemedText>
              <ThemedText type="sub" themeColor="textSecondary">
                Bruger {idea.uses.map((u) => u.name.toLowerCase()).join(' og ')}
              </ThemedText>
              <Button
                title="Lav den i aften"
                variant="secondary"
                onPress={applyIdea}
                loading={saving}
                accessibilityHint={`Bytter aftenens ret${dish ? `, ${dish.name},` : ''} ud med ${idea.dish.name}`}
              />
            </View>
          </ThemedView>
        )}
        {chosen && (
          <ThemedText type="sub" accessibilityLiveRegion="polite">
            {chosen} er sat på i aften.
          </ThemedText>
        )}
        <Button title={pantry.length > 0 ? 'Se alt i huset' : 'Skriv, hvad I har'} variant="secondary" onPress={() => router.navigate('/lager')} />
      </View>

      {loading ? (
        <Ring label="Henter dagens ret" />
      ) : dish && tonight ? (
        <ThemedView type="card" style={[styles.card, styles.clip]}>
          <View style={styles.dishRow}>
            <Plate dish={dish.name} size={72} />
            <View style={styles.grow}>
              <ThemedText type="cap" themeColor="textSecondary">
                I aften
              </ThemedText>
              <ThemedText type="title">{dish.name}</ThemedText>
              {eaters.length > 0 && (
                <ThemedText type="sub" themeColor="textSecondary">
                  Til {names(eaters)}
                </ThemedText>
              )}
            </View>
          </View>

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
        <EmptyState
          title={tonight ? 'Ingen aftensmad i dag' : 'Ugens plan mangler'}
          body={
            tonight
              ? 'Ingen spiser hjemme i aften ifølge planen.'
              : 'Lav ugens plan, så står dagens ret og tidsplanen her.'
          }
          action={tonight ? undefined : { title: 'Lav ugens plan', onPress: () => router.navigate('/plan') }}
        />
      )}

      {dish && tonight && <RecipeCard key={dish.id} dishId={dish.id} dishName={dish.name} />}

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

/** En vare i køleskabet som en prik med dage tilbage, tydeligst når den skal bruges i dag. */
function UseFirst({ item, date }: { item: PantryItem; date: string }) {
  const theme = useTheme();
  const left = daysLeft(item, date) ?? 0;
  const urgent = left <= 0;
  return (
    <View style={styles.food} accessibilityLabel={`${item.name}: ${expiryLabel(item, date).toLowerCase()}`}>
      <View
        style={[
          styles.dot,
          { borderColor: theme.text, backgroundColor: urgent ? theme.text : 'transparent' },
        ]}>
        {/* Dagene står stort i Bricolage som en nedtælling. I dag er det ordet, ikke et nul. */}
        {urgent ? (
          <ThemedText type="head" style={[styles.dotWord, { color: theme.background }]}>
            {left < 0 ? 'Nu' : 'I dag'}
          </ThemedText>
        ) : (
          <>
            <ThemedText type="title" style={styles.dotNumber}>
              {left}
            </ThemedText>
            <ThemedText type="foot" themeColor="textSecondary" style={styles.dotUnit}>
              {left === 1 ? 'dag' : 'dage'}
            </ThemedText>
          </>
        )}
      </View>
      <ThemedText type="sub" numberOfLines={2} style={styles.foodName}>
        {item.name}
      </ThemedText>
      {left < 0 && (
        <ThemedText type="foot" themeColor="bad" style={styles.foodName}>
          {expiryLabel(item, date)}
        </ThemedText>
      )}
    </View>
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
  section: {
    gap: Spacing.two,
  },
  shelf: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  food: {
    width: 96,
    alignItems: 'center',
    gap: Spacing.one,
  },
  heading: {
    gap: Spacing.half,
  },
  dot: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNumber: {
    fontSize: TextSize.large,
    lineHeight: TextSize.large,
    fontVariant: ['tabular-nums'],
  },
  dotUnit: {
    marginTop: -Spacing.half,
  },
  dotWord: {
    fontFamily: Fonts.display,
    fontWeight: 700,
  },
  foodName: {
    textAlign: 'center',
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  grow: {
    flex: 1,
    gap: 2,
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
