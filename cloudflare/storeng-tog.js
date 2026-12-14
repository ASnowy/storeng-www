// storeng-tog – Cloudflare Worker for www.storeng.eu
//
// Henter togsammensetning (togsett og vogner) fra Bane NORs åpne SIRI-data (NLOD) og gir den videre
// til www.storeng.eu. Bane NOR tillater ikke at nettsider henter dataene direkte fra nettleseren (CORS),
// så denne lille mellomstasjonen gjør det for oss. Den slipper bare gjennom Lillestrøm og Oslo S,
// svarer bare storeng.eu, og mellomlagrer svaret i 60 sekunder (Bane NOR får høyst ett kall i minuttet per stasjon).
//
// Kilde: https://siri.banenor.no/jbv/sm/stop-monitoring.xml – utvidelsen Funkwerk TrainFormationExport.

const STASJONER = new Set(['LLS', 'OSL']);            // Lillestrøm, Oslo S
const TILLATT = ['https://www.storeng.eu', 'https://storeng.eu'];
const KILDE = code => `https://siri.banenor.no/jbv/sm/stop-monitoring.xml?MonitoringRef=${code}&PreviewInterval=PT240M&OperatorRef=VY`;

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {'Access-Control-Allow-Origin': TILLATT.includes(origin) ? origin : TILLATT[0], 'Vary': 'Origin'};
    if (request.method === 'OPTIONS') return new Response(null, {headers: {...cors, 'Access-Control-Allow-Methods': 'GET'}});
    if (request.method !== 'GET') return new Response('Bare GET', {status: 405, headers: cors});

    const code = (new URL(request.url).searchParams.get('stasjon') || '').toUpperCase();
    if (!STASJONER.has(code)) return new Response('Ukjent stasjon (LLS eller OSL)', {status: 400, headers: cors});

    const svar = await fetch(KILDE(code), {
      headers: {'User-Agent': 'storeng-www (https://www.storeng.eu)'},
      cf: {cacheTtl: 60, cacheEverything: true},     // Cloudflare mellomlagrer kallet til Bane NOR i 60 s
    });
    if (!svar.ok) return new Response(`Bane NOR svarte ${svar.status}`, {status: 502, headers: cors});
    return new Response(svar.body, {headers: {...cors,
      'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=60'}});
  },
};
