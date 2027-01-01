import { Redirect, useLocalSearchParams } from 'expo-router';

import { SwapDish } from '@/screens/swap-dish';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export default function SwapDishRoute() {
  const { uge, dag } = useLocalSearchParams<{ uge: string; dag: string }>();
  // Åbnet direkte eller genindlæst uden dag (fx et gemt link): så er der ingen ret at bytte, og Plan er det rigtige sted.
  if (!uge || !dag || !isoDate.test(uge) || !isoDate.test(dag)) return <Redirect href="/plan" />;
  return <SwapDish weekStart={uge} date={dag} />;
}
