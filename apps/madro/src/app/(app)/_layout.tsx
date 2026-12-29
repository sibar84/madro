import { Stack } from 'expo-router';

import { HouseholdProvider, useHousehold } from '@/providers/household';

export default function AppLayout() {
  return (
    <HouseholdProvider>
      <HouseholdNavigator />
    </HouseholdProvider>
  );
}

function HouseholdNavigator() {
  const { household, loading } = useHousehold();
  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!household}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="familie" options={{ headerShown: true, title: 'Hvem er I?', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen name="feedback" options={{ headerShown: true, title: 'Fejl eller forslag', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen name="faste-varer" options={{ headerShown: true, title: 'Faste varer', headerBackTitle: 'Tilbage' }} />
      </Stack.Protected>
      <Stack.Protected guard={!household}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      {/* Uden for vagterne, så man også kan slette sin konto før og efter en husstand. */}
      <Stack.Screen name="konto" options={{ headerShown: true, title: 'Din konto', headerBackTitle: 'Tilbage' }} />
    </Stack>
  );
}
