# Ugens tilbud i madplanen

Status 2027-01-01: Madro læser nu selv ugens aviser for testfamilien (se
"Aviser læst af Madro" nederst). Silas har valgt "begge: start selv, licens
senere" (2026-12-31) og kontakter selv Tjek om en licens.

## Bygget nu

- Tabellen `offers` (migration `20261231090000_tilbud.sql`). Familiens tilbud
  har `source = 'family'` og `household_id`. Licenstilbud får senere
  `source = 'licence'`, `household_id = null` og leverandørens `external_id`.
  De kan kun skrives med service role (en Edge Function), og alle kan læse dem.
  Appen og regelmotoren læser begge slags ens, så licensdata kræver kun en
  funktion, der henter og gemmer dem.
- Skærmen Tilbud (fra Plan og Indkøb): vare, butik, tilbudspris, normalpris
  (kan udelades) og om det gælder resten af denne uge eller næste uge.
- Regelmotoren: `offersFor` matcher skiltets tekst mod rettens ingredienser
  (hvert ord i ingrediensen skal stå på skiltet). Rabatten er
  1 - tilbudspris / normalpris, eller 25 % uden normalpris. Den sparer 60 % af
  rabatten på rettens pris, når varen er rettens hovedvare (første ingrediens),
  og 15 %, når det er tilbehør. Højst 40 % i alt. Retter med tilbud får også et
  lille plus i valget, så tilbud bruges, selv uden budget.
- Begrundelsen `tilbud` står først: "Hakket oksekød er på tilbud i Netto".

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

## Sådan kobles tilbud på regelmotoren (oprindeligt forslag)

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

- ~~Hvilken vej til tilbudsdata~~ Besluttet: familiens egne nu, licens senere.
- Om aftensmadens andel af madbudgettet (nu 50 %) skal kunne rettes af familien.

## Aviser læst af Madro (2027-01-01)

Arkitekturplanen, Silas godkendte 2026-10-23, siger: tilbud i version 1 med den
nuværende metode, offentlige PDF-aviser læst af AI, kun fakta gemt, og licens
eller juridisk vurdering, før andre familier kommer med. Det er bygget sådan:

- Familien gemmer et link pr. butik (tabellen `flyer_sources`): selve PDF'en
  eller den side på butikkens eget site, der linker til den.
- Edge Function `read-flyer` henter avisen (samme SSRF-regler som
  opskriftsimporten), lader Claude læse vare, pris, normalpris, enhed og periode
  og gemmer kun sikre linjer som husstandens egne tilbud (`flyer_source_id` sat).
  Usikre linjer ("3 for 50", "fra") springes over. En udløbet avis bruges ikke.
- Appen læser aviser over tre dage gamle af sig selv, når Plan eller Tilbud
  åbnes, og der er en knap "Hent ugens tilbud nu".
- Spærre: funktionen svarer `not_enabled` til alle andre end dem i hemmeligheden
  `FLYER_TESTERS` (e-mails eller husstands-id'er). Den åbnes først for andre
  familier med en licens eller en juridisk vurdering.

Aggregatorer (eTilbudsavis/Tjek, SparePosen, Tilbudsugen) læses ikke: deres
samlinger er netop den slags database, § 71 beskytter.
