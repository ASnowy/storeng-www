// Værsiden: tegner himmel, fliser, radar-kart, 90-minutters nedbør, 7 dager og 48 timer.
'use strict';
function kind(s){s=s||'';return /snow/.test(s)?'snow':/sleet/.test(s)?'sleet':/rain/.test(s)?'rain':'none'}
const DIRS=['nord','nordøst','øst','sørøst','sør','sørvest','vest','nordvest'];
const dirName=d=>d==null?'':DIRS[Math.round(d/45)%8];
function beaufort(v){const t=[[0.3,'Stille'],[1.6,'Flau vind'],[3.4,'Svak vind'],[5.5,'Lett bris'],[8,'Laber bris'],[10.8,'Frisk bris'],[13.9,'Liten kuling'],[17.2,'Stiv kuling'],[20.8,'Sterk kuling'],[24.5,'Liten storm'],[28.5,'Full storm'],[32.7,'Sterk storm'],[1e9,'Orkan']];
 for(const[x,n]of t)if(v<x)return n}

// ---------- solposisjon (NOAA, forenklet) ----------
function sunElev(date,lat,lon){
 const rad=Math.PI/180,jd=date/86400000+2440587.5,n=jd-2451545.0;
 const L=(280.46+0.9856474*n)%360,g=(357.528+0.9856003*n)%360;
 const lam=L+1.915*Math.sin(g*rad)+0.02*Math.sin(2*g*rad),eps=23.439-0.0000004*n;
 const dec=Math.asin(Math.sin(eps*rad)*Math.sin(lam*rad));
 const ra=Math.atan2(Math.cos(eps*rad)*Math.sin(lam*rad),Math.cos(lam*rad))/rad;
 const gmst=(18.697374558+24.06570982441908*n)%24, lst=(gmst*15+lon)%360;
 const ha=((lst-ra+540)%360-180)*rad;
 return Math.asin(Math.sin(lat*rad)*Math.sin(dec)+Math.cos(lat*rad)*Math.cos(dec)*Math.cos(ha))/rad}
function phaseOfDay(e){return e>6?'Dag':e>0?'Lav sol':e>-6?'Skumring':e>-12?'Nautisk skumring':e>-18?'Astronomisk skumring':'Natt'}

// ---------- himmelscenen ----------
function lerp(a,b,t){return a+(b-a)*t}
function mix(c1,c2,t){const p=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));const a=p(c1),b=p(c2);
 return '#'+a.map((v,i)=>Math.round(lerp(v,b[i],t)).toString(16).padStart(2,'0')).join('')}
function skyColors(e,cloud){
 // [topp, bunn] for natt → skumring → dag
 let top,bot;
 if(e<=-12){top='#05070f';bot='#121a33'}
 else if(e<=-4){const t=(e+12)/8;top=mix('#05070f','#1b2350',t);bot=mix('#121a33','#7a4d72',t)}
 else if(e<=2){const t=(e+4)/6;top=mix('#1b2350','#3f6fb5',t);bot=mix('#7a4d72','#f0a86a',t)}
 else if(e<=10){const t=(e-2)/8;top=mix('#3f6fb5','#3f8ee0',t);bot=mix('#f0a86a','#a9d4f5',t)}
 else{top='#3f8ee0';bot='#a9d4f5'}
 const c=Math.min(1,(cloud||0)/100)*0.75, grey=e>0?'#7d8794':e>-6?'#3a3f4d':'#14171f';
 return [mix(top,grey,c),mix(bot,grey,c*0.9)]}
function rnd(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647}
function scene(D){
 const W=800,H=360,now=new Date(),lat=D.home.lat,lon=D.home.lon,n=D.now;
 const e=sunElev(now,lat,lon),[ct,cb]=skyColors(e,n.cloud),R=rnd(7);
 const S=D.sun.today||{};
 let s=`<svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ct}"/><stop offset="1" stop-color="${cb}"/></linearGradient>
 <radialGradient id="sunG"><stop offset="0" stop-color="#fff7c2"/><stop offset=".35" stop-color="#ffd84a"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>
 <radialGradient id="moonG"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <filter id="blur"><feGaussianBlur stdDeviation="6"/></filter>
 <style>.fl{animation:sfall linear infinite}.rn{animation:rfall linear infinite}.cl{animation:drift linear infinite}
 .tw{animation:tw 3s ease-in-out infinite}.bolt{animation:bolt 7s infinite}
 @keyframes sfall{from{transform:translate(0,-30px)}to{transform:translate(var(--dx),${H+30}px)}}
 @keyframes rfall{from{transform:translate(0,-40px)}to{transform:translate(var(--dx),${H+40}px)}}
 @keyframes drift{from{transform:translateX(-260px)}to{transform:translateX(${W+60}px)}}
 @keyframes tw{50%{opacity:.25}} @keyframes bolt{0%,93%,100%{opacity:0}94%,96%{opacity:1}95%{opacity:.2}}</style></defs>
 <rect width="${W}" height="${H}" fill="url(#sg)"/>`;
 // stjerner når det er mørkt og ikke helt overskyet
 if(e<-6&&(n.cloud??100)<85){const k=Math.round(70*(1-(n.cloud||0)/100));
  for(let i=0;i<k;i++)s+=`<circle class="tw" cx="${R()*W}" cy="${R()*H*0.62}" r="${R()*1.2+.3}" fill="#fff" opacity="${.4+R()*.6}" style="animation-delay:-${(R()*3).toFixed(1)}s"/>`}
 // solbanen: opp → ned som en bue; posisjonen langs buen etter klokka
 const rise=S.rise?new Date(S.rise):null,set=S.set?new Date(S.set):null;
 const arcY=H*0.78,arcH=H*0.55, x0=W*0.08,x1=W*0.92;
 if(rise&&set){s+=`<path d="M${x0} ${arcY} Q${W/2} ${arcY-arcH*2} ${x1} ${arcY}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-dasharray="3 6"/>`}
 if(e>-1&&rise&&set){
  const f=Math.min(1,Math.max(0,(now-rise)/(set-rise))),x=lerp(x0,x1,f),y=arcY-arcH*4*f*(1-f);
  const dim=Math.min(1,(n.cloud||0)/100);
  s+=`<circle cx="${x}" cy="${y}" r="70" fill="url(#sunG)" opacity="${1-dim*.6}"/><circle cx="${x}" cy="${y}" r="22" fill="#ffe36b" opacity="${1-dim*.55}"/>`;
 }else if(e<=-1){
  // månen: fase fra MET (0=ny, 90=første kvarter, 180=full, 270=siste kvarter)
  const ph=(S.moonphase??180),mx=W*0.78,my=H*0.2,r=20;
  const ill=(1-Math.cos(ph*Math.PI/180))/2, dx=(ph<180?-1:1)*2*r*ill;  // skyggen flyttes bort etter hvert som månen fylles
  s+=`<clipPath id="mc"><circle cx="${mx}" cy="${my}" r="${r}"/></clipPath>
   <circle cx="${mx}" cy="${my}" r="60" fill="url(#moonG)" opacity="${.25+ill*.6}"/>
   <circle cx="${mx}" cy="${my}" r="${r}" fill="#f4f1e3"/>
   <circle cx="${mx+dx}" cy="${my}" r="${r}" fill="#1c2233" opacity=".92" clip-path="url(#mc)"/>`;
 }
 // skyer etter skydekke
 const cl=n.cloud||0, nc=Math.round(cl/100*9), cc=e>0?(cl>80?'#c9ced6':'#ffffff'):(e>-6?'#6c7186':'#3a3f50');
 for(let i=0;i<nc;i++){const y=R()*H*0.45+10,sc=.6+R()*1.1,dur=90+R()*120,op=.55+R()*.35;
  s+=`<g class="cl" style="animation-duration:${dur.toFixed(0)}s;animation-delay:-${(R()*dur).toFixed(0)}s"><g transform="translate(0 ${y}) scale(${sc})" opacity="${op}" fill="${cc}" filter="url(#blur)">
   <ellipse cx="80" cy="40" rx="80" ry="26"/><ellipse cx="130" cy="28" rx="55" ry="30"/><ellipse cx="45" cy="30" rx="40" ry="22"/></g></g>`}
 // tåke
 if((n.fog||0)>20||/fog/.test(n.symbol||''))s+=`<rect y="${H*0.45}" width="${W}" height="${H*0.55}" fill="#cfd5dd" opacity=".35" filter="url(#blur)"/>`;
 // byen (silhuett)
 const bc=e>0?'#2a3342':'#0b0e15', win=e<2;
 let bx=0; const RB=rnd(3);
 s+=`<g fill="${bc}">`;
 while(bx<W){const bw=30+RB()*60,bh=40+RB()*90;s+=`<rect x="${bx}" y="${H-bh}" width="${bw}" height="${bh}"/>`;
  if(win)for(let wy=H-bh+10;wy<H-8;wy+=14)for(let wx=bx+6;wx<bx+bw-8;wx+=12)if(RB()<.28)s+=`<rect x="${wx}" y="${wy}" width="5" height="7" fill="#ffd27a" opacity=".75"/>`;
  bx+=bw+2+RB()*6}
 s+=`</g>`;
 // nedbør: intensitet fra nowcast (mm/t), type fra symbolet
 const kd=kind(n.symbol), rate=n.rate??(D.hours[0]||{}).precip??0, tilt=Math.max(-60,Math.min(60,(n.wind||0)*8))*(Math.sin(((n.dir||0)+180)*Math.PI/180)<0?-1:1);
 if(kd!=='none'||rate>0){const k=kd==='none'?'rain':kd,cnt=Math.round(Math.min(180,(k==='snow'?60:30)+rate*60));
  for(let i=0;i<cnt;i++){const x=R()*W*1.1-W*0.05,d=(k==='snow'?6+R()*6:0.7+R()*0.5),dl=(R()*d).toFixed(2),fl=k==='snow'||(k==='sleet'&&R()<.5);
   if(fl)s+=`<circle class="fl" cx="${x}" cy="0" r="${1.5+R()*2}" fill="#fff" opacity="${.6+R()*.4}" style="--dx:${tilt*2}px;animation-duration:${d.toFixed(2)}s;animation-delay:-${dl}s"/>`;
   else s+=`<line class="rn" x1="${x}" y1="0" x2="${x+tilt*0.15}" y2="14" stroke="#cfe3ff" stroke-width="1.4" opacity=".65" style="--dx:${tilt}px;animation-duration:${d.toFixed(2)}s;animation-delay:-${dl}s"/>`}}
 if(/thunder/.test(n.symbol||''))s+=`<path class="bolt" d="M${W*.42} 30 l-30 90 h26 l-22 80 l60 -110 h-28 l22 -60z" fill="#fff6a8"/>`;
 return s+'</svg>'}

function renderSky(D){
 const n=D.now,e=sunElev(new Date(),D.home.lat,D.home.lon);
 const S=D.sun.today||{};
 let daylight='';if(S.rise&&S.set){const m=Math.round((new Date(S.set)-new Date(S.rise))/60000);daylight=`${Math.floor(m/60)} t ${m%60} min dagslys`}
 const tcls=n.temp<0?'neg':'pos';
 document.getElementById('sky').innerHTML=scene(D)+`<div class="over">
  <div class="place">📍 ${esc(D.home.name)} · ${weekday(Date.now())} kl. ${hm(Date.now())}</div>
  <div class="big"><img class="icon" src="${ICON(n.symbol)}" alt=""><div class="temp ${tcls}">${r1(n.temp)}°</div></div>
  <div class="desc">${esc(sname(n.symbol))}${n.rate>0?` · ${r1(n.rate)} mm/t`:''}</div>
  <div class="feel">Føles som ${r0(n.feels)}° · ${beaufort(n.wind||0).toLowerCase()} fra ${dirName(n.dir)}</div>
  <div class="phase">
   <span class="chip">${e>0?'☀️':e>-6?'🌇':'🌙'} ${phaseOfDay(e)} · sola ${r0(e)}°</span>
   ${S.rise?`<span class="chip">🌅 ${hm(S.rise)} – 🌇 ${hm(S.set)}</span>`:''}
   ${daylight?`<span class="chip">⏱ ${daylight}</span>`:''}
   <span class="chip">☁️ ${r0(n.cloud)} % skydekke</span>
  </div></div>`}

// ---------- fliser ----------
function windSvg(dir,v){ // pila peker dit vinden blåser
 const a=((dir||0)+180)%360;
 return `<svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="29" fill="none" stroke="#333a46" stroke-width="2"/>
 ${['N','Ø','S','V'].map((t,i)=>`<text x="${32+Math.sin(i*Math.PI/2)*22}" y="${32-Math.cos(i*Math.PI/2)*22+4}" font-size="9" fill="#8b93a1" text-anchor="middle">${t}</text>`).join('')}
 <g transform="rotate(${a} 32 32)"><path d="M32 12 l8 16 h-5 v18 h-6 v-18 h-5z" fill="#3b82f6"/></g></svg>`}
function gauge(v,max,col){const f=Math.max(0,Math.min(1,(v||0)/max)),A=Math.PI*f,x=32-26*Math.cos(A),y=36-26*Math.sin(A);
 return `<svg viewBox="0 0 64 40" width="74" height="46"><path d="M6 36 A26 26 0 0 1 58 36" fill="none" stroke="#2a2f3a" stroke-width="7" stroke-linecap="round"/>
 <path d="M6 36 A26 26 0 0 ${f>0?1:0} ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round"/></svg>`}
function sunArc(D){const S=D.sun.today||{};if(!S.rise)return'';
 const now=new Date(),r=new Date(S.rise),st=new Date(S.set),f=Math.max(0,Math.min(1,(now-r)/(st-r)));
 const x=6+f*88,y=34-28*4*f*(1-f),up=now>r&&now<st;
 return `<svg viewBox="0 0 100 40" width="100%" height="44"><path d="M6 34 Q50 -22 94 34" fill="none" stroke="#3a4150" stroke-dasharray="2 3"/>
  <line x1="0" y1="34" x2="100" y2="34" stroke="#3a4150"/><circle cx="${x}" cy="${up?y:34}" r="5" fill="${up?'#ffd84a':'#555c6b'}"/></svg>`}
function moonName(p){if(p==null)return'';const t=[[11,'Nymåne'],[79,'Voksende månesigd'],[101,'Første kvarter'],[169,'Voksende måne'],[191,'Fullmåne'],[259,'Minkende måne'],[281,'Siste kvarter'],[349,'Minkende månesigd'],[361,'Nymåne']];for(const[x,n]of t)if(p<x)return n}
function moonIcon(p){if(p==null)return'🌙';return['🌑','🌒','🌓','🌔','🌕','🌖','🌗','🌘'][Math.round(p/45)%8]}
function renderTiles(D){
 const n=D.now,h=D.hours,S=D.sun.today||{},T=D.sun.tomorrow||{};
 const p3=h[3]?.pressure, dp=(p3!=null&&n.pressure!=null)?p3-n.pressure:0;
 const trend=dp>0.6?'↗ stiger':dp<-0.6?'↘ synker':'→ stabilt';
 const next=new Date()<new Date(S.set||0)?`Ned ${hm(S.set)}`:(T.rise?`Opp i morgen ${hm(T.rise)}`:'');
 document.getElementById('tiles').innerHTML=`
 <div class="tile"><div class="lbl">Vind</div><div class="trow"><div><div class="val">${r1(n.wind)}<small>m/s</small></div>
   <div class="note" style="margin-top:4px">Kast ${r1(n.gust)} m/s</div></div>${windSvg(n.dir,n.wind)}</div>
   <div class="note">${beaufort(n.wind||0)} fra ${dirName(n.dir)}</div></div>
 <div class="tile"><div class="lbl">Luftfuktighet</div><div class="trow"><div class="val">${r0(n.humidity)}<small>%</small></div>${gauge(n.humidity,100,'#38bdf8')}</div>
   <div class="note">Duggpunkt ${r1(n.dew)}°</div></div>
 <div class="tile"><div class="lbl">Lufttrykk</div><div class="val">${r0(n.pressure)}<small>hPa</small></div>
   <div class="note">${trend} neste 3 timer${n.pressure<1000?' · lavtrykk':n.pressure>1025?' · høytrykk':''}</div></div>
 <div class="tile"><div class="lbl">Sol</div>${sunArc(D)}
   <div class="note">🌅 ${S.rise?hm(S.rise):'–'} · 🌇 ${S.set?hm(S.set):'–'}<br>${next}${S.noon_elev!=null?` · maks ${r1(S.noon_elev)}°`:''}</div></div>
 <div class="tile"><div class="lbl">Månen</div><div class="val" style="font-size:38px">${moonIcon(S.moonphase)}</div>
   <div class="note">${moonName(S.moonphase)}${S.moonrise?`<br>Opp ${hm(S.moonrise)}`:''}${S.moonset?` · ned ${hm(S.moonset)}`:''}</div></div>
 <div class="tile"><div class="lbl">UV (klar himmel)</div><div class="trow"><div class="val">${r1(n.uv)}</div>${gauge(n.uv,11,n.uv>=6?'#ef4444':n.uv>=3?'#f59e0b':'#22c55e')}</div>
   <div class="note">${(n.uv||0)<3?'Lav – ingen beskyttelse nødvendig':(n.uv<6?'Moderat':'Høy')}</div></div>`}

// ---------- nedbør neste 90 min ----------
function renderNowcast(D){
 const el=document.getElementById('nc'),nc=D.nowcast||[];
 if(!nc.length){el.innerHTML='<div class="msg">Ingen radardata akkurat nå</div>';return}
 const kd=kind(D.now.symbol)==='snow'?'snow':'';
 const wet=nc.map(x=>x.rate>0.05);let msg;
 if(wet.every(Boolean))msg=`${kd?'Snø':'Nedbør'} hele neste ${Math.round(nc.length*5)} min`;
 else if(!wet.some(Boolean))msg='Opphold de neste 90 minuttene ☂️✕';
 else if(wet[0]){const i=wet.indexOf(false);msg=`${kd?'Snøen':'Nedbøren'} gir seg om ca. ${i*5} min`}
 else{const i=wet.indexOf(true);msg=`${kd?'Snø':'Nedbør'} om ca. ${i*5} min`}
 const mx=Math.max(1,...nc.map(x=>x.rate));
 el.innerHTML=`<div class="msg">${msg}</div><div class="ncbars">${nc.map(x=>`<i class="${x.rate<=0.05?'zero':kd}" style="height:${Math.max(2,x.rate/mx*100)}%" title="${hm(x.t)}: ${r1(x.rate)} mm/t"></i>`).join('')}</div>
 <div class="ncax"><span>Nå</span><span>${hm(nc[Math.floor(nc.length/2)].t)}</span><span>${hm(nc[nc.length-1].t)}</span></div>
 <div class="meta" style="margin-top:6px">Radar: ${D.radar==='ok'?'god dekning':esc(D.radar||'ukjent')} · maks ${r1(Math.max(...nc.map(x=>x.rate)))} mm/t</div>`}

// ---------- 48 timer ----------
function renderChart(D){
 const h=D.hours;if(!h.length)return;
 const W=Math.max(820,h.length*22),H=250,pl=34,pr=34,pt=40,pb=48,cw=(W-pl-pr)/h.length;
 const temps=h.map(x=>x.temp),tmin=Math.floor(Math.min(...temps)-1),tmax=Math.ceil(Math.max(...temps)+1);
 const pm=Math.max(2,...h.map(x=>x.pmax||x.precip));
 const ty=t=>pt+(tmax-t)/(tmax-tmin)*(H-pt-pb), py=p=>(H-pb)-p/pm*(H-pt-pb)*0.55, x=i=>pl+cw*i+cw/2;
 let s=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
 // natt-skygge
 h.forEach((v,i)=>{const e=sunElev(new Date(v.t),D.home.lat,D.home.lon);if(e<-0.8)s+=`<rect x="${pl+cw*i}" y="${pt-8}" width="${cw+0.5}" height="${H-pt-pb+8}" fill="#000" opacity="${e<-6?.35:.18}"/>`});
 // døgnskifte
 h.forEach((v,i)=>{const d=new Date(v.t);if(osloHour(d)===0){s+=`<line x1="${pl+cw*i}" x2="${pl+cw*i}" y1="${pt-30}" y2="${H-pb+30}" stroke="rgba(236,230,220,.18)"/>
  <text x="${pl+cw*i+4}" y="${pt-22}" fill="#ece6dc" font-size="12" font-weight="600">${weekday(d)}</text>`}});
 // nullgradslinje og akse
 for(let t=tmin;t<=tmax;t++){if((tmax-tmin)>8&&t%2)continue;s+=`<text x="${pl-6}" y="${ty(t)+4}" fill="#6b7280" font-size="10" text-anchor="end">${t}°</text>`;
  s+=`<line x1="${pl}" x2="${W-pr}" y1="${ty(t)}" y2="${ty(t)}" stroke="${t===0?'#8a8278':'rgba(236,230,220,.07)'}" ${t===0?'stroke-dasharray="4 4"':''}/>`}
 // nedbør
 h.forEach((v,i)=>{if(v.pmax>v.precip)s+=`<rect x="${x(i)-cw*0.32}" y="${py(v.pmax)}" width="${cw*0.64}" height="${(H-pb)-py(v.pmax)}" fill="#3b82f6" opacity=".25"/>`;
  if(v.precip>0)s+=`<rect x="${x(i)-cw*0.32}" y="${py(v.precip)}" width="${cw*0.64}" height="${(H-pb)-py(v.precip)}" fill="${kind(v.symbol)==='snow'?'#cfe8ff':'#3b82f6'}"/>`});
 // temperaturlinje (rød over 0, blå under)
 const pts=h.map((v,i)=>`${x(i).toFixed(1)},${ty(v.temp).toFixed(1)}`).join(' ');
 const z=Math.max(pt-8,Math.min(H-pb,ty(0)));
 s+=`<defs><clipPath id="warm"><rect x="0" y="0" width="${W}" height="${z}"/></clipPath><clipPath id="cold"><rect x="0" y="${z}" width="${W}" height="${H}"/></clipPath></defs>
  <polyline points="${pts}" fill="none" stroke="#ef4444" stroke-width="2.5" clip-path="url(#warm)" stroke-linejoin="round"/>
  <polyline points="${pts}" fill="none" stroke="#60a5fa" stroke-width="2.5" clip-path="url(#cold)" stroke-linejoin="round"/>`;
 // ikoner, temperatur, klokke, vind
 h.forEach((v,i)=>{const d=new Date(v.t);if(i%2===0){
   s+=`<image href="${ICON(v.symbol)}" x="${x(i)-13}" y="${ty(v.temp)-36}" width="26" height="26"/>`;
   s+=`<text x="${x(i)}" y="${ty(v.temp)-38}" fill="${v.temp<0?'#93c5fd':'#fca5a5'}" font-size="11" text-anchor="middle" font-weight="700">${Math.round(v.temp)}°</text>`;
   s+=`<text x="${x(i)}" y="${H-pb+16}" fill="#8b93a1" font-size="11" text-anchor="middle">${String(osloHour(d)).padStart(2,'0')}</text>`;
   s+=`<g transform="translate(${x(i)} ${H-pb+31}) rotate(${((v.dir||0)+180)%360})"><path d="M0 -6 l4 8 h-8z" fill="#64748b"/></g>`;
   s+=`<text x="${x(i)}" y="${H-pb+46}" fill="#64748b" font-size="10" text-anchor="middle">${Math.round(v.wind)}</text>`}});
 s+=`<text x="${W-pr+4}" y="${H-pb+46}" fill="#64748b" font-size="9">m/s</text>`;
 document.getElementById('chart').innerHTML=s+'</svg>'}

// ---------- 7 dager ----------
function renderDays(D){
 const ds=D.days, lo=Math.min(...ds.map(d=>d.min)), hi=Math.max(...ds.map(d=>d.max)), span=Math.max(1,hi-lo);
 const col=t=>t<-10?'#6366f1':t<-3?'#3b82f6':t<1?'#7dd3fc':t<8?'#facc15':t<16?'#fb923c':'#ef4444';
 document.getElementById('days').innerHTML=ds.map((d,i)=>{const dt=new Date(d.date+'T12:00:00Z');
  const name=i===0?'I dag':i===1?'I morgen':weekday(dt);
  const l=(d.min-lo)/span*100,w=Math.max(4,(d.max-d.min)/span*100);
  return `<div class="day"><div class="dn"><b>${name[0].toUpperCase()+name.slice(1)}</b><small>${dt.toLocaleDateString('no-NO',{day:'numeric',month:'short',timeZone:TZ})}${d.partial&&i===0?' · resten av dagen':''}</small></div>
   <img src="${ICON(d.symbol)}" title="${esc(sname(d.symbol))}" alt=""><img class="nt" src="${ICON(d.night)}" title="Natt: ${esc(sname(d.night))}" alt="">
   <div class="rng"><span class="lo">${Math.round(d.min)}°</span><div class="range"><i style="left:${l}%;width:${w}%;background:linear-gradient(90deg,${col(d.min)},${col(d.max)})"></i></div><span class="hi">${Math.round(d.max)}°</span></div>
   <div class="pr ${d.precip<0.1?'dry':''}">${d.precip<0.1?'–':r1(d.precip)+' mm'}<span class="wd" title="Middelvind (vindkast)">💨 ${Math.round(d.wind)} (${Math.round(d.gust)}) m/s</span></div></div>`}).join('')}

// ---------- kart ----------
let MAP=null,PTS=null,RADAR={frames:[],layers:{},i:0,timer:null,host:''};
function initMap(D){
 if(MAP||typeof L==='undefined')return;
 MAP=L.map('map',{zoomControl:true,attributionControl:true}).setView([D.home.lat,D.home.lon],12);
 const E='https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
 L.tileLayer(E+'World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',{maxZoom:16,
  attribution:'Kart © Esri, HERE, OpenStreetMap · radar © RainViewer · vær © MET Norway'}).addTo(MAP);
 MAP.createPane('labels');MAP.getPane('labels').style.zIndex=450;MAP.getPane('labels').style.pointerEvents='none';
 L.tileLayer(E+'World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',{maxZoom:16,pane:'labels'}).addTo(MAP);
 PTS=L.layerGroup().addTo(MAP);loadRadar()}
function drawPoints(D){
 if(!MAP)return;PTS.clearLayers();
 for(const p of D.points){const ic=L.divIcon({className:'',iconSize:null,html:`<div class="pt"><img src="${ICON(p.symbol)}" alt=""><b class="${p.temp<0?'neg':''}">${r1(p.temp)}°</b><span>${esc(p.name)}</span></div>`});
  L.marker([p.lat,p.lon],{icon:ic,title:`${p.name}: ${sname(p.symbol)}, ${r1(p.temp)}°, ${r1(p.wind)} m/s, ${r1(p.precip)} mm neste time`}).addTo(PTS)}
 const n=D.now;
 const hi=L.divIcon({className:'',iconSize:null,html:`<div class="center"><div class="ring"></div><div class="card2"><img src="${ICON(n.symbol)}" alt=""><div><b>${r1(n.temp)}°</b><small>Sentrum</small></div></div></div>`});
 L.marker([D.home.lat,D.home.lon],{icon:hi,zIndexOffset:1000,title:'Lillestrøm sentrum'}).addTo(PTS)}
async function loadRadar(){
 try{const r=await fetch('https://api.rainviewer.com/public/weather-maps.json');const j=await r.json();
  RADAR.host=j.host;RADAR.frames=[...j.radar.past,...(j.radar.nowcast||[])];
  for(const l of Object.values(RADAR.layers))MAP.removeLayer(l);RADAR.layers={};
  const sl=document.getElementById('rslider');sl.max=RADAR.frames.length-1;
  RADAR.i=j.radar.past.length-1;sl.value=RADAR.i;showFrame(RADAR.i)}
 catch(e){document.getElementById('rtime').textContent='Radar utilgjengelig'}}
function layerFor(i){const f=RADAR.frames[i];if(!RADAR.layers[f.path]){
  RADAR.layers[f.path]=L.tileLayer(`${RADAR.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`,{opacity:0,zIndex:300,maxNativeZoom:7,maxZoom:18});
  RADAR.layers[f.path].addTo(MAP)}return RADAR.layers[f.path]}
function showFrame(i){if(!RADAR.frames.length)return;RADAR.i=i;
 const on=document.getElementById('rbtn').dataset.show!=='0';
 RADAR.frames.forEach((f,k)=>{if(RADAR.layers[f.path])RADAR.layers[f.path].setOpacity(0)});
 if(on)layerFor(i).setOpacity(.5);
 if(i+1<RADAR.frames.length)layerFor(i+1);   // forhåndslast neste
 const t=new Date(RADAR.frames[i].time*1000),past=t<=new Date();
 document.getElementById('rtime').textContent=`${past?'Radar':'Prognose'} ${hm(t)}`;document.getElementById('rslider').value=i}
function play(){const b=document.getElementById('rplay');
 if(RADAR.timer){clearInterval(RADAR.timer);RADAR.timer=null;b.textContent='▶ Spill av';b.classList.remove('on');return}
 b.textContent='⏸ Pause';b.classList.add('on');RADAR.timer=setInterval(()=>showFrame((RADAR.i+1)%RADAR.frames.length),700)}
function toggleRadar(){const b=document.getElementById('rbtn');b.dataset.show=b.dataset.show==='0'?'1':'0';
 b.classList.toggle('on',b.dataset.show!=='0');showFrame(RADAR.i)}

let D=null;
function render(){
 renderSky(D);renderTiles(D);renderNowcast(D);renderChart(D);renderDays(D);initMap(D);drawPoints(D);
 document.getElementById('meta').textContent=`Varsel fra MET Norway / yr, oppdatert ${D.updated?hm(D.updated):'–'} · hentet ${hm(D.fetched)} · oppdateres hvert 5. minutt`}
async function load(){
 try{D=await weatherAll();render()}
 catch(e){document.getElementById('meta').textContent='Fikk ikke hentet værdata ('+e.message+') – prøver igjen'}}
load();setInterval(load,300000);setInterval(()=>{if(D)renderSky(D)},60000);setInterval(()=>{if(MAP)loadRadar()},600000);
