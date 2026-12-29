import { useLocalSearchParams } from 'expo-router';

import { Person } from '@/screens/person';

export default function PersonRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Person id={id} />;
}
