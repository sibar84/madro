import { useEffect, useState } from 'react';

import { useMealPlan } from '@/hooks/use-meal-plan';
import { reminders, shortTime, type CookingDay } from '@/kitchen/timing';
import { today } from '@/lib/meal-plan';
import { remindersEnabled, scheduleReminders, setRemindersEnabled } from '@/lib/reminders';
import { mondayOf } from '@/planner/engine';
import { useHousehold } from '@/providers/household';

/**
 * Påmindelserne om at gå i gang med aftensmaden på denne telefon. Lægger dem
 * igen, når planen eller spisetiden ændres.
 */
export function useReminders() {
  const { household } = useHousehold();
  const { plan, dishes } = useMealPlan(mondayOf(today()));
  const [on, setOn] = useState(false);
  const dinner = shortTime(household?.dinner_time ?? '17:30');

  // Ugens dage med en ret, til påmindelserne.
  const cookingDays: CookingDay[] = (plan?.days ?? []).flatMap((d) => {
    const dish = d.dishId ? dishes.get(d.dishId) : undefined;
    return dish ? [{ date: d.date, dish: dish.name, effort: dish.effort }] : [];
  });
  const scheduleKey = `${dinner}|${cookingDays.map((d) => `${d.date}:${d.dish}`).join(',')}`;

  useEffect(() => {
    remindersEnabled().then(setOn);
  }, []);

  useEffect(() => {
    if (on) scheduleReminders(reminders(cookingDays, dinner, new Date())).catch(() => {});
    // cookingDays er indeholdt i scheduleKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, scheduleKey]);

  /** Slår til eller fra. Returnerer false, hvis telefonen ikke gav lov. */
  async function toggle(): Promise<boolean> {
    const ok = await setRemindersEnabled(!on);
    if (ok) setOn(!on);
    return ok;
  }

  return { on, toggle };
}
