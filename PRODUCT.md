# Product

<!-- impeccable:product-schema 1 -->

Samlet 2027-01-01 ud fra projektets noter, repoet og prototypen. Punkter mærket *(udledt)* er ikke bekræftet af Silas endnu.

## Platform

adaptive

Én Expo-app (iOS, Android og web under `/app/` på Netlify). Samme designsprog på alle tre; web er indtil videre den version, familier tester.

## Users

- **Den voksne, der holder styr på maden** i en familie med børn: planlægger ugen, handler ind og holder budgettet. Bruger appen på telefonen, ofte med travlhed omkring sig: i butikken med én hånd, i køkkenet med fedtede fingre, om aftenen i sofaen.
- **Den anden voksne** i husstanden, inviteret med sin egen konto. Ser samme plan og liste og kan sige ja til ugen.
- **Børn** har ingen konto. De voksne skriver deres allergier, hvad de ikke kan lide, og hvilke dage de ikke spiser med.
- Datamodellen dækker seks husstandstyper fra start (fx enlig, par, familie, kollektiv). Gratis for én person.

## Product Purpose

Madro samler familiens madplan, indkøbsliste, køkken og madbudget ét sted. Målet er, at aftensmaden er afklaret, før nogen spørger "hvad skal vi have?", at indkøbet sker i én tur, og at pengene holder til næste lønningsdag.

## Positioning

- Planen laves af en regelmotor, der kender hver persons allergier, hvad de ikke kan lide, travle dage fra kalenderen, familiens tommel op og ned, tilbud og resterende budget. Ikke af en sprogmodel.
- Planen er et forslag, familien siger ja til ("Det gør vi"), ikke en ordre.
- AI bruges kun til kvitteringer, opskriftsimport, tilbudsaviser og kategorier.

## Operating Context

- Ugens rytme: planen lægges til ugen, listen følger automatisk, og I dag viser aftenens ret med "Gå i gang kl.".
- Indkøbslisten deles live i husstanden og virker uden net.
- Kvitteringer fotograferes og læses, så madkontoen passer.
- Dansk først; engelsk ved lancering *(besluttet 2026-10-16)*.

## Capabilities and Constraints

- Login med engangskode på mail (ingen adgangskode). Supabase i EU (Frankfurt).
- Husstanden er sikkerhedsgrænsen: alle familiedata har `household_id` og rækkesikkerhed.
- Konto og husstand kan slettes fra appen.
- Tilbud: familien taster selv ind nu; licensdata (fx Tjek) senere.
- Ingen mængder på indkøbslisten endnu (kataloget har ingen).
- Rigtig mailudbyder og eget domæne mangler før en bredere familietest.

## Brand Commitments

- Navnet Madro (beholdt trods navnekonflikt; advokat bør se på det før lancering).
- Logo: rødbeden "Bladet ud til siden", altid fra filerne i `brand/logo`, aldrig genskrevet.
- Palet B "Rugbrød og rødbede", Bricolage Grotesque 700 til overskrifter og store tal, systemfont til resten.
- Illustrationssproget "Snit": råvarer skåret igennem på en tallerken i stedet for madfotos. Ingen ansigter.
- Stemme: rolig, konkret, dansk hverdagssprog. Appen siger "I" og "jeres" til familien og "du" til den, der bruger den.

## Evidence on Hand

- Startkatalog med 117 retter (`supabase/catalog/startkatalog.json`).
- Klikbar prototype, pitch, brandplan og "dækket bord"-prototypen (15 skærme) som artifacts.
- Ingen rigtige brugercitater, anmeldelser eller tal endnu. Opfind dem ikke.

## Product Principles

1. **Aftensmaden først.** Hver skærm svarer først på, hvad vi skal have, og hvornår vi skal i gang.
2. **Forslag, ikke ordrer.** Familien kan altid bytte, sige nej og fortryde.
3. **Sikkerhed foran alt.** Allergier vises tydeligt og tjekkes i motoren; appen lover aldrig mere end ingredienslisten kan bære.
4. **Én hånd, ét blik.** Store trykflader, få valg ad gangen, virker uden net.
5. **Ro frem for støj.** Én stærk handling pr. skærm; farve som markør, ikke som flade.

## Accessibility & Inclusion

- Trykflader på mindst 44 punkter, tekst der kan læses op, reduceret bevægelse respekteres overalt.
- Skærmlæsere: overskrifter er overskrifter, valg har tilstand, fejl læses op.
- Tekst mindst 4,5:1 i kontrast, også i mørk tilstand. Farve bærer aldrig betydning alene.
