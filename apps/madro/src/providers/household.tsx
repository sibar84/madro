import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/providers/session';

export type Role = 'owner' | 'adult' | 'teen';

export type Household = {
  id: string;
  name: string;
  role: Role;
  /** "17:30:00" */
  dinner_time: string;
  /** Kroner pr. budgetperiode, eller null. */
  food_budget: number | null;
  /** Dagen i måneden, hvor budgetperioden starter. */
  payday: number;
  /** Brugerens egen person i husstanden. */
  me: { id: string; display_name: string } | null;
};

type HouseholdState = {
  household: Household | null;
  loading: boolean;
  /** Fejltekst, når husstanden ikke kunne hentes. Så ved vi ikke, om brugeren har en. */
  error: string | null;
  refresh: () => Promise<void>;
};

type Loaded = { userId: string; household: Household | null; error: string | null };

type MembershipRow = { role: Role; households: Omit<Household, 'role' | 'me'> | null };

const HouseholdContext = createContext<HouseholdState>({
  household: null,
  loading: true,
  error: null,
  refresh: async () => {},
});

// Version 1 har én husstand pr. bruger. Datamodellen tillader flere senere.
async function fetchHousehold(userId: string): Promise<Loaded> {
  const { data, error } = await supabase
    .from('memberships')
    .select('role, households (id, name, dinner_time, food_budget, payday)')
    .eq('user_id', userId)
    .order('created_at')
    .limit(1)
    .maybeSingle<MembershipRow>();
  // En fejl er ikke det samme som "ingen husstand". Ellers ender en eksisterende
  // bruger i opstarten og kan komme til at oprette en husstand mere.
  if (error) return { userId, household: null, error: errorText(error) };
  if (!data?.households) return { userId, household: null, error: null };
  const { data: me } = await supabase
    .from('persons')
    .select('id, display_name')
    .eq('household_id', data.households.id)
    .eq('user_id', userId)
    .maybeSingle<{ id: string; display_name: string }>();
  return { userId, household: { ...data.households, role: data.role, me: me ?? null }, error: null };
}

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const userId = session?.user.id;
  // Husker hvilken bruger husstanden er hentet for, så et brugerskift viser indlæsning.
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    fetchHousehold(userId).then((result) => {
      if (current) setLoaded(result);
    });
    return () => {
      current = false;
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const result = await fetchHousehold(userId);
    // Fejler en senere opdatering, beholdes den husstand, vi allerede kender.
    setLoaded((prev) => (result.error && prev?.userId === userId && prev.household ? { ...prev, error: result.error } : result));
  }, [userId]);

  const loading = !!userId && loaded?.userId !== userId;
  const household = loading ? null : (loaded?.household ?? null);
  const error = loading ? null : (loaded?.error ?? null);

  return (
    <HouseholdContext.Provider value={{ household, loading, error, refresh }}>{children}</HouseholdContext.Provider>
  );
}

export const useHousehold = () => useContext(HouseholdContext);
