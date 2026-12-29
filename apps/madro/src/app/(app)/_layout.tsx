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
        <Stack.Screen name="husstand" options={{ headerShown: true, title: 'Husstand', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen name="person/[id]" options={{ headerShown: true, title: '', headerBackTitle: 'Husstand' }} />
        <Stack.Screen name="person/ny" options={{ headerShown: true, title: 'Tilføj et barn', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen name="spisetid" options={{ headerShown: true, title: 'Spisetid og påmindelse', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen name="budget" options={{ headerShown: true, title: 'Madbudget', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen
          name="byt-ret"
          options={{ headerShown: true, presentation: 'modal', title: 'Byt ret', headerBackTitle: 'Tilbage' }}
        />
        <Stack.Screen name="feedback" options={{ headerShown: true, title: 'Fejl eller forslag', headerBackTitle: 'Tilbage' }} />
        <Stack.Screen name="faste-varer" options={{ headerShown: true, title: 'Faste varer', headerBackTitle: 'Tilbage' }} />
      </Stack.Protected>
      <Stack.Protected guard={!household}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}
