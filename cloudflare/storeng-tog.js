// storeng-tog – Cloudflare Worker for www.storeng.eu
//
// 1) Togsammensetning (togsett og vogner) fra Bane NORs åpne SIRI-data (NLOD):  GET /?stasjon=LLS|OSL
//    Bane NOR tillater ikke at nettsider henter dataene direkte fra nettleseren (CORS), så denne lille
//    mellomstasjonen gjør det. Bare Lillestrøm og Oslo S, mellomlagret i 60 s (høyst ett kall i minuttet per stasjon).
// 2) Besøksteller via GoatCounter (storeng-www), under nøytrale adresser så reklameblokkere ikke stopper den:
//    GET /besok?side=/vaer/&fra=…&skjerm=…  → registrerer et sidebesøk
//    GET /antall                            → totalt antall besøk (mellomlagret i 5 min)
//    GoatCounter bruker ingen informasjonskapsler og lagrer ingen personopplysninger.

const STASJONER = new Set(['LLS', 'OSL']);            // Lillestrøm, Oslo S
const TILLATT = ['https://www.storeng.eu', 'https://storeng.eu'];
const KILDE = code => `https://siri.banenor.no/jbv/sm/stop-monitoring.xml?MonitoringRef=${code}&PreviewInterval=PT240M&OperatorRef=VY`;
const GC = 'https://storeng-www.goatcounter.com';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const cors = {'Access-Control-Allow-Origin': TILLATT.includes(origin) ? origin : TILLATT[0], 'Vary': 'Origin'};
    if (request.method === 'OPTIONS') return new Response(null, {headers: {...cors, 'Access-Control-Allow-Methods': 'GET'}});
    if (request.method !== 'GET') return new Response('Bare GET', {status: 405, headers: cors});

    // ---- besøksteller ----
    if (url.pathname === '/besok') {
      const fra = request.headers.get('Referer') || '';
      if (!TILLATT.some(o => fra.startsWith(o + '/'))) return new Response(null, {status: 204, headers: cors});  // bare egne sider
      const q = new URLSearchParams({
        p: (url.searchParams.get('side') || '/').slice(0, 200),
        r: (url.searchParams.get('fra') || '').slice(0, 300),
        s: (url.searchParams.get('skjerm') || '').slice(0, 30),
        rnd: Math.random().toString(36).slice(2),
      });
      await fetch(`${GC}/count?${q}`, {headers: {
        'User-Agent': request.headers.get('User-Agent') || '',           // så GoatCounter kan skille ut roboter
        'Accept-Language': request.headers.get('Accept-Language') || '',
        'X-Forwarded-For': request.headers.get('CF-Connecting-IP') || '', // brukes bare til å kjenne igjen unike besøk
        'Referer': fra,
      }}).catch(() => null);
      return new Response(null, {status: 204, headers: {...cors, 'Cache-Control': 'no-store'}});
    }
    if (url.pathname === '/antall') {
      const r = await fetch(`${GC}/counter/TOTAL.json`, {cf: {cacheTtl: 300, cacheEverything: true}}).catch(() => null);
      if (!r || !r.ok) return new Response('{}', {status: 502, headers: {...cors, 'Content-Type': 'application/json'}});
      return new Response(r.body, {headers: {...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300'}});
    }

    // ---- togsett ----
    const code = (url.searchParams.get('stasjon') || '').toUpperCase();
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
