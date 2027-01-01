import * as Linking from 'expo-linking';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { sessionFromUrl } from '@/lib/auth';

// Android kan åbne appen med Googles svar som et dybt link i stedet for at give det til login-vinduet.
// Så laves sessionen her, og man sendes videre til forsiden.
export default function AuthCallback() {
  const url = Linking.useLinkingURL();
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!url) return;
    sessionFromUrl(url)
      .catch((e) => console.error('Madro-fejl', 'auth-callback', e instanceof Error ? e.message : e))
      .finally(() => setDone(true));
  }, [url]);

  return done || !url ? <Redirect href="/" /> : null;
}
