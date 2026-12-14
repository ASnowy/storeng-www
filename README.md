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
assets/style.css  felles stil – kopi av site_template/assets/style.css i storeng-photo
assets/www.css    det som er nytt for denne siden (kort, vær, tog)
assets/data.js    henting: MET Norway / yr (vær) og Entur (tog)
assets/vaer.js    værsiden: himmelscene, fliser, kart med radar, 90 min nedbør, 7 dager, 48 timer
assets/tog.js     togsiden
CNAME             www.storeng.eu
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
Statussiden hjemme viser også togsett og vogner fra Bane NOR. Den feeden tillater ikke kall fra nettsider, så den er utelatt her.

## Kilder og lisenser

- Vær: [MET Norway / yr](https://api.met.no/) – CC BY 4.0. MET krever at kall identifiserer seg; fra en nettleser
  skjer det via `Origin`/`Referer`. Mellomlagringen holder trafikken nede.
- Tog: [Entur Journey Planner v3](https://developer.entur.org/) – NLOD, `ET-Client-Name: storeng-www`.
- Radar: [RainViewer](https://www.rainviewer.com/api.html). Kart: Esri, HERE, OpenStreetMap-bidragsytere.
- Værsymboler: [metno/weathericons](https://github.com/metno/weathericons) via jsDelivr.

## Publisering

GitHub Pages: *Settings → Pages → Deploy from a branch → `main` / root*. Custom domain `www.storeng.eu`
(DNS: `www` CNAME → `asnowy.github.io`, som allerede er satt opp). Endringer er live et minutt etter push.
