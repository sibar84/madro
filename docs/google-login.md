# Login med Google: opsætning

Appen viser "Fortsæt med Google" af sig selv, så snart Google er slået til i Supabase.
Indtil da ser login-skærmen ud som før, bare med e-mail og adgangskode.

Det tager cirka 15 minutter. Du skal bruge din Supabase **Project URL**
(Supabase → Project Settings → Data API, fx `https://abcdefgh.supabase.co`).

## 1. Google Cloud

1. Gå til <https://console.cloud.google.com/> og opret et projekt, fx "Madro".
2. Åbn **Google Auth Platform** (søg efter det i toppen) og tryk **Get started**:
   - App name: `Madro`, support-e-mail: din egen.
   - Audience: **External**.
   - Contact information: din egen e-mail.
3. Under **Audience** → **Test users**: tilføj familiens Google-konti (op til 100).
   Så længe appen står i "Testing", kan kun de logge ind, og Google kræver ingen godkendelse.
4. Under **Branding** → **Authorized domains**: tilføj `supabase.co` og `madro-vij0.netlify.app`.
5. Under **Clients** → **Create client**:
   - Application type: **Web application**, navn: `Madro`.
   - Authorized JavaScript origins: `https://madro-vij0.netlify.app`
   - Authorized redirect URIs: din Project URL + `/auth/v1/callback`,
     fx `https://abcdefgh.supabase.co/auth/v1/callback`
   - Tryk **Create**, og kopier **Client ID** og **Client secret**.

Google beder kun om navn, e-mail og profilbillede (`openid`, `email`, `profile`).
Det kræver ikke Googles gennemgang.

## 2. GitHub

I repoet: **Settings → Secrets and variables → Actions → New repository secret**:

| Navn | Værdi |
| --- | --- |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` | Client ID fra Google |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` | Client secret fra Google |

## 3. Slå det til

**Actions → Udrul database → Run workflow** (på `main`), og godkend miljøet `production`.
Udrulningen slår Google til i Supabase, når begge hemmeligheder findes.

Slå det ikke til i Supabase-dashboardet i stedet: næste udrulning skubber `supabase/config.toml`
og ville slå det fra igen.

## Godt at vide

- Logger man ind med Google med samme e-mail som en eksisterende Madro-konto, er det samme konto.
- Appen på telefonen åbner Google i et login-vindue og kommer tilbage via `madro://auth-callback`.
- Vil du senere ud af "Testing", så alle med en Google-konto kan logge ind, trykker du
  **Publish app** under Audience. Det kræver en privatlivspolitik på en adresse, du ejer.
