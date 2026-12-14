// Togsiden: neste avganger Lillestrøm ⇄ Oslo S (regiontog, flytog og fjerntog – ikke L1 som stopper overalt).
'use strict';
const OCC = {empty: [1, 'Nesten tomt'], manySeatsAvailable: [1, 'Mange ledige seter'], fewSeatsAvailable: [2, 'Få ledige seter'],
  standingRoomOnly: [3, 'Ståplass'], crushedStandingRoomOnly: [4, 'Fullt – trangt'], full: [4, 'Fullt'],
  notAcceptingPassengers: [4, 'Tar ikke passasjerer'], noData: [0, '']};
function rel(s) { const m = Math.round((new Date(s) - Date.now()) / 60000); return m <= 0 ? 'nå' : m < 60 ? `om ${m} min` : ''; }
function el(t, c, h) { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
function lineCls(l) { l = l.toUpperCase(); return l.startsWith('FLY') ? 'FLY' : l.startsWith('RE') ? 'RE' : l.startsWith('R') ? 'R' : l.startsWith('L') ? 'L' : ''; }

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
        <div class="sub2">${x.minutes} min · fremme ${hm(x.arrival)} spor ${esc(x.arrival_platform)}${late ? ` · <span class="${cls}">+${x.delay} min</span>` : ''}${x.realtime ? '' : ' · rutetid'}</div>`));
      const o = OCC[x.occupancy] || OCC.noData;
      row.append(el('div', 'right', `<div class="spor"><span>spor</span>${esc(x.platform)}</div>` +
        (o[0] ? `<div class="occ o${o[0]}" title="${o[1]}"><i></i><i></i><i></i><i></i></div><div class="occlbl">${o[1]}</div>` : '')));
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
