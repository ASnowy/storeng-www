// Togsiden: neste avganger Lillestrøm ⇄ Oslo S (regiontog, flytog og fjerntog – ikke L1 som stopper overalt).
'use strict';
const OCC = {empty: [1, 'Nesten tomt'], manySeatsAvailable: [1, 'Mange ledige seter'], fewSeatsAvailable: [2, 'Få ledige seter'],
  standingRoomOnly: [3, 'Ståplass'], crushedStandingRoomOnly: [4, 'Fullt – trangt'], full: [4, 'Fullt'],
  notAcceptingPassengers: [4, 'Tar ikke passasjerer'], noData: [0, '']};
function rel(s) { const m = Math.round((new Date(s) - Date.now()) / 60000); return m <= 0 ? 'nå' : m < 60 ? `om ${m} min` : ''; }
function el(t, c, h) { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
function lineCls(l) { l = l.toUpperCase(); return l.startsWith('FLY') ? 'FLY' : l.startsWith('RE') ? 'RE' : l.startsWith('R') ? 'R' : l.startsWith('L') ? 'L' : ''; }

// Togsett: ett lite tog-ikon per sett, farget etter hvor fullt det er; stengte sett er grå
const FILL = {1: 'Mye plass', 2: 'Noe plass', 3: 'Lite plass', 4: 'Fullt', 5: 'Fullt'};
const TRAIN = '<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M2 3h27c4.5 0 8 3.4 9 8v2H2z" fill="currentColor"/>' +
  '<rect x="5" y="5.5" width="5" height="3.5" rx=".8" fill="#0d0b09" opacity=".75"/><rect x="12.5" y="5.5" width="5" height="3.5" rx=".8" fill="#0d0b09" opacity=".75"/>' +
  '<rect x="20" y="5.5" width="5" height="3.5" rx=".8" fill="#0d0b09" opacity=".75"/><path d="M28 5.5h2.2c2.4 0 4.3 1.6 5 3.5H28z" fill="#0d0b09" opacity=".75"/>' +
  '<circle cx="9" cy="14" r="1.6" fill="currentColor"/><circle cx="30" cy="14" r="1.6" fill="currentColor"/></svg>';
function setsHtml(x) {
  if (!x.sets || !x.sets.length) return null;
  const open = x.sets.filter(s => s.open > 0), closed = x.sets.length - open.length;
  const cars = open.reduce((a, s) => a + s.open, 0), worst = Math.max(0, ...open.map(s => s.fill || 0));
  const icons = x.sets.map(s => `<span class="trn ${s.open > 0 ? 'f' + (s.fill || 0) : 'closed'}" title="${s.open > 0
    ? `Togsett${s.type ? ' type ' + s.type : ''} · ${s.open} vogner${s.fill ? ' · ' + FILL[s.fill] : ''}` : `Stengt sett (${s.cars} vogner)`}">${TRAIN}</span>`).join('');
  const name = setName(x.sets);
  return `<div class="trns" title="${name}">${icons}</div><div class="occlbl">${name[0].toUpperCase() + name.slice(1)} · ${cars} vogner${closed ? ` · ${closed} stengt` : ''}${worst ? ` · ${FILL[worst]}` : ''}</div>`;
}

async function loadTrains() {
  const box = document.getElementById('wrap'), sitsBox = document.getElementById('sits');
  const res = await Promise.all(ROUTES.map(async ([key, a, b, src, dst]) => {
    try { return {key, a, b, ...(await departures(src, dst))}; }
    catch (e) { return {key, a, b, error: e.message, deps: [], sits: {}}; }
  }));
  box.replaceChildren(); sitsBox.replaceChildren();
  const allSits = {};
  for (const r of res) {
    Object.assign(allSits, r.sits);
    const d = el('section', 'dir');
    d.append(el('h2', '', `${esc(r.a)} <span class="arrow">→</span> ${esc(r.b)}`));
    if (r.error) d.append(el('div', 'err', 'Fikk ikke hentet avganger: ' + esc(r.error)));
    else if (!r.deps.length) d.append(el('div', 'err', 'Ingen avganger de neste timene.'));
    r.deps.forEach((x, i) => {
      const late = x.delay >= 1 && !x.cancelled, cls = x.delay >= 5 ? 'vlate' : 'late';
      const row = el('div', 'dep' + (i === 0 && !x.cancelled ? ' first' : '') + (x.cancelled ? ' cx' : ''));
      row.append(el('div', 'tm', (late ? `<s>${hm(x.aimed)}</s>` : '') +
        `<span class="${late ? cls : ''}">${hm(x.expected)}</span><small class="rel" data-t="${x.expected}">${x.cancelled ? '' : rel(x.expected)}</small>`));
      const tags = (x.cancelled ? '<span class="tag cx">INNSTILT</span>' : '') +
        (x.flytoget ? '<span class="tag fly">Flytoget · egen billett</span>' : '') +
        (x.stops >= 3 ? `<span class="tag slow">${x.stops} stopp</span>` : '') +
        (x.formation ? `<span class="tag short">⚠ ${esc(x.formation)}</span>` : '');
      row.append(el('div', 'mid', `<b><span class="ln ${lineCls(x.line)}">${esc(x.line)}</span>${esc(x.to)}</b>${tags}
        <div class="sub2">${x.minutes} min · fremme ${hm(x.arrival)} spor ${esc(x.arrival_platform)}${late ? ` · <span class="${cls}">+${x.delay} min</span>` : ''}${x.realtime ? '' : ' · rutetid'}</div>` +
        (x.nt ? `<div class="nt">↳ Nationaltheatret <b>${hm(x.nt.time)}</b>${x.nt.platform ? ` spor ${esc(x.nt.platform)}` : ''}` +
          `${x.nt.delay >= 1 ? ` <span class="${x.nt.delay >= 5 ? 'vlate' : 'late'}">+${x.nt.delay}</span>` : ''}</div>` : '')));
      const o = OCC[x.occupancy] || OCC.noData, sh = setsHtml(x);
      row.append(el('div', 'right', `<div class="spor"><span>spor</span>${esc(x.platform)}</div>` +
        (sh || (o[0] ? `<div class="occ o${o[0]}" title="${o[1]}"><i></i><i></i><i></i><i></i></div><div class="occlbl">${o[1]}</div>` : ''))));
      d.append(row);
    });
    box.append(d);
  }
  const seen = new Set();
  for (const x of Object.values(allSits)) {
    const k = x.summary + '|' + x.description; if (seen.has(k)) continue; seen.add(k);
    sitsBox.append(el('div', 'sit', `<b>⚠ ${esc(x.summary)}</b>${esc(x.description)}`));
  }
  document.getElementById('meta').textContent = `Sanntid fra Entur · oppdatert ${hm(Date.now())} · oppdateres hvert 30. sekund`;
}
setInterval(() => document.querySelectorAll('.rel').forEach(e => { if (e.textContent) e.textContent = rel(e.dataset.t); }), 10000);
loadTrains(); setInterval(loadTrains, 30000);
