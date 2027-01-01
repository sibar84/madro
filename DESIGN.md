---
name: Madro
description: Familiens madplan, indkøb og budget ét sted, som et dækket bord.
colors:
  kerne: "#F3EEE4"
  skorpe: "#E9D8C4"
  kort: "#FBF8F2"
  rugbroed: "#2B1D17"
  rugbroed-lys: "#6B5A4E"
  streg: "#E2D6C5"
  roedbede: "#8E1B42"
  roedbede-blid: "#F3DDE4"
  dild: "#4F6E32"
  dild-blid: "#E5EBD8"
  sennep: "#E6B640"
  sennep-blaek: "#8A5A00"
  fjord: "#2B5C8F"
  fejl: "#B3261E"
  fejl-blid: "#FCE8E6"
  moerk-bund: "#1C1410"
  moerk-kort: "#2A1F19"
  moerk-tekst: "#F3EEE4"
  moerk-roedbede: "#E8789A"
  moerk-dild: "#A9C27F"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: "40px"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.02em"
  head:
    fontFamily: "system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "22px"
  body:
    fontFamily: "system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "24px"
  sub:
    fontFamily: "system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "15px"
    lineHeight: "20px"
  foot:
    fontFamily: "system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "13px"
    lineHeight: "18px"
  cap:
    fontFamily: "system-ui, -apple-system, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: "16px"
    letterSpacing: "0.03em"
rounded:
  small: "8px"
  card: "16px"
  pill: "999px"
spacing:
  half: "2px"
  one: "4px"
  two: "8px"
  three: "16px"
  four: "24px"
  five: "32px"
  six: "64px"
components:
  button-primary:
    backgroundColor: "{colors.roedbede}"
    textColor: "{colors.kerne}"
    rounded: "{rounded.pill}"
    height: "50px"
    padding: "0 24px"
  button-ink:
    backgroundColor: "{colors.rugbroed}"
    textColor: "{colors.kerne}"
    rounded: "{rounded.pill}"
    height: "50px"
    padding: "0 24px"
  button-secondary:
    backgroundColor: "{colors.kort}"
    textColor: "{colors.rugbroed}"
    rounded: "{rounded.pill}"
    height: "50px"
    padding: "0 24px"
  chip:
    backgroundColor: "{colors.kort}"
    textColor: "{colors.rugbroed}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 16px"
  chip-selected:
    backgroundColor: "{colors.rugbroed}"
    textColor: "{colors.kerne}"
    rounded: "{rounded.pill}"
  card:
    backgroundColor: "{colors.kort}"
    rounded: "{rounded.card}"
    padding: "24px"
  input:
    backgroundColor: "{colors.kort}"
    textColor: "{colors.rugbroed}"
    rounded: "{rounded.small}"
    height: "50px"
    padding: "0 16px"
---

# Design System: Madro

Tokens er normative og bor i koden i `apps/madro/src/constants/theme.ts`. Denne fil forklarer, hvordan de bruges. Står der noget andet i koden, vinder koden, og filen skal rettes.

## Overview

**Creative North Star: "Det dækkede bord"**

Madro ligner et køkkenbord en almindelig tirsdag: rugbrødsbrunt blæk på lyst linned, en tallerken i midten, og ingen dikkedarer. Hver skærm har ét fokus, som en tallerken på bordet, og alt andet står stille omkring den. Farve er et krydderi, ikke en sovs: den markerer, hvor man er, og hvad der er vigtigt, men dækker aldrig flader.

Maden vises som "Snit": råvarerne skåret igennem og lagt på en tallerken, tegnet i enkle geometriske former. Aldrig madfotos, aldrig ansigter. Bricolage Grotesque giver overskrifterne lidt håndværk og varme; resten er systemfont, så appen føles hjemme på telefonen.

Afvist: gradienter, glas, dashboards med fliser, emojis som ikoner, stockfotos af glade familier, farvede topbånd pr. univers.

**Key Characteristics:**
- Lys linnedbund, rugbrødsblæk, én rødbede pr. skærm.
- Store Bricolage-titler, rolig systemtekst.
- Tallerkener i stedet for fotos.
- Fire universer markeret med en lille prik, aldrig en flade.
- Bevægelse kun hvor noget bliver færdigt.

## Colors

En varm, næsten monokrom palet af brød og linned med to stærke krydderier.

### Primary
- **Rødbede** (#8E1B42, mørk #E8789A): skærmens ene hovedhandling eller logoet. Aldrig begge.
- **Rugbrød** (#2B1D17, mørk #F3EEE4): al tekst, blæk-knapper, valgte chips, avatarer.

### Neutral
- **Kerne** (#F3EEE4, mørk #1C1410): bunden.
- **Kort** (#FBF8F2, mørk #2A1F19): kort, felter, sekundære knapper.
- **Skorpe** (#E9D8C4): trykket række, avatarbund i fanehovedet.
- **Streg** (#E2D6C5): hårstreger og kanter.
- **Rugbrød lys** (#6B5A4E): sekundær tekst (5,7:1 på kerne).
- **Feltkant** (#8F7D6E, mørk #806E60): kanten på indtastningsfelter, mindst 3:1 mod kerne og kort. Streg er for lys til at vise, hvor et felt er. Feltet med markøren får 2 px kant i rugbrød.

### Universe markers
- **Dild** (#4F6E32) Plan, **Sennep** (#E6B640) Indkøb, **Rugbrød** Køkken, **Fjord** (#2B5C8F) Økonomi. Kun som en 6 px prik over fanen og en 12 px prik i titlens flise.

### Named Rules
**The One Beet Rule.** Højst ét rødbede-element pr. skærm. Står logoet der, er hovedknappen blæk.
**The Vegetable Rule.** Grøntsagsfarverne (`Veg`) findes kun i tallerkener og illustrationer, aldrig i knapper eller tekst.
**The Mustard Rule.** Sennep er aldrig tekst; brug sennep-blæk (#8A5A00).

## Typography

**Display:** Bricolage Grotesque 700 (indlæst med expo-font), sporvidde -0,02 em. **Body:** systemfonten (SF Pro, Roboto, Segoe UI).

### Hierarchy
- **Large** (700, 34/38): skærmtitler, både på faner og på sider under navigationen, og spørgsmål i Kom i gang.
- **Title** (700, 22/28): kortoverskrifter, retnavne, personnavne.
- **Head** (600, 17/22): knaptekst og små overskrifter.
- **Body** (400, 17/24): brødtekst. Hold linjer under ca. 70 tegn.
- **Sub** (15/20) og **Foot** (13/18): forklaringer og noter.
- **Cap** (600, 12/16, versaler): kun gruppenavne i lister ("HJEMMET"). Aldrig som lille label over en overskrift.

Tal, der skal stå i kolonne (klokkeslæt, kroner), får `tabular-nums`.

## Layout

Mobil først. Indholdet står i én kolonne på højst 720 px, centreret på web, med 24 px luft til kanten og 24 px mellem blokke. Tætte grupper får 8 px, rækker 16 px. Fanebjælken ligger over indholdet på web, så faner får ekstra bundluft (`BottomTabInset`). Lister med mange personer ruller vandret i stedet for at bryde.

## Elevation & Depth

Fladt. Dybde kommer fra tone (kort på kerne), ikke fra skygger. Den eneste skygge er tallerkenens bløde slagskygge i illustrationen.

## Shapes

Piller til alt, man trykker på (knapper, chips). Kort og grupper med 16 px hjørner. Felter med 8 px. Runde avatarer på 64 px; den valgte har en blæk-ring med luft. Ikoner er tegnet med 2 px streg på 24 px og runde ender, som ringen i logoet.

## Components

- **Button:** pille, 50 px høj. Varianter: `primary` (rødbede, én pr. skærm), `ink` (blæk, når rødbeden er brugt), `secondary` (kort med streg), `danger` (kun sletning). Deaktiveret bliver neutral, ikke udvasket rødbede.
- **Chip:** pille, 44 px. Valgt = blæk. `removable` viser et kryds og fjerner ved tryk.
- **ListGroup / ListRow:** kort med hårstreger mellem rækker, værdi under titlen, chevron-ikon. `leading` til avatar eller plus.
- **Notice:** kort besked med ikon. `error` (fejl-blid bund, læses op med det samme), `info` og `offline`. Kan bære én handling som "Prøv igen".
- **EmptyState:** kort med valgfri tallerken, titel, forklaring og første skridt.
- **Screen:** fælles ramme. Med `title` står titlen stort øverst, og navigationsbjælken viser kun tilbage-knappen.
- **TabHeader:** fanens titel med universets flise og avataren, der åbner Husstanden.
- **Signature: Plate / DaySlice / Ring:** snit-tallerkenen, dagens grøntsag i ugestriben og ringen fra rødbeden som ventetegn.
- **Appear:** indhold glider 8 px op og toner ind (420 ms, ease-out). Står stille ved reduceret bevægelse.

## Do's and Don'ts

### Do:
- **Do** tage farver og typografi fra `theme.ts`, aldrig hex i en skærm.
- **Do** bruge `Notice` til fejl, så de læses op og siger, hvad man kan gøre.
- **Do** bruge `Icon` til chevron, flueben, kryds og prikker.
- **Do** give hver skærm én stærk handling.
- **Do** respektere reduceret bevægelse med `useReducedMotion` eller `Appear`.

### Don't:
- **Don't** bruge tegn som ›, ⋯, ✓ og ✕ som ikoner.
- **Don't** bruge to rødbede-elementer på samme skærm.
- **Don't** lægge universfarver som baggrund eller topbånd.
- **Don't** bruge madfotos, emojis eller ansigter.
- **Don't** skrive røde fejltekster løst på skærmen.
