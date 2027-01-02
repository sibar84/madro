# Madros formål mod det, der er bygget (2027-01-01)

Formålet, fra pitch, prototype, arkitekturplanen og skill'en `ugentlig-madplan`,
som Madro produktiserer: **familien skal ikke selv lave madplanen.** Madro læser
ugens tilbudsaviser, kigger i kalenderen, vælger retter ud fra tilbud, budget og
hvem der spiser med, finder en opskrift til hver ret og laver indkøbslisten.

| Løfte | Før i dag | Nu |
|---|---|---|
| Læser ugens tilbudsaviser (kl. 06, "tilbudsovervåger") | Familien tastede tilbud ind selv | Madro læser avisen fra et gemt link pr. butik, af sig selv hver tredje dag. Kun testfamilien, til licensen er på plads |
| Vælger retter ud fra tilbud | Virkede, men kun med indtastede tilbud | Samme motor, nu med tilbud fra aviserne |
| Finder opskrifter på nettet (Mambeno, Madbanditten, Valdemarsro …) | Familien skulle finde og indsætte et link selv | Madro søger selv og viser op til fire opskrifter pr. ret. Et tryk henter den ind i madlavningstilstand |
| Travle dage fra kalenderen | Bygget (iCal-link) | Uændret |
| Budget og kvitteringer | Bygget | Uændret |
| Plan klar fredag kl. 07 uden at nogen trykker | Planen laves, når man åbner appen | Mangler: kræver et planlagt job på serveren |
| Opskrift ud fra tilbudsvaren ("kyllingebryst er billigt, hvad laver vi?") | Mangler | Tilbud-skærmen finder retter til ugens kød og fisk. Ét tryk lægger retten i familiens retter med opskrift, allergener og tid, så planen kan vælge den |
| Mængder og priser pr. vare på listen | Mangler (kataloget har ingen mængder) | Mangler |

## Det, der stadig kræver en beslutning

1. **Licens eller juridisk vurdering** før andre familier får aviser læst
   (ophavsretslovens § 71 om kataloger og databaser). Silas kontakter Tjek.
2. **Planlagt kørsel** (aviser kl. 06, plan fredag kl. 07) kræver `pg_cron`
   eller en GitHub-handling, der kalder funktionerne. Kan bygges, når
   avislæsningen har kørt et par uger for testfamilien.
