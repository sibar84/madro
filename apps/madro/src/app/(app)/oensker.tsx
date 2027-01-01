import { Redirect, useLocalSearchParams } from 'expo-router';

import { today } from '@/lib/meal-plan';
import { mondayOf } from '@/planner/engine';
import { Wishes } from '@/screens/wishes';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export default function WishesRoute() {
  const { uge } = useLocalSearchParams<{ uge?: string }>();
  const week = uge && isoDate.test(uge) ? mondayOf(uge) : mondayOf(today());
  if (uge && !isoDate.test(uge)) return <Redirect href="/oensker" />;
  return <Wishes weekStart={week} />;
}
