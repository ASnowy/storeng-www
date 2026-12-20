# www.storeng.eu

Forside for storeng.eu: været i Lillestrøm, neste tog mellom Lillestrøm og Oslo S, og lenke til fotosiden
([photo.storeng.eu](https://photo.storeng.eu), repo `storeng-photo`).

Live: <https://www.storeng.eu>

Helt statisk side på GitHub Pages: ingen byggesteg, ingen server og ingen nøkler. Nettleseren henter dataene
direkte fra kildene, som alle tillater det (CORS), og mellomlagrer svarene i `sessionStorage`.

```
index.html        forside: været nå, neste tog hver vei, kort til fotosiden
vaer/index.html   værsiden
tog/index.html    togsiden
kvartal6/index.html  Kvartal 6: privat side om reguleringsplanen i Lillestrøm (egen stil, bilder i kvartal6/img/)
assets/style.css  felles stil – kopi av site_template/assets/style.css i storeng-photo
assets/www.css    det som er nytt for denne siden (kort, vær, tog)
assets/data.js    henting: MET Norway / yr (vær) og Entur (tog)
assets/vaer.js    værsiden: himmelscene, fliser, kart med radar, 90 min nedbør, 7 dager, 48 timer
assets/tog.js     togsiden
CNAME             www.storeng.eu
cloudflare/       Worker som henter togsett fra Bane NOR (kjører hos Cloudflare, ikke på GitHub Pages)
```

## Værsiden

- **Himmelscene** (SVG, tegnes i nettleseren): dag, skumring eller natt etter solhøyden, sol eller måne med riktig
  fase på dagens bue, skyer etter skydekket, regn/sludd/snø med intensitet fra radar, tåke og lyn.
- **Akkurat nå**: vind (kompass og Beaufort), fuktighet, lufttrykk med trend, sol, månefase, UV.
- **Kart** (Leaflet + Esri Dark Gray, uten nøkkel) med RainViewer-radar som kan spilles av, og værpunkter rundt byen.
- **Nedbør neste 90 min** (MET nowcast), **7 dager** og **48 timer**.
- Stedet er Lillestrøm sentrum (`LOC` i `assets/data.js`), punktene rundt byen står i `POINTS`.

## Togsiden

Regiontog, flytog og fjerntog som stopper både på Lillestrøm og Oslo S (ikke L1, som stopper overalt):
sanntid, forsinkelser, innstillinger, spor, ledige seter og avvik fra Entur.
Oslo S → Lillestrøm viser også avgangen fra Nationaltheatret som liten undertekst (`NT` i `assets/data.js`),
for tog som kommer vestfra og går innom der.
Togsett og vogner kommer fra Bane NORs åpne SIRI-data (NLOD). Bane NOR tillater ikke kall direkte fra nettsider,
så de går via en liten Cloudflare Worker: `cloudflare/storeng-tog.js`. Den slipper bare gjennom Lillestrøm og Oslo S,
svarer bare storeng.eu og mellomlagrer i 60 sekunder. Adressen står i `BNR_PROXY` øverst i togdelen av `assets/data.js`;
tom adresse betyr at togsettene skjules og siden ellers virker som før.

### Sette opp Workeren (én gang)
1. dash.cloudflare.com → *Workers & Pages* → *Create* → *Create Worker*, navn `storeng-tog` → *Deploy*.
2. *Edit code*, erstatt alt med innholdet i `cloudflare/storeng-tog.js` → *Deploy*.
3. Legg adressen inn i `BNR_PROXY` – i dag `https://storeng-tog.einar-storeng.workers.dev`.

## Besøksteller

[GoatCounter](https://www.goatcounter.com) (samme konto som fotosiden), kode `storeng-www`. Ingen informasjonskapsler
og ingen personopplysninger, så det trengs ingen samtykkeboks. Totalen vises nesten usynlig nederst i bunnteksten.

Reklameblokkere (uBlock o.l.) stopper GoatCounter, så både tellingen og visningen går via Workeren under
nøytrale adresser: `/besok` (registrerer et besøk) og `/antall` (totalen, mellomlagret 5 min). Workeren tar bare imot
besøk fra storeng.eu. Krever *Allow adding visitor counts on your website* i GoatCounter-innstillingene.
Statistikk: https://storeng-www.goatcounter.com

## Kilder og lisenser

- Vær: [MET Norway / yr](https://api.met.no/) – CC BY 4.0. MET krever at kall identifiserer seg; fra en nettleser
  skjer det via `Origin`/`Referer`. Mellomlagringen holder trafikken nede.
- Tog: [Entur Journey Planner v3](https://developer.entur.org/) – NLOD, `ET-Client-Name: storeng-www`.
- Radar: [RainViewer](https://www.rainviewer.com/api.html). Kart: Esri, HERE, OpenStreetMap-bidragsytere.
- Værsymboler: [metno/weathericons](https://github.com/metno/weathericons) via jsDelivr.

## Publisering

GitHub Pages: *Settings → Pages → Deploy from a branch → `main` / root*. Custom domain `www.storeng.eu`
(DNS: `www` CNAME → `asnowy.github.io`). `storeng.eu` uten www har GitHubs A/AAAA-adresser, så GitHub sender den
videre til www og har sertifikat for begge navnene. Endringer er live et minutt etter push.
