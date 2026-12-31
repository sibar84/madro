import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { weeklyDinnerBudget } from '@/economy/budget';
import { fetchReceipts, spendLines } from '@/lib/economy';
import { errorText } from '@/lib/errors';
import { fetchOffers } from '@/lib/offers';
import {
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
import { addDays, planCost, planWeek, swapDay, type Offer, type PlanInput } from '@/planner/engine';
import { useHousehold } from '@/providers/household';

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
  /** Anslået pris for ugens aftensmad. Null uden plan. */
  cost: number | null;
  /** Laver og gemmer en ny plan for ugen. */
  makePlan: (busyDays: number[]) => Promise<void>;
  /** Bytter retten på én dag og gemmer planen. */
  swap: (date: string) => Promise<void>;
};

/** Ugens plan for husstanden. Hentes igen, hver gang skærmen kommer i fokus. */
export function useMealPlan(weekStart: string): MealPlanState {
  const { household } = useHousehold();
  const householdId = household?.id;
  const [persons, setPersons] = useState<FamilyMember[]>([]);
  const [dishes, setDishes] = useState<Map<string, CatalogDish>>(new Map());
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const swaps = useRef(0);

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
        // Uden budget er kvitteringerne ligegyldige for planen. Fejler de, laves planen uden budget.
        household?.food_budget == null ? Promise.resolve([]) : fetchReceipts(householdId).catch(() => null),
        // Uden tilbud laves planen bare uden.
        fetchOffers(weekStart, addDays(weekStart, 6)).catch(() => []),
      ])
        .then(([p, d, w, r, receipts, o]) => {
          if (!current) return;
          setPersons(p);
          setDishes(new Map(d.map((dish) => [dish.id, dish])));
          setPlan(w);
          setRecent(r);
          setOffers(o);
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
      return () => {
        current = false;
      };
    }, [householdId, weekStart, household?.food_budget, household?.payday]),
  );

  const input = useCallback(
    (busyDays: number[], seed: string): PlanInput => ({
      weekStart,
      dishes: [...dishes.values()],
      persons,
      busyDays,
      recentDishIds: recent,
      weeklyBudget: budget,
      offers,
      seed,
    }),
    [weekStart, dishes, persons, recent, budget, offers],
  );

  const save = useCallback(
    async (next: WeekPlan) => {
      if (!householdId) return;
      const previous = plan;
      setPlan(next);
      setSaving(true);
      setError(null);
      try {
        await saveWeekPlan(householdId, next);
      } catch (e) {
        setPlan(previous);
        setError(errorText(e));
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
      await save({ weekStart, busyDays, days: planWeek(input(busyDays, seed)) });
    },
    [householdId, weekStart, plan, input, save],
  );

  const swap = useCallback(
    async (date: string) => {
      if (!plan) return;
      swaps.current += 1;
      const seed = `${householdId}|${weekStart}|${Date.now()}`;
      await save({ ...plan, days: swapDay(input(plan.busyDays, seed), plan.days, date, swaps.current) });
    },
    [householdId, weekStart, plan, input, save],
  );

  const cost = plan && dishes.size > 0 ? planCost(input(plan.busyDays, ''), plan.days).total : null;

  return { persons, dishes, plan, loading, saving, error, budget, offers, cost, makePlan, swap };
}
