# Forslag: ugens tilbud i madplanen

Status: forslag, ikke bygget. Budgetdelen er bygget (se "Hvad der findes nu").
Tilbudsdelen venter på, at der er styr på, hvor tilbudsdataene må komme fra.

## Hvad der findes nu

- Regelmotoren (`apps/madro/src/planner/engine.ts`) anslår prisen på hver ret
  ud fra rettens protein (`PORTION_PRICE`) og hvor mange der spiser med
  (børn tæller som mindre portioner).
- Ugens budget til aftensmad regnes ud i `weeklyDinnerBudget`
  (`apps/madro/src/economy/budget.ts`): det, der er tilbage af madbudgettet,
  fordelt på periodens resterende dage, og halvdelen af det til aftensmad.
- Planen trækker dyre retter ned, når de ligger over dagens andel af budgettet,
  og bytter bagefter den dyreste dag ud, til ugen holder. Allergier, "kan ikke
  lide" og "ingen lange retter på travle dage" gælder stadig.
- Planskærmen viser "Ugens aftensmad koster ca. X kr. af Y kr.".

Det mangler: priserne er et skøn. Kataloget har ingen mængder eller priser, og
der er ingen tilbudsdata.

## Hvorfor tilbud ikke er bygget endnu

Tilbudsaviser er samlinger af priser, som butikkerne har investeret i. I Danmark
kan sådan en samling være beskyttet efter ophavsretslovens § 71
(katalog- og databasebeskyttelse), også mod gentagen og systematisk kopiering af
små dele. Madro vil hente tilbud hver uge fra flere butikker, så det er netop
den slags brug, der skal afklares. Det er ikke juridisk rådgivning: det er
grunden til, at arkitekturplanen siger "juridisk afklaring eller licens, før
andre familier end testfamilien".

Tre veje, i den rækkefølge jeg anbefaler dem:

1. **Licens fra en dataleverandør** (fx Tjek A/S, der står bag eTilbudsavis).
   Lovligt og stabilt, men koster penge og kræver en aftale. Tjek har ikke en
   offentlig udvikler-API med kendte vilkår, så det kræver en henvendelse.
2. **Aftale direkte med kæderne** (Salling Group, Coop, Rema 1000, Lidl).
   Salling Group har haft en åben udvikler-API. Vilkår og dækning skal tjekkes.
3. **Familiens egne fund.** Brugeren taster eller fotograferer et tilbud selv
   ("hakket oksekød 40 kr. i Netto"). Ingen licens, men kun så godt som familien
   gider. Kan bygges nu uden afklaring.

Indtil da læser Madro ikke aviser automatisk.

## Sådan kobles tilbud på regelmotoren

Regelmotoren er bygget, så tilbud bliver én ekstra kilde til pris, ikke en ny
motor.

1. **Data.** En tabel `offers` med butik, varetekst, pris, enhed,
   gyldig fra og til, og kilde (licens, kæde eller familie). Kun fakta gemmes,
   ingen billeder eller tekster fra avisen. Familiens egne fund har
   `household_id` og rækkesikkerhed som de andre tabeller.
2. **Match.** Retternes nøgleingredienser findes allerede i kataloget (kolonnen
   "Nøgleingredienser (til tilbudsmatch)"). Et tilbud matches til en ingrediens
   med faste regler (ord og synonymer, fx "hakket oksekød 8-12 %" til
   "hakket oksekød"). AI bruges kun til at læse aviser til fakta, ikke til at
   vælge retter.
3. **Pris.** `PlanInput` får `offers: { ingredient: string; saving: number }[]`.
   `portionPrice` trækker besparelsen fra, når retten bruger varen. Så virker
   budgetreglen af sig selv: tilbudsretter bliver billigere og vælges oftere.
4. **Begrundelse.** Ny kode `tilbud`: "Hakket oksekød er på tilbud i Netto".
   Den står før `billig`, når begge gælder.
5. **Indkøb.** Indkøbslisten viser, hvilken butik tilbuddet er i, og hvornår det
   udløber.

## Bedre priser uden tilbud

Uafhængigt af tilbud kan skønnet blive bedre af familiens egne kvitteringer:
kvitteringslinjerne har allerede kategori og beløb. Næste skridt er at gemme
prisen pr. vare (fx "hakket oksekød 500 g, 45 kr.") og bruge familiens egen
gennemsnitspris i stedet for tabellen. Det kræver ingen licens.

## Det skal Silas beslutte

- Hvilken vej til tilbudsdata (licens, kæde-API eller familiens egne fund først).
- Om aftensmadens andel af madbudgettet (nu 50 %) skal kunne rettes af familien.
