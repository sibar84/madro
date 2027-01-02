import { Redirect, Stack, usePathname } from 'expo-router';

import { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/back-button';
import { Ring } from '@/components/brand/ring';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { HouseholdProvider, useHousehold } from '@/providers/household';

/**
 * Sider under navigationen: bjælken har kun tilbage-knappen, og titlen står stort
 * i Bricolage øverst på siden, som på fanerne. `title` bruges stadig til
 * browserens fane og skærmlæsere.
 */
const page = {
  headerShown: true,
  headerTitle: () => null,
  headerShadowVisible: false,
  headerBackTitle: 'Tilbage',
  // På web findes ingen system-tilbage-knap, når siden er åbnet direkte, så vores egen står der altid.
  ...(Platform.OS === 'web' ? { headerLeft: () => <BackButton /> } : {}),
} as const;

const toHousehold = Platform.OS === 'web' ? { headerLeft: () => <BackButton label="Husstand" fallback="/husstand" /> } : {};

export default function AppLayout() {
  return (
    <HouseholdProvider>
      <HouseholdNavigator />
    </HouseholdProvider>
  );
}

function HouseholdNavigator() {
  const { household, loading, error } = useHousehold();
  const pathname = usePathname();
  if (loading) return <HouseholdLoading />;
  // Kunne husstanden ikke hentes, ved vi ikke, om brugeren har en. Så vises
  // fejlen i stedet for opstarten, så ingen opretter en husstand mere ved en fejl.
  if (error && !household) return <HouseholdError message={error} />;
  // Uden husstand skal man til opstarten. Router ville ellers vælge kontoen, som står uden for vagterne.
  if (!household && pathname !== '/onboarding' && pathname !== '/konto') return <Redirect href="/onboarding" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!household}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!!household}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="husstand" options={{ ...page, title: 'Husstand' }} />
        <Stack.Screen name="person/[id]" options={{ ...page, ...toHousehold, title: 'Person', headerBackTitle: 'Husstand' }} />
        <Stack.Screen name="person/ny" options={{ ...page, ...toHousehold, title: 'Tilføj et barn' }} />
        <Stack.Screen name="spisetid" options={{ ...page, title: 'Spisetid og påmindelse' }} />
        <Stack.Screen name="budget" options={{ ...page, title: 'Madbudget' }} />
        <Stack.Screen
          name="byt-ret"
          options={{
            headerShown: true,
            presentation: 'modal',
            title: 'Byt ret',
            headerBackTitle: 'Tilbage',
            // Åbnet direkte på web er der ingen vej tilbage uden vores egen knap.
            ...(Platform.OS === 'web' ? { headerLeft: () => <BackButton fallback="/plan" /> } : {}),
          }}
        />
        {/* Håndfri madlavning fylder hele skærmen og har sin egen Luk-knap. */}
        <Stack.Screen name="lav-mad" options={{ headerShown: false, title: 'Lav mad' }} />
        <Stack.Screen name="feedback" options={{ ...page, title: 'Fejl eller forslag' }} />
        <Stack.Screen name="lager" options={{ ...page, title: 'Lager' }} />
        <Stack.Screen name="faste-varer" options={{ ...page, title: 'Faste varer' }} />
        <Stack.Screen name="tilbud" options={{ ...page, title: 'Tilbud' }} />
        <Stack.Screen name="oensker" options={{ ...page, title: 'Ønsker' }} />
        <Stack.Screen name="favoritter" options={{ ...page, title: 'Favoritter' }} />
        <Stack.Screen name="ugebrev" options={{ ...page, title: 'Ugebrevet' }} />
      </Stack.Protected>
      {/* Uden for vagterne, så man også kan slette sin konto før og efter en husstand. */}
      <Stack.Screen name="konto" options={{ ...page, title: 'Din konto' }} />
    </Stack>
  );
}

/**
 * Uden net prøver Supabase igen et par gange, før fejlen kommer, så hentningen kan tage sekunder.
 * Ringen vises først efter et halvt sekund, så en hurtig start ikke blinker.
 */
function HouseholdLoading() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 500);
    return () => clearTimeout(t);
  }, []);
  return <ThemedView style={[styles.fill, styles.center]}>{show && <Ring label="Henter jeres husstand" />}</ThemedView>;
}

function HouseholdError({ message }: { message: string }) {
  const { refresh } = useHousehold();
  const [trying, setTrying] = useState(false);

  const retry = async () => {
    setTrying(true);
    await refresh();
    setTrying(false);
  };

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.content}>
        <ThemedText type="large" accessibilityRole="header">
          Madro kunne ikke hente jeres husstand
        </ThemedText>
        <ThemedText themeColor="textSecondary">{message}</ThemedText>
        <ThemedText themeColor="textSecondary">Jeres plan og liste er ikke væk.</ThemedText>
        <Button title="Prøv igen" onPress={retry} loading={trying} />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
