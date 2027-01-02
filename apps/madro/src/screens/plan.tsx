import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Columns } from '@/components/columns';
import { dayFacts, MealDay } from '@/components/meal-day';
import { useTheme } from '@/hooks/use-theme';
import { WeekStrip } from '@/components/week-strip';
import { Ring } from '@/components/brand/ring';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { kroner } from '@/economy/budget';
import { useMealPlan } from '@/hooks/use-meal-plan';
import { today, type CatalogDish, type FamilyMember, type WeekPlan } from '@/lib/meal-plan';
import { addDays, cooksForLeftovers, mondayOf, type Offer, type PantryFood, type Wish } from '@/planner/engine';
import { mainReason, names, WEEKDAYS, WEEKDAYS_SHORT } from '@/planner/texts';
import { ListGroup, ListRow } from '@/components/list-row';
import { useHousehold } from '@/providers/household';
import { CalendarSync } from '@/screens/calendar-sync';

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
  const { persons, dishes, plan, loading, saving, error, budget, offers, pantry, wishes, cost, makePlan, agree, restore } =
    useMealPlan(weekStart);
  const date = today();
  // En ny plan for en uge, der allerede har en, skal bekræftes, og kan fortrydes bagefter.
  const [confirming, setConfirming] = useState(false);
  const [undo, setUndo] = useState<WeekPlan | null>(null);
  const futureDays = plan?.days.filter((d) => d.date >= date && d.dishId).length ?? 0;

  // Dagen under ugestriben. I dag, hvis den er i ugen, ellers ugens første dag.
  const [picked, setPicked] = useState<string | null>(null);
  const selected =
    plan?.days.find((d) => d.date === picked)?.date ??
    plan?.days.find((d) => d.date === date)?.date ??
    plan?.days[0]?.date ??
    date;
  const selectedDay = plan?.days.find((d) => d.date === selected);

  // Når familien siger ja til ugen, sættes tallerkenerne på bordet. Ikke når en uge,
  // der allerede var aftalt, bliver hentet.
  const [settled, setSettled] = useState(0);
  const agreedBefore = useRef<{ week: string; agreed: boolean } | null>(null);
  useEffect(() => {
    if (!plan) return;
    const agreed = !!plan.agreedAt;
    const before = agreedBefore.current;
    if (before && before.week === weekStart && !before.agreed && agreed) setSettled((n) => n + 1);
    agreedBefore.current = { week: weekStart, agreed };
  }, [plan, weekStart]);

  function changeWeek(week: string) {
    setWeekStart(week);
    setPicked(null);
    setConfirming(false);
    setUndo(null);
  }

  async function remake() {
    const previous = plan;
    setConfirming(false);
    await makePlan(busyDays);
    if (previous) setUndo(previous);
  }
  // Ændrede travle dage gælder kun den uge, de er valgt i. Ellers vises den gemte plans dage.
  const [draft, setDraft] = useState<{ week: string; days: number[] } | null>(null);
  const busyDays = draft?.week === weekStart ? draft.days : (plan?.busyDays ?? []);
  const setBusyDays = (days: number[]) => setDraft({ week: weekStart, days });
  const canEdit = household?.role === 'owner' || household?.role === 'adult';

  const busyChanged =
    !!plan && [...busyDays].sort((a, b) => a - b).join() !== [...plan.busyDays].sort((a, b) => a - b).join();

  const settings = canEdit && (
    <ThemedView type="card" style={styles.card}>
      <ThemedText type="head" accessibilityRole="header">
        Det planen bygger på
      </ThemedText>
      <View style={styles.row}>
        <View style={styles.grow}>
          <ThemedText type="sub" themeColor="textSecondary">
            Hvem spiser med
          </ThemedText>
          <ThemedText>{names(persons)}</ThemedText>
        </View>
        <Button title="Ret" accessibilityLabel="Ret hvem der spiser med" variant="secondary" onPress={() => router.push('/husstand')} />
      </View>

      <View style={styles.row}>
        <View style={styles.grow}>
          <ThemedText type="sub" themeColor="textSecondary">
            Tilbud i ugen
          </ThemedText>
          <ThemedText>
            {offers.length === 0 ? 'Ingen endnu' : offers.length === 1 ? '1 tilbud' : `${offers.length} tilbud`}
          </ThemedText>
        </View>
        <Button
          title={offers.length === 0 ? 'Tilføj tilbud' : 'Se tilbud'}
          variant="secondary"
          onPress={() => router.push('/tilbud')}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.grow}>
          <ThemedText type="sub" themeColor="textSecondary">
            Køleskab og lager
          </ThemedText>
          <ThemedText>
            {pantry.length === 0
              ? 'Intet skrevet ind'
              : `${pantry.length} ${pantry.length === 1 ? 'vare' : 'varer'}. Det, der snart skal spises, kommer i planen.`}
          </ThemedText>
        </View>
        <Button
          title={pantry.length === 0 ? 'Skriv ind' : 'Se lager'}
          accessibilityLabel={pantry.length === 0 ? 'Skriv, hvad I har i køleskabet' : 'Se lageret'}
          variant="secondary"
          onPress={() => router.push('/lager')}
        />
      </View>

      <View>
        <ThemedText type="sub" themeColor="textSecondary">
          Hvilke dage har I travlt?
        </ThemedText>
        <ThemedText type="foot" themeColor="textSecondary">
          Travle dage får hurtige retter. Tryk dagene, eller hent dem fra jeres kalender.
        </ThemedText>
      </View>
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
      <CalendarSync weekStart={weekStart} onBusyDays={setBusyDays} />

      {!plan ? (
        <Button title="Lav et forslag til ugen" onPress={() => makePlan(busyDays)} loading={saving} />
      ) : (
        !confirming && (
          <Button
            title={busyChanged ? 'Lav et nyt forslag med de nye dage' : 'Lav et helt nyt forslag'}
            variant="secondary"
            onPress={() => (futureDays > 0 ? setConfirming(true) : remake())}
            disabled={saving}
          />
        )
      )}
      {plan && confirming && (
        <View style={styles.confirm} accessibilityLiveRegion="polite">
          <ThemedText>
            {futureDays === 1 ? 'Den ene dag, der er tilbage,' : `De ${futureDays} dage, der er tilbage,`} får nye
            retter{plan.agreedAt ? ', og ugen skal aftales igen' : ''}. Dage, der er gået, bliver som de er.
          </ThemedText>
          <View style={styles.row}>
            <Button
              title="Behold planen"
              variant="secondary"
              onPress={() => setConfirming(false)}
              style={styles.grow}
            />
            <Button title="Lav nyt forslag" variant="secondary" onPress={remake} style={styles.grow} />
          </View>
        </View>
      )}
      {plan && undo && !saving && (
        <View style={styles.undo} accessibilityLiveRegion="polite">
          <ThemedText style={styles.grow}>Ugen har fået et nyt forslag.</ThemedText>
          <Button
            title="Fortryd"
            variant="secondary"
            onPress={async () => {
              const previous = undo;
              setUndo(null);
              await restore(previous);
            }}
          />
        </View>
      )}
    </ThemedView>
  );

  return (
    <Screen tabs wide={!!plan}>
      <TabHeader title="Plan" universe="plan" />

      <ChipRow>
        <Chip label="Denne uge" selected={weekStart === thisWeek} onPress={() => changeWeek(thisWeek)} />
        <Chip label="Næste uge" selected={weekStart !== thisWeek} onPress={() => changeWeek(addDays(thisWeek, 7))} />
      </ChipRow>

      {loading ? (
        <Ring label="Henter planen" />
      ) : (
        <>
          <ListGroup>
            <ListRow
              title="Familiens ønsker"
              value={
                wishes.length === 0
                  ? 'Ingen har ønsket noget endnu'
                  : `${wishes.length} ${wishes.length === 1 ? 'ret' : 'retter'} fra ${names(persons.filter((p) => wishes.some((w) => w.personId === p.id)))}`
              }
              accessibilityHint="Hver kan ønske tre retter til ugen"
              onPress={() => router.push({ pathname: '/oensker', params: { uge: weekStart } })}
            />
            <ListRow
              title="Favoritter"
              value="Familiens, dine og børnenes"
              onPress={() => router.push('/favoritter')}
            />
          </ListGroup>

          {!plan && settings}
          {!plan && !canEdit && (
            <ThemedText themeColor="textSecondary">Der er ikke lavet et forslag til ugen endnu.</ThemedText>
          )}

          <Columns
            start={
              <>
                {plan && (
                  <WeekStrip
                    days={plan.days}
                    dishes={dishes}
                    selected={selected}
                    today={date}
                    onSelect={setPicked}
                    settle={settled}
                  />
                )}

                {selectedDay && (
                  <MealDay
                    key={selectedDay.date}
                    label={
                      selectedDay.date === date
                        ? `I dag · ${dateLabel(selectedDay.date, selectedDay.weekday)}`
                        : dateLabel(selectedDay.date, selectedDay.weekday)
                    }
                    highlight={selectedDay.date === date}
                    past={selectedDay.date < date}
                    day={selectedDay}
                    dish={selectedDay.dishId ? dishes.get(selectedDay.dishId) : undefined}
                    persons={persons}
                    onSwap={
                      canEdit
                        ? () =>
                            router.push({
                              pathname: '/byt-ret',
                              params: { uge: weekStart, dag: selectedDay.date },
                            })
                        : undefined
                    }
                    art="plate"
                    double={cooksForLeftovers(plan!.days, selectedDay.date)}
                    offers={offers}
                    pantry={pantry}
                    wishes={wishes}
                  />
                )}
              </>
            }
            end={
              <>
                {plan && (
                  <WeekOverview
                    plan={plan}
                    dishes={dishes}
                    persons={persons}
                    offers={offers}
                    pantry={pantry}
                    wishes={wishes}
                    today={date}
                    selected={selected}
                    onSelect={setPicked}
                  />
                )}

                {plan && <Agreement plan={plan} persons={persons} canEdit={canEdit} saving={saving} onAgree={agree} />}

                {plan && cost !== null && (
                  <PlanPrice cost={cost} budget={budget} onSetBudget={canEdit ? () => router.push('/budget') : undefined} />
                )}

                {plan && settings}
              </>
            }
          />
        </>
      )}

      {error && <Notice>{error}</Notice>}
    </Screen>
  );
}

/**
 * Hele ugen på én gang: hver dag med retten og den ene grund til, at den er valgt.
 * Så kan familien se, hvad planen har brugt af tilbud, lager, ønsker og travle dage,
 * før de siger ja. Et tryk på en dag viser den ovenfor, hvor den kan byttes.
 */
function WeekOverview({
  plan,
  dishes,
  persons,
  offers,
  pantry,
  wishes,
  today: date,
  selected,
  onSelect,
}: {
  plan: WeekPlan;
  dishes: Map<string, CatalogDish>;
  persons: FamilyMember[];
  offers: Offer[];
  pantry: PantryFood[];
  wishes: Wish[];
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  const theme = useTheme();
  const count = (code: string) => plan.days.filter((d) => d.dishId && mainReason(d.reasons) === code).length;
  const summary = [
    [count('tilbud'), 'tilbud'],
    [count('brug_foerst'), 'lageret'],
    [count('oenske'), 'ønsker'],
    [count('travl_dag'), 'travle dage'],
    [count('rester'), 'rester'],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, what]) => `${n} ${n === 1 ? 'dag' : 'dage'} fra ${what}`);

  return (
    <ThemedView type="card" style={styles.card}>
      <View>
        <ThemedText type="head" accessibilityRole="header">
          Sådan er ugen valgt
        </ThemedText>
        <ThemedText type="sub" themeColor="textSecondary">
          {summary.length > 0
            ? `${summary.join(', ')}. Tryk på en dag for at bytte den.`
            : 'Hver dag står med grunden til retten. Tryk på en dag for at bytte den.'}
        </ThemedText>
      </View>
      <View role="list">
        {plan.days.map((day) => {
          const dish = day.dishId ? dishes.get(day.dishId) : undefined;
          const facts = dayFacts(day, dish, persons, offers, pantry, wishes);
          // En dag uden ret har navnet "Ingen aftensmad hjemme", så grunden gentages ikke.
          const reason = dish ? facts.reason : null;
          const name = dish?.name ?? (day.dishId ? 'Retten findes ikke længere' : 'Ingen aftensmad hjemme');
          const isSelected = day.date === selected;
          return (
            <View key={day.date} role="listitem">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${WEEKDAYS[day.weekday - 1]}${day.date === date ? ', i dag' : ''}: ${name}${reason ? `. ${reason}` : ''}`}
                onPress={() => onSelect(day.date)}
                style={({ pressed }) => [
                  styles.overviewRow,
                  { borderColor: theme.line },
                  (pressed || isSelected) && { backgroundColor: theme.surface },
                ]}>
                <ThemedText type="head" style={styles.overviewDay}>
                  {WEEKDAYS_SHORT[day.weekday - 1]}
                </ThemedText>
                <View style={styles.grow}>
                  <ThemedText numberOfLines={2}>{name}</ThemedText>
                  {reason ? (
                    <ThemedText type="foot" themeColor="textSecondary">
                      {reason}
                    </ThemedText>
                  ) : null}
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </ThemedView>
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
        Ugen er klar{who ? `. ${who} sagde ja ${day}/${month}` : ''}. I kan stadig bytte en dag.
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

/** Ugens anslåede pris for aftensmaden, set mod budgettet. */
function PlanPrice({ cost, budget, onSetBudget }: { cost: number; budget: number | null; onSetBudget?: () => void }) {
  const over = budget !== null && cost > budget;
  return (
    <View style={styles.price} accessibilityLiveRegion="polite">
      <ThemedText themeColor={over ? 'bad' : 'text'}>
        {budget === null
          ? `Ugens aftensmad koster ca. ${kroner(cost)}`
          : over
            ? `Ugens aftensmad koster ca. ${kroner(cost)}. Det er ${kroner(cost - budget)} over budgettet på ${kroner(budget)}.`
            : `Ugens aftensmad koster ca. ${kroner(cost)} af ${kroner(budget)}`}
      </ThemedText>
      <ThemedText type="foot" themeColor="textSecondary">
        {budget === null
          ? 'Et skøn ud fra retternes kød og fisk. Med et madbudget holder planen sig til det.'
          : over
            ? 'Lav planen igen med billigere retter, der passer til jeres hensyn.'
            : 'Et skøn ud fra retternes kød og fisk og halvdelen af det, der er tilbage af madbudgettet.'}
      </ThemedText>
      {budget === null && onSetBudget && <Button title="Sæt madbudget" variant="secondary" onPress={onSetBudget} />}
    </View>
  );
}

const styles = StyleSheet.create({
  price: {
    gap: Spacing.one,
  },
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
  confirm: {
    gap: Spacing.three,
  },
  // Fortryd står ved knappen, man lige har trykket på, ikke øverst på skærmen.
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.small,
    minHeight: 48,
  },
  overviewDay: {
    minWidth: 28,
  },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
