import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

type SessionState = {
  session: Session | null;
  loading: boolean;
};

// Mens et login har flere trin (kode og så ny adgangskode), venter skærmskiftet, til alle trin er færdige.
let hold: Promise<unknown> | null = null;

/** Kør login-trin uden at appen skifter skærm midt i dem. Skiftet sker, når de er færdige. */
export async function withSessionHold<T>(task: () => Promise<T>): Promise<T> {
  const running = task();
  hold = running;
  try {
    return await running;
  } finally {
    if (hold === running) hold = null;
    notify?.();
  }
}

let notify: (() => void) | null = null;

const SessionContext = createContext<SessionState>({ session: null, loading: true });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, loading: false });
    });
    notify = () => {
      supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (hold) return; // withSessionHold henter sessionen, når trinene er færdige.
      setState({ session, loading: false });
    });
    return () => {
      notify = null;
      data.subscription.unsubscribe();
    };
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
