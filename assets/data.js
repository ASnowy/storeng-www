// www.storeng.eu – henter vær (MET Norway / yr) og togavganger (Entur) rett fra nettleseren.
// Ingen server og ingen nøkler: begge API-ene tillater kall fra nettsider (CORS).
// Svarene mellomlagres i sessionStorage så vi ikke spør oftere enn dataene endres.
'use strict';

const LOC = {name: 'Lillestrøm sentrum', lat: 59.9527, lon: 11.0447};
// Steder rundt byen som vises på kartet
const POINTS = [
  ['Kjeller', 59.9705, 11.0390], ['Strømmen', 59.9466, 11.0058], ['Skjetten', 59.9690, 10.9960],
  ['Lørenskog', 59.9300, 10.9630], ['Fetsund', 59.9297, 11.1590], ['Leirsund', 59.9930, 11.1050],
  ['Nitteberg', 59.9810, 11.0010], ['Skedsmokorset', 60.0060, 11.0350],
];
const MET = 'https://api.met.no/weatherapi';
const TZ = 'Europe/Oslo';

// ---------- tid i norsk tidssone uansett hvor den besøkende er ----------
const hm = s => new Date(s).toLocaleTimeString('no-NO', {hour: '2-digit', minute: '2-digit', timeZone: TZ});
const osloDate = d => new Intl.DateTimeFormat('sv-SE', {timeZone: TZ}).format(new Date(d));          // 2026-12-14
const osloHour = d => Number(new Intl.DateTimeFormat('en-GB', {hour: '2-digit', hourCycle: 'h23', timeZone: TZ}).format(new Date(d)));
const weekday = d => new Date(d).toLocaleDateString('no-NO', {weekday: 'long', timeZone: TZ});
function osloOffset(dateStr) {   // «+01:00» / «+02:00» for datoen
  const p = new Intl.DateTimeFormat('en', {timeZone: TZ, timeZoneName: 'shortOffset'})
    .formatToParts(new Date(dateStr + 'T12:00:00Z')).find(x => x.type === 'timeZoneName').value; // GMT+1
  const m = p.match(/GMT([+-])(\d+)(?::(\d+))?/);
  return m ? `${m[1]}${m[2].padStart(2, '0')}:${(m[3] || '00').padStart(2, '0')}` : '+01:00';
}

// ---------- mellomlagret henting ----------
async function getJSON(url, ttl, opts) {
  const key = 'c:' + url + (opts && opts.body ? opts.body : '');
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (hit && Date.now() - hit.t < ttl * 1000) return hit.d;
  } catch (e) { /* ingen lagring tilgjengelig – helt greit */ }
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${new URL(url).host} svarte ${r.status}`);
  const d = await r.json();
  try { sessionStorage.setItem(key, JSON.stringify({t: Date.now(), d})); } catch (e) { /* full eller blokkert */ }
  return d;
}
const ll = (lat, lon) => `lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;

// ---------- vær ----------
function nowFrom(nc, first) {
  const det = Object.assign({}, first.data.instant.details);
  let sym = first.data.next_1_hours?.summary?.symbol_code, rate = null;
  const n0 = nc?.properties?.timeseries?.[0]?.data;
  if (n0) {
    Object.assign(det, n0.instant.details);
    sym = n0.next_1_hours?.summary?.symbol_code || sym;
    rate = n0.instant.details.precipitation_rate ?? null;
  }
  return {temp: det.air_temperature, feels: det.apparent_air_temperature, wind: det.wind_speed,
    gust: det.wind_speed_of_gust, dir: det.wind_from_direction, humidity: det.relative_humidity,
    pressure: det.air_pressure_at_sea_level, cloud: det.cloud_area_fraction, fog: det.fog_area_fraction,
    dew: det.dew_point_temperature, uv: det.ultraviolet_index_clear_sky, symbol: sym, rate};
}
function hoursFrom(ts, n = 48) {
  const out = [];
  for (const e of ts) {
    const n1 = e.data.next_1_hours; if (!n1) break;
    const i = e.data.instant.details;
    out.push({t: e.time, temp: i.air_temperature, symbol: n1.summary.symbol_code,
      precip: n1.details.precipitation_amount ?? 0, pmax: n1.details.precipitation_amount_max,
      wind: i.wind_speed, gust: i.wind_speed_of_gust, dir: i.wind_from_direction,
      cloud: i.cloud_area_fraction, pressure: i.air_pressure_at_sea_level});
    if (out.length >= n) break;
  }
  return out;
}
function daysFrom(ts, n = 8) {
  const days = {};
  for (const e of ts) {
    const k = osloDate(e.time), h = osloHour(e.time);
    const d = days[k] ||= {temps: [], precip: 0, wind: 0, gust: 0, syms: [], covered: 0};
    const i = e.data.instant.details, n1 = e.data.next_1_hours, n6 = e.data.next_6_hours;
    if (i.air_temperature != null) d.temps.push(i.air_temperature);
    d.wind = Math.max(d.wind, i.wind_speed || 0); d.gust = Math.max(d.gust, i.wind_speed_of_gust || 0);
    if (n1) { d.precip += n1.details.precipitation_amount || 0; d.covered += 1; }
    else if (n6) { d.precip += n6.details.precipitation_amount || 0; d.covered += 6; }
    if (n6) {
      for (const k2 of ['air_temperature_min', 'air_temperature_max'])
        if (n6.details[k2] != null) d.temps.push(n6.details[k2]);
      d.syms.push([h, n6.summary.symbol_code]);
    }
  }
  const pick = (syms, target) => syms.length ? syms.reduce((a, b) =>
    Math.min(Math.abs(b[0] - target), 24 - Math.abs(b[0] - target)) < Math.min(Math.abs(a[0] - target), 24 - Math.abs(a[0] - target)) ? b : a)[1] : null;
  return Object.keys(days).sort().filter(k => days[k].temps.length).slice(0, n).map(k => {
    const d = days[k];
    return {date: k, min: Math.min(...d.temps), max: Math.max(...d.temps), precip: Math.round(d.precip * 10) / 10,
      wind: d.wind, gust: d.gust, symbol: pick(d.syms, 12), night: pick(d.syms, 0), partial: d.covered < 18};
  });
}
async function sunFor(date) {
  const q = `${ll(LOC.lat, LOC.lon)}&date=${date}&offset=${encodeURIComponent(osloOffset(date))}`;
  const [s, m] = await Promise.all([getJSON(`${MET}/sunrise/3.0/sun?${q}`, 21600), getJSON(`${MET}/sunrise/3.0/moon?${q}`, 21600)]);
  const S = s.properties, M = m.properties;
  return {rise: S.sunrise?.time, set: S.sunset?.time, noon_elev: S.solarnoon?.disc_centre_elevation,
    moonrise: M.moonrise?.time, moonset: M.moonset?.time, moonphase: M.moonphase};
}
async function pointFor([name, lat, lon]) {
  try {
    const d = await getJSON(`${MET}/locationforecast/2.0/compact?${ll(lat, lon)}`, 1800);
    const e = d.properties.timeseries[0].data;
    return {name, lat, lon, temp: e.instant.details.air_temperature, wind: e.instant.details.wind_speed,
      symbol: e.next_1_hours?.summary?.symbol_code, precip: e.next_1_hours?.details?.precipitation_amount};
  } catch (e) { return null; }
}
// Lett utgave for forsiden: bare nå-verdier
async function weatherNow() {
  const [lf, nc] = await Promise.all([
    getJSON(`${MET}/locationforecast/2.0/complete?${ll(LOC.lat, LOC.lon)}`, 1800),
    getJSON(`${MET}/nowcast/2.0/complete?${ll(LOC.lat, LOC.lon)}`, 300).catch(() => null)]);
  const ts = lf.properties.timeseries;
  return {now: nowFrom(nc, ts[0]), today: daysFrom(ts, 1)[0]};
}
async function weatherAll() {
  const today = osloDate(Date.now()), tomorrow = osloDate(Date.now() + 86400000);
  const [lf, nc, sToday, sTomorrow, points] = await Promise.all([
    getJSON(`${MET}/locationforecast/2.0/complete?${ll(LOC.lat, LOC.lon)}`, 1800),
    getJSON(`${MET}/nowcast/2.0/complete?${ll(LOC.lat, LOC.lon)}`, 300).catch(() => null),
    sunFor(today).catch(() => null), sunFor(tomorrow).catch(() => null),
    Promise.all(POINTS.map(pointFor))]);
  const ts = lf.properties.timeseries;
  return {
    fetched: new Date().toISOString(), updated: lf.properties.meta.updated_at, home: LOC,
    now: nowFrom(nc, ts[0]),
    nowcast: (nc?.properties?.timeseries || []).filter(e => e.data.instant.details.precipitation_rate != null)
      .map(e => ({t: e.time, rate: e.data.instant.details.precipitation_rate})),
    radar: nc?.properties?.meta?.radar_coverage,
    hours: hoursFrom(ts), days: daysFrom(ts), sun: {today: sToday, tomorrow: sTomorrow},
    points: points.filter(Boolean),
  };
}

// ---------- værsymboler og tekst ----------
const ICON = s => s ? `https://cdn.jsdelivr.net/gh/metno/weathericons@main/weather/svg/${s}.svg` : '';
const NAMES = {clearsky: 'Klarvær', fair: 'Lettskyet', partlycloudy: 'Delvis skyet', cloudy: 'Skyet', fog: 'Tåke',
  lightrain: 'Lett regn', rain: 'Regn', heavyrain: 'Kraftig regn', lightrainshowers: 'Lette regnbyger', rainshowers: 'Regnbyger', heavyrainshowers: 'Kraftige regnbyger',
  lightsleet: 'Lett sludd', sleet: 'Sludd', heavysleet: 'Kraftig sludd', lightsleetshowers: 'Lette sluddbyger', sleetshowers: 'Sluddbyger', heavysleetshowers: 'Kraftige sluddbyger',
  lightsnow: 'Lett snø', snow: 'Snø', heavysnow: 'Kraftig snø', lightsnowshowers: 'Lette snøbyger', snowshowers: 'Snøbyger', heavysnowshowers: 'Kraftige snøbyger'};
function sname(s) {
  if (!s) return ''; let b = s.replace(/_(day|night|polartwilight)$/, ''), t = false;
  if (b.endsWith('andthunder')) { t = true; b = b.replace('andthunder', ''); }
  return (NAMES[b] || b) + (t ? ' og torden' : '');
}
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const r1 = v => v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('no-NO');
const r0 = v => v == null ? '–' : Math.round(v).toLocaleString('no-NO');

// ---------- tog (Entur Journey Planner v3) ----------
const ENTUR = 'https://api.entur.io/journey-planner/v3/graphql';
const LIL = 'NSR:StopPlace:62339', OSL = 'NSR:StopPlace:59872';
const NT = 'NSR:StopPlace:58404';   // Nationaltheatret: avgangstid der vises under tog Oslo S → Lillestrøm som kommer vestfra
const ROUTES = [['lil-osl', 'Lillestrøm', 'Oslo S', LIL, OSL], ['osl-lil', 'Oslo S', 'Lillestrøm', OSL, LIL]];
const TQ = `query($id:String!){ stopPlace(id:$id){
 estimatedCalls(numberOfDepartures:60, timeRange:14400, whiteListedModes:[rail], includeCancelledTrips:true){
  aimedDepartureTime expectedDepartureTime realtime cancellation occupancyStatus
  quay{ publicCode } destinationDisplay{ frontText }
  situations{ id summary{ value language } description{ value language } }
  serviceJourney{ id privateCode line{ publicCode operator{ name } }
   estimatedCalls{ quay{ publicCode stopPlace{ id parent{ id } } } aimedArrivalTime expectedArrivalTime aimedDepartureTime expectedDepartureTime cancellation forAlighting } }
 } } }`;
const isStop = (s, sp) => s.id === sp || s.parent?.id === sp;
const txt = ml => !ml || !ml.length ? '' : (ml.find(m => /^(no|nb)/.test(m.language || '')) || ml[0]).value;
function formation(sits) {
  for (const s of sits) {
    const t = `${txt(s.summary)} ${txt(s.description)}`;
    const m = t.match(/(\d+)\s*vogn\w*\s+i stedet for\s+(\d+)/i);
    if (m) return `${m[1]} av ${m[2]} vogner`;
    if (/færre vogner|kortere tog|kort tog|redusert kapasitet/i.test(t)) return 'Kortere tog';
  }
  return null;
}
// ---------- togsett fra Bane NOR (via Cloudflare Worker, se cloudflare/storeng-tog.js) ----------
// Tom adresse = togsett vises ikke (resten av togsiden virker som før).
const BNR_PROXY = 'https://storeng-tog.einar-storeng.workers.dev';
const BNR_CODE = {[LIL]: 'LLS', [OSL]: 'OSL'};
const NS_S = 'http://www.siri.org.uk/siri', NS_TF = 'http://www.funkwerk-itk.com/Siri/TrainFormationExport';
// {tognummer: [{cars, open, fill, type}, …]} – ett element per togsett (TrainPart), fill = verste belegg 1–5
function parseFormations(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), out = {};
  for (const j of doc.getElementsByTagNameNS(NS_S, 'MonitoredVehicleJourney')) {
    const tn = j.getElementsByTagNameNS(NS_S, 'VehicleRef')[0]?.textContent;
    const call = j.getElementsByTagNameNS(NS_S, 'MonitoredCall')[0];
    if (!tn || !call) continue;
    const sets = [];
    for (const part of call.getElementsByTagNameNS(NS_TF, 'TrainPart')) {
      const wagons = [...part.getElementsByTagNameNS(NS_TF, 'Wagon')];
      if (!wagons.length) continue;
      const occ = wagons.map(w => w.getAttribute('occupancy')).filter(v => /^\d+$/.test(v || '')).map(Number);
      const types = [...new Set(wagons.map(w => (w.getAttribute('type') || '').replace(/\D/g, '').slice(0, 2)).filter(Boolean))].sort();
      sets.push({cars: wagons.length, open: wagons.filter(w => (w.getAttribute('state') || '').toUpperCase() === 'OPEN').length,
        fill: occ.length ? Math.max(...occ) : null, type: types.join('/')});
    }
    if (sets.length) out[tn] = sets;
  }
  return out;
}
async function formations(src) {
  const code = BNR_CODE[src];
  if (!BNR_PROXY || !code) return {};
  const key = 'bnr:' + code;
  try { const hit = JSON.parse(sessionStorage.getItem(key) || 'null'); if (hit && Date.now() - hit.t < 60000) return hit.d; } catch (e) { /* ok */ }
  const r = await fetch(`${BNR_PROXY}/?stasjon=${code}`);
  if (!r.ok) throw new Error(`togsett: ${r.status}`);
  const d = parseFormations(await r.text());
  try { sessionStorage.setItem(key, JSON.stringify({t: Date.now(), d})); } catch (e) { /* ok */ }
  return d;
}
function setName(sets) {
  const n = (sets || []).filter(s => s.open > 0).length;
  return !n ? '' : n === 1 ? 'enkelt sett' : n === 2 ? 'dobbelt sett' : `${n} sett`;
}

async function departures(src, dst, n = 8) {
  const body = JSON.stringify({query: TQ, variables: {id: src}});
  const [d, form] = await Promise.all([
    getJSON(ENTUR, 20, {method: 'POST', body, headers: {'Content-Type': 'application/json', 'ET-Client-Name': 'storeng-www'}}),
    formations(src).catch(() => ({}))]);
  if (d.errors) throw new Error(d.errors[0].message);
  const now = Date.now(), out = [], sits = {};
  for (const c of d.data.stopPlace.estimatedCalls) {
    const sj = c.serviceJourney, calls = sj.estimatedCalls;
    const i = calls.findIndex(x => isStop(x.quay.stopPlace, src)); if (i < 0) continue;
    const ai = calls.findIndex((x, k) => k > i && isStop(x.quay.stopPlace, dst) && x.forAlighting !== false); if (ai < 0) continue;
    const arr = calls[ai], lp = sj.line.publicCode.toUpperCase();
    if (lp.startsWith('L') && !lp.startsWith('LX')) continue;            // lokaltoget stopper overalt
    const dep = new Date(c.expectedDepartureTime || c.aimedDepartureTime);
    if (dep < now - 60000) continue;
    const aimed = new Date(c.aimedDepartureTime), arrT = new Date(arr.expectedArrivalTime || arr.aimedArrivalTime);
    const op = sj.line.operator?.name || '';
    // Nationaltheatret før Oslo S (bare tog som kommer vestfra; tog som starter på Oslo S har ingen)
    let nt = null;
    if (src === OSL) {
      const n = calls.slice(0, i).find(x => isStop(x.quay.stopPlace, NT));
      if (n && (n.expectedDepartureTime || n.aimedDepartureTime)) {
        const na = new Date(n.aimedDepartureTime || n.expectedDepartureTime), ne = new Date(n.expectedDepartureTime || n.aimedDepartureTime);
        nt = {time: ne.toISOString(), delay: Math.round((ne - na) / 60000), platform: n.quay.publicCode || ''};
      }
    }
    for (const s of c.situations || []) sits[s.id] = {summary: txt(s.summary), description: txt(s.description)};
    out.push({aimed: aimed.toISOString(), expected: dep.toISOString(), delay: Math.round((dep - aimed) / 60000),
      realtime: c.realtime, cancelled: !!(c.cancellation || arr.cancellation), platform: c.quay.publicCode,
      line: sj.line.publicCode, flytoget: /flytoget/i.test(op) || lp.startsWith('FLY'), to: c.destinationDisplay.frontText,
      train: sj.privateCode, arrival: arrT.toISOString(), arrival_platform: arr.quay.publicCode,
      minutes: Math.round((arrT - dep) / 60000), stops: ai - i - 1, occupancy: c.occupancyStatus || 'noData',
      formation: formation(c.situations || []), sets: form[sj.privateCode] || null, nt});
    if (out.length >= n) break;
  }
  return {deps: out, sits};
}
