import { useLocalSearchParams } from 'expo-router';

import { SwapDish } from '@/screens/swap-dish';

export default function SwapDishRoute() {
  const { uge, dag } = useLocalSearchParams<{ uge: string; dag: string }>();
  return <SwapDish weekStart={uge} date={dag} />;
}
