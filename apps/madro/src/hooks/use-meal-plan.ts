import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { weeklyDinnerBudget } from '@/economy/budget';
import { fetchReceipts, spendLines } from '@/lib/economy';
import { errorText } from '@/lib/errors';
import { fetchRatings } from '@/lib/household';
import { refreshStaleFlyers } from '@/lib/flyers';
import { fetchOffers } from '@/lib/offers';
import { fetchPantry } from '@/lib/pantry';
import { fetchWishes, setWish } from '@/lib/wishes';
import type { PantryItem } from '@/pantry/pantry';
import {
  agreeWeekPlan,
  fetchDishes,
  fetchPersons,
  fetchRecentDishIds,
  fetchWeekPlan,
  saveWeekPlan,
  today,
  type CatalogDish,
  type FamilyMember,
  type WeekPlan,
} from '@/lib/meal-plan';
import {
  addDays,
  chooseDish,
  clearDay,
  leftoversDay,
  planCost,
  planWeek,
  swapDay,
  swapOptions,
  type Offer,
  type PlanInput,
  type Rating,
  type SwapOption,
  type Wish,
} from '@/planner/engine';
import { useHousehold } from '@/providers/household';
import { useSession } from '@/providers/session';

type MealPlanState = {
  persons: FamilyMember[];
  dishes: Map<string, CatalogDish>;
  plan: WeekPlan | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  /** Kroner til ugens aftensmad ud fra madbudgettet. Null uden budget. */
  budget: number | null;
  /** Tilbud, der gælder en dag i ugen. */
  offers: Offer[];
  /** Det, der er i huset. Planen bruger det, der snart skal spises. */
  pantry: PantryItem[];
  /** Familiens ønsker til ugen. */
  wishes: Wish[];
  /** Ønsker eller fjerner et ønske. Returnerer en fejltekst eller null. */
  toggleWish: (personId: string, dishId: string) => Promise<string | null>;
  /** Anslået pris for ugens aftensmad. Null uden plan. */
  cost: number | null;
  /** Laver og gemmer en ny plan for ugen. Den er et forslag, til familien siger ja. */
  makePlan: (busyDays: number[]) => Promise<void>;
  /** Bytter retten på én dag til motorens næste forslag og gemmer planen. */
  swap: (date: string) => Promise<void>;
  /** Forslag til en anden ret på én dag. round giver en ny runde. */
  options: (date: string, round?: number) => SwapOption[];
  /** Sætter en ret, familien selv har valgt, på én dag. Returnerer true, når den er gemt. */
  choose: (date: string, dishId: string) => Promise<boolean>;
  /** Rester fra dagen før på én dag. Returnerer true, når det er gemt. */
  leftovers: (date: string) => Promise<boolean>;
  /** Ingen aftensmad hjemme på én dag, fx fordi I spiser ude. Returnerer true, når det er gemt. */
  eatOut: (date: string) => Promise<boolean>;
  /** Henter planen igen, fx efter en fejl. */
  reload: () => void;
  /** "Det gør vi": ugen er aftalt. */
  agree: () => Promise<void>;
  /** Lægger en tidligere plan tilbage (fortryd). */
  restore: (previous: WeekPlan) => Promise<void>;
};

/** Ugens plan for husstanden. Hentes igen, hver gang skærmen kommer i fokus. */
export function useMealPlan(weekStart: string): MealPlanState {
  const { household } = useHousehold();
  const householdId = household?.id;
  const userId = useSession().session?.user.id;
  const [persons, setPersons] = useState<FamilyMember[]>([]);
  const [dishes, setDishes] = useState<Map<string, CatalogDish>>(new Map());
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const swaps = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useFocusEffect(
    useCallback(() => {
      if (!householdId) return;
      let current = true;
      setLoading(true);
      Promise.all([
        fetchPersons(householdId),
        fetchDishes(),
        fetchWeekPlan(householdId, weekStart),
        fetchRecentDishIds(householdId, weekStart),
        // Uden tomler laves planen stadig, så en fejl her stopper ikke resten.
        fetchRatings(householdId).catch(() => []),
        // Uden budget er kvitteringerne ligegyldige for planen. Fejler de, laves planen uden budget.
        household?.food_budget == null ? Promise.resolve([]) : fetchReceipts(householdId).catch(() => null),
        // Uden tilbud laves planen bare uden.
        fetchOffers(weekStart, addDays(weekStart, 6)).catch(() => []),
        // Uden lageret laves planen bare uden "brug først".
        fetchPantry(householdId).catch(() => []),
        // Uden ønsker laves planen bare uden.
        fetchWishes(householdId, weekStart).catch(() => []),
      ])
        .then(([p, d, w, r, t, receipts, o, pa, wi]) => {
          if (!current) return;
          setPersons(p);
          setDishes(new Map(d.map((dish) => [dish.id, dish])));
          setPlan(w);
          setRecent(r);
          setRatings(t);
          setOffers(o);
          setPantry(pa);
          setWishes(wi);
          setBudget(
            receipts === null
              ? null
              : weeklyDinnerBudget({
                  budget: household?.food_budget ?? null,
                  payday: household?.payday ?? 1,
                  lines: spendLines(receipts),
                  today: today(),
                  weekStart,
                }),
          );
          setError(null);
        })
        .catch((e) => current && setError(errorText(e)))
        .finally(() => current && setLoading(false));
      // Ugens aviser læses af sig selv, når de er over tre dage gamle. Kommer der nye
      // tilbud, hentes de, så den næste plan bruger dem. En fejl her stopper ikke planen.
      if (household?.role === 'owner' || household?.role === 'adult') {
        refreshStaleFlyers(householdId)
          .then((count) => (count > 0 ? fetchOffers(weekStart, addDays(weekStart, 6)) : null))
          .then((o) => current && o && setOffers(o))
          .catch(() => {});
      }
      return () => {
        current = false;
      };
      // attempt henter planen igen, når familien trykker "Prøv igen".
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [householdId, weekStart, household?.food_budget, household?.payday, household?.role, attempt]),
  );

  const input = useCallback(
    (busyDays: number[], seed: string): PlanInput => ({
      weekStart,
      dishes: [...dishes.values()],
      persons,
      busyDays,
      recentDishIds: recent,
      ratings,
      weeklyBudget: budget,
      offers,
      pantry,
      wishes,
      seed,
    }),
    [weekStart, dishes, persons, recent, ratings, budget, offers, pantry, wishes],
  );

  const save = useCallback(
    async (next: WeekPlan, proposal: boolean): Promise<boolean> => {
      if (!householdId) return false;
      const previous = plan;
      setPlan(next);
      setSaving(true);
      setError(null);
      try {
        await saveWeekPlan(householdId, next, proposal);
        return true;
      } catch (e) {
        setPlan(previous);
        setError(errorText(e));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [householdId, plan],
  );

  const makePlan = useCallback(
    async (busyDays: number[]) => {
      // Første plan for en uge er altid den samme. En ny plan for samme uge giver nye forslag.
      const seed = plan ? `${householdId}|${weekStart}|${Date.now()}` : `${householdId}|${weekStart}`;
      // Dage, der er gået, ændres ikke af en ny plan. Det, I har spist, er spist.
      const date = today();
      // Retterne fra de dage, der bliver, må ikke komme igen senere på ugen.
      const kept = plan ? plan.days.filter((d) => d.date < date && d.dishId).map((d) => d.dishId!) : [];
      const base = input(busyDays, seed);
      const fresh = planWeek({
        ...base,
        recentDishIds: [...(base.recentDishIds ?? []), ...kept],
      });
      const days = plan ? fresh.map((d, i) => (d.date < date ? plan.days[i] : d)) : fresh;
      await save({ weekStart, busyDays, days, agreedAt: null, agreedBy: null }, true);
    },
    [householdId, weekStart, plan, input, save],
  );

  const swap = useCallback(
    async (date: string) => {
      if (!plan) return;
      swaps.current += 1;
      const seed = `${householdId}|${weekStart}|${Date.now()}`;
      await save(
        {
          ...plan,
          days: swapDay(input(plan.busyDays, seed), plan.days, date, swaps.current),
        },
        false,
      );
    },
    [householdId, weekStart, plan, input, save],
  );

  // Forslagene er de samme, hver gang skærmen åbnes for samme dag og runde.
  const options = useCallback(
    (date: string, round = 0) =>
      plan ? swapOptions(input(plan.busyDays, `${householdId}|${weekStart}`), plan.days, date, 3, round) : [],
    [householdId, weekStart, plan, input],
  );

  const choose = useCallback(
    async (date: string, dishId: string) => {
      if (!plan) return false;
      const days = chooseDish(input(plan.busyDays, weekStart), plan.days, date, dishId);
      return save({ ...plan, days }, false);
    },
    [weekStart, plan, input, save],
  );

  const leftovers = useCallback(
    async (date: string) => {
      if (!plan) return false;
      return save({ ...plan, days: leftoversDay(input(plan.busyDays, weekStart), plan.days, date) }, false);
    },
    [weekStart, plan, input, save],
  );

  const eatOut = useCallback(
    async (date: string) => {
      if (!plan) return false;
      return save({ ...plan, days: clearDay(plan.days, date) }, false);
    },
    [plan, save],
  );

  const agree = useCallback(async () => {
    if (!householdId || !plan) return;
    const previous = plan;
    setPlan({
      ...plan,
      agreedAt: new Date().toISOString(),
      agreedBy: userId ?? null,
    });
    setSaving(true);
    setError(null);
    try {
      await agreeWeekPlan(householdId, weekStart);
    } catch (e) {
      setPlan(previous);
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }, [householdId, userId, weekStart, plan]);

  /** Lægger en tidligere plan tilbage, fx efter fortryd. En aftalt uge aftales igen. */
  const restore = useCallback(
    async (previous: WeekPlan) => {
      if (!householdId) return;
      const ok = await save({ ...previous, agreedAt: null, agreedBy: null }, true);
      if (ok && previous.agreedAt) {
        try {
          await agreeWeekPlan(householdId, weekStart);
          setPlan(previous);
        } catch (e) {
          setError(errorText(e));
        }
      }
    },
    [householdId, weekStart, save],
  );

  const toggleWish = useCallback(
    async (personId: string, dishId: string): Promise<string | null> => {
      if (!householdId) return null;
      const on = !wishes.some((w) => w.personId === personId && w.dishId === dishId);
      const before = wishes;
      setWishes(on ? [...wishes, { personId, dishId }] : wishes.filter((w) => !(w.personId === personId && w.dishId === dishId)));
      try {
        await setWish(householdId, weekStart, personId, dishId, on);
        return null;
      } catch (e) {
        setWishes(before);
        return errorText(e);
      }
    },
    [householdId, weekStart, wishes],
  );

  const cost = plan && dishes.size > 0 ? planCost(input(plan.busyDays, ''), plan.days).total : null;

  return {
    persons,
    dishes,
    plan,
    loading,
    saving,
    error,
    budget,
    offers,
    pantry,
    wishes,
    toggleWish,
    cost,
    makePlan,
    swap,
    options,
    choose,
    leftovers,
    eatOut,
    reload,
    agree,
    restore,
  };
}
