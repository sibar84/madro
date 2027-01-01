import { useRouter } from 'expo-router';

import { Screen } from '@/components/screen';
import { backOr } from '@/lib/navigation';
import { saveHouseholdSettings } from '@/lib/economy';
import { BudgetForm } from '@/screens/economy';
import { useHousehold } from '@/providers/household';

/** Madbudget og lønningsdag. */
export function Budget() {
  const router = useRouter();
  const { household, refresh } = useHousehold();
  if (!household) return null;

  return (
    <Screen title="Madbudget">
      <BudgetForm
        budget={household.food_budget}
        payday={household.payday}
        heading={false}
        onCancel={() => backOr(router, '/husstand')}
        onSave={async (food_budget, payday) => {
          await saveHouseholdSettings(household.id, { dinner_time: household.dinner_time, food_budget, payday });
          await refresh();
          backOr(router, '/husstand');
        }}
      />
    </Screen>
  );
}
