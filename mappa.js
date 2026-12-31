// Pagina Cerca: mappamondo con i volo + hotel: voli da Kiwi.com, hotel solo di Booking.com (letti tramite trivago), cercati dal telefono.
import { cerca, plus, wait, it, origini, adesso, filtri, rispetta, elenco, bkF } from './voli.js?v=pref1';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const CONT = { EU: ['Europa', 'Europe', 50, 15], AF: ['Africa', 'Africa', 4, 20], AS: ['Asia', 'Asia', 38, 88], NA: ['Nord America', 'North America', 42, -100], SA: ['Sud America', 'South America', -14, -58], OC: ['Oceania', 'Oceania', -25, 136] };
const DA = { Bologna: 'Bologna', Milano: 'Milan', Roma: 'Rome', Bari: 'Bari', Cagliari: 'Cagliari', Catania: 'Catania', Firenze: 'Florence', Genova: 'Genoa', Napoli: 'Naples', Palermo: 'Palermo', Pisa: 'Pisa', Torino: 'Turin', Venezia: 'Venice', Verona: 'Verona' };
const nomeIt = new Intl.DisplayNames(['it'], { type: 'region' }), nomeEn = new Intl.DisplayNames(['en'], { type: 'region' });
const PAESE = { GE: 'Tbilisi', CD: 'Kinshasa', CG: 'Brazzaville', HK: 'Hong Kong', MO: 'Macau', MM: 'Myanmar', TR: 'Turkey', CI: 'Ivory Coast' };
const NOTTE = 864e5, GIORNI = 330, MAXB = 2000;
let api, map, L, geo, APT, giro = 0, da, going, back, attivo = 'a', budget = 0, citta = new Map(), fatti = new Set(), visti = new Set(), coda = [], attive = 0, errori = 0, segni = [], hotel = [], hotelDi = null, hTimer, tDate, scelto = null;
const data = (s, o) => new Date(s + 'T12:00').toLocaleDateString('it-IT', o), notti = () => Math.round((Date.parse(back) - Date.parse(going)) / NOTTE);
const oggi = () => adesso().slice(0, 10), eur = v => Math.round(v).toLocaleString('it-IT', { useGrouping: true }) + ' €';
const livello = () => { const z = map.getZoom(); return z < 2.3 ? 0 : z < 4.4 ? 1 : z < 9.5 ? 2 : 3; };
const NOMI = ['Volo + hotel più economico', 'Capitale, e sotto la città più economica', 'Capitali e altre città', 'Hotel con il volo'];
const pref = () => api.pref() || {}, lontano = cc => (geo.c[cc]?.[0] || cc) !== 'EU';
const quanti = () => api.ppl(), dentro = p => !budget || p == null || p === Infinity || p <= budget;

const col = { spazio: '#0a2630', mare: '#1c6271', terra: '#f0dfbe', bordo: '#a8674f', testo: '#143b45' };
const nome = ['coalesce', ['get', 'name:it'], ['get', 'name:latin'], ['get', 'name']];
const stile = () => ({
  version: 8, projection: { type: 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { o: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap, OpenMapTiles, OpenFreeMap' } },
  sky: { 'sky-color': col.spazio, 'horizon-color': '#7fb4b8', 'fog-color': '#7fb4b8', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, .7, 5, 0] },
  layers: [
    { id: 'terra', type: 'background', paint: { 'background-color': col.terra } },
    { id: 'verde', type: 'fill', source: 'o', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], minzoom: 6, paint: { 'fill-color': '#d5d6a4', 'fill-opacity': .7 } },
    { id: 'parchi', type: 'fill', source: 'o', 'source-layer': 'park', minzoom: 10, paint: { 'fill-color': '#d5d6a4', 'fill-opacity': .6 } },
    { id: 'mare', type: 'fill', source: 'o', 'source-layer': 'water', paint: { 'fill-color': col.mare } },
    { id: 'case', type: 'fill', source: 'o', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#dfc59a' } },
    { id: 'strade', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'tertiary']]], paint: { 'line-color': '#fffaf0', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, .4, 16, 6] } },
    { id: 'viali', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 7, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]], paint: { 'line-color': '#fffaf0', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, .6, 16, 10] } },
    { id: 'confini', type: 'line', source: 'o', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': col.bordo, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 8, 1.6], 'line-opacity': .7 } },
    { id: 'vie', type: 'symbol', source: 'o', 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': nome, 'text-font': ['Noto Sans Regular'], 'text-size': 12 }, paint: { 'text-color': '#5c5140', 'text-halo-color': '#fffaf0', 'text-halo-width': 1 } },
    { id: 'paesi', type: 'symbol', source: 'o', 'source-layer': 'place', minzoom: 2.3, maxzoom: 6, filter: ['==', ['get', 'class'], 'country'], layout: { 'text-field': nome, 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-max-width': 7 }, paint: { 'text-color': col.testo, 'text-halo-color': col.terra, 'text-halo-width': 1.2 } },
    { id: 'citta', type: 'symbol', source: 'o', 'source-layer': 'place', minzoom: 5, filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb']]], layout: { 'text-field': nome, 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': col.testo, 'text-halo-color': col.terra, 'text-halo-width': 1.2 } }
  ]
});

// ---- voli
function accoda(jobs, davanti) {
  const g = giro; jobs = jobs.filter(j => !fatti.has(j.k) && !coda.some(c => c.k === j.k));
  coda = davanti ? [...jobs, ...coda] : [...coda, ...jobs]; while (attive < 3 && coda.length) lavora(g);
  stato();
}
async function lavora(g) {
  attive++;
  while (coda.length && g === giro && errori < 5) {
    const j = coda.shift(); fatti.add(j.k); stato();
    try {
      const F = pref(), uno = /^[*@]/.test(j.k), cc = uno ? APT.get(j.a.split(',')[0])?.cc : j.k, args = { flyFrom: DA[da] || da, flyTo: j.a, departureDate: it(going), returnDate: it(back), adults: 1, currency: 'EUR', locale: 'it', ...filtri(F, lontano(cc)) };
      const bene = x => x.outbound && rispetta(F, x, lontano(APT.get(x.outbound.to)?.cc));
      const tutti = await cerca({ ...args, one_for_city: true }); let r = tutti.filter(bene);
      if (uno && !r.length && tutti.length && g === giro) { await wait(500); r = (await cerca(args)).filter(bene); } // il primo non va bene: guardo anche gli altri orari
      if (g !== giro) break; errori = 0;
      for (const x of r) {
        const a = APT.get(x.outbound?.to), s = x.outbound?.segments?.at(-1); if (!a || !(x.price > 0)) continue;
        const k = a.cc + '|' + (s?.toCity || a.i), old = citta.get(k);
        if (!old || x.price < old.p) citta.set(k, { k, p: x.price, n: s?.toCity || a.i, a, x });
      }
      servonoH(); visti.add(j.k); if (j.l) accoda(capitali([j.k]));
      disegna();
    } catch { if (g !== giro) break; errori++; if ((j.r = (j.r || 0) + 1) < 3) { fatti.delete(j.k); coda.push(j); } else if (errori >= 5) fatti.delete(j.k); await wait(1500 * errori); }
    await wait(500);
  }
  if (g !== giro) return;
  attive--; if (errori >= 5) coda = []; else if (!attive && livello() === 2) servono(); stato();
}
// La capitale di ogni paese: nome, posizione e aeroporti sono in geo.json.
const cap = cc => { const c = geo.c[cc]?.[4]; return c && { n: c[0], la: c[1], lo: c[2], io: c[3].split(',') }; };
const minimo = l => l.reduce((a, b) => !a || b.p < a.p ? b : a, null);
const voloCap = cc => { const c = cap(cc); return c && minimo([...citta.values()].filter(x => x.a.cc === cc && c.io.includes(x.a.i))); };
const capitali = L => L.filter(cc => visti.has(cc) && cap(cc) && !voloCap(cc)).map(cc => ({ k: '*' + cc, a: geo.c[cc][4][3], l: 1 }));
function servono() {
  const l = livello(); servonoH();
  if (!da || l === 3) return; if (!attive) errori = 0;
  coda = coda.filter(j => j.l === 0 && !citta.size);
  if (l === 0) return accoda(Object.entries(CONT).map(([k, v]) => ({ k, a: v[1], l: 0 })));
  const vis = visibile;
  if (l === 1) {
    const J = Object.entries(geo.c).filter(([, v]) => vis(v[2], v[1]) || (v[4] && vis(v[4][2], v[4][1]))).sort((a, b) => b[1][3] - a[1][3]).slice(0, 24);
    return accoda([...J.map(([cc]) => ({ k: cc, a: PAESE[cc] || nomeEn.of(cc), l: 1 })), ...capitali(J.map(j => j[0]))], true);
  }
  const V = geo.a.filter(a => vis(a[3], a[2])), n = {}; V.forEach(a => n[a[1]] = (n[a[1]] || 0) + a[4]);
  const P = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 5).map(cc => ({ k: cc, a: PAESE[cc] || nomeEn.of(cc), l: 2 }));
  const S = new Set([...citta.values()].map(c => c.a.la + ',' + c.a.lo)), T = new Set();
  const X = V.sort((a, b) => b[4] - a[4]).filter(a => { const q = a[2] + ',' + a[3]; if (S.has(q) || T.has(q)) return false; T.add(q); return true; }).slice(0, 10).map(a => ({ k: '@' + a[0], a: a[0], l: 2 }));
  accoda([...P, ...capitali(P.map(p => p.k)), ...(P.every(p => fatti.has(p.k)) ? X : [])], true);
}
function visibile(lo, la) {
  const c = map.getCenter(), r = Math.PI / 180, d = Math.sin(c.lat * r) * Math.sin(la * r) + Math.cos(c.lat * r) * Math.cos(la * r) * Math.cos((lo - c.lng) * r);
  if (d < .25) return false;
  const p = map.project([lo, la]), e = map.getContainer(); return p.x > 0 && p.y > 0 && p.x < e.clientWidth && p.y < e.clientHeight;
}

// ---- hotel
// Il tipo di alloggio si legge dall'indirizzo di trivago (ostello-…, bed-breakfast-…); stelle, voto e servizi si chiedono già nella ricerca.
const filtriH = F => ({
  ...(F.tipo === 'hotel' || F.stelle ? { hotel_rating: Object.fromEntries([1, 2, 3, 4, 5].filter(s => s >= (F.stelle || 1)).map(s => [s + 'star', true])) } : {}),
  ...(F.voto ? { review_rating: { ['rating' + F.voto * 10]: true } } : {}),
  ...(F.colazione || F.cancella ? { filters: { ...(F.colazione ? { breakfastIncluded: true } : {}), ...(F.cancella ? { freeCancellation: true } : {}) } } : {})
});
const tipoOk = (F, n, u) => { const t = (u.match(/\/lm\/([^?]*)/) || [])[1] || ''; return !F.tipo || !(/^(ostello|hostel)-/.test(t) || /hostel|ostello|albergue|auberge de jeunesse/i.test(n)) && (F.tipo !== 'hotel' || !/\b(hostal|pensi[oó]n|pensione|guest ?house|b&b|bed (and|&) breakfast|apartments?|appartament\w+)\b/i.test(n) && !/^(bed-breakfast|guest-house|hostal|pensione|aparthotel|intera-casa|appartament|casa|villa|agriturismo|campeggio|affittacamere)/.test(t)); };
async function trivago(lat, lon, max) {
  const F = pref(), P = quanti(), r = await fetch('https://mcp.trivago.com/mcp', {
    method: 'POST', signal: AbortSignal.timeout(45000), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'trivago-accommodation-radius-search', arguments: { latitude: lat, longitude: lon, arrival: going, departure: back, adults: P, rooms: Math.ceil(P / 2), country: 'IT', currency: 'EUR', language: 'IT_IT', ...filtriH(F), ...(max > 0 ? { price_range: { maxPrice: max, budgetType: 'PRICE_PER_STAY' } } : {}) } } })
  });
  if (!r.ok) throw Error(r.status);
  const t = await r.text(), q = t.split('\n').filter(l => l.startsWith('data:')).pop(), m = JSON.parse(q ? q.slice(5) : t);
  if (m.error || m.result?.isError) throw Error('trivago');
  const s = m.result.structuredContent || JSON.parse(m.result.content[0].text), num = v => +String(v).replace(/[^\d]/g, '');
  const l = (s.accommodations || []).map(h => {
    const d = (h.deals || []).filter(d => d.currency === 'EUR' && /^booking\.com$/i.test(d.advertiser) && num(d.price_per_stay) > 0 && tipoOk(F, h.accommodation_name, d.deal_url || '') && [['colazione', 'breakfastIncluded'], ['cancella', 'freeCancellation']].every(([k, id]) => !F[k] || (d.price_attributes || []).some(a => a.id === id))).sort((a, b) => num(a.price_per_stay) - num(b.price_per_stay))[0];
    return d && !(F.stelle && h.hotel_rating < F.stelle) && !(F.voto && +h.review_rating < F.voto) && !(F.centro && km(lat, lon, h.latitude, h.longitude) > F.centro) && { id: h.accommodation_id, n: h.accommodation_name, la: h.latitude, lo: h.longitude, v: h.review_rating, vn: h.review_count, dove: h.distance, p: num(d.price_per_stay), pn: num(d.price_per_night), chi: d.advertiser, u: /^https:\/\/www\.trivago\.it\//.test(d.deal_url) ? d.deal_url : '' };
  }).filter(Boolean);
  l.pieno = (s.accommodations || []).length >= 25; return l;
}
const km = (a, b, c, d) => { const r = Math.PI / 180; return 6371 * Math.hypot((d - b) * r * Math.cos((a + c) / 2 * r), (c - a) * r); };
function voloVicino(la, lo) { let b = null; for (const c of citta.values()) { const d = km(la, lo, c.a.la, c.a.lo); if (d < 70 && (!b || c.p < b.p)) b = c; } return b; }
// ---- hotel più economico di Booking.com per ogni città del mappamondo
let alb = new Map(), codaH = [], attiveH = 0, errH = 0;
const tot = c => { const h = alb.get(c.k); return h ? c.p * quanti() + h.p : h; }; // undefined: da cercare, null: nessun hotel
async function albergo(c) {
  const N = notti(), R = Math.ceil(quanti() / 2), basso = l => l.reduce((a, h) => !a || h.p < a.p ? h : a, null);
  const severi = Object.keys(filtriH(pref())).length || pref().tipo || pref().centro;
  for (const notte of severi ? [60, 100, 160, 260, 0] : [60, 140, 0]) {
    const l = await trivago(c.a.la, c.a.lo, notte * N * R); let h = basso(l);
    if (h && l.pieno && h.p > 40) { await wait(300); const k = basso(await trivago(c.a.la, c.a.lo, h.p - 1)); if (k && k.p < h.p) h = k; }
    if (h) return h; await wait(300);
  }
  return null;
}
async function lavoraH(g) {
  attiveH++;
  while (codaH.length && g === giro) {
    const c = codaH.shift(); if (alb.has(c.k)) continue; c.h = 1;
    try { const h = await albergo(c); if (g !== giro) return; errH = 0; alb.set(c.k, h); disegna(); }
    catch { if (g !== giro) return; errH++; if ((c.e = (c.e || 0) + 1) >= 3) alb.set(c.k, null); await wait(1500 * Math.min(errH, 5)); }
    c.h = 0; servonoH(true);
  }
  if (g === giro) { attiveH--; stato(); }
}
function servonoH(fermo) {
  const l = livello(); if (l === 3) return; const T = [...citta.values()].sort((a, b) => a.p - b.p), per = {}, L = [];
  if (l === 0) for (const c of T) { const k = geo.c[c.a.cc]?.[0]; if (CONT[k]) (per[k] ||= []).push(c); }
  else for (const c of T) if (l === 1 ? visibile(geo.c[c.a.cc][2], geo.c[c.a.cc][1]) || (cap(c.a.cc) && visibile(cap(c.a.cc).lo, cap(c.a.cc).la)) : visibile(c.a.lo, c.a.la)) (per[c.a.cc] ||= []).push(c);
  if (l) for (const cc in per) { const c = voloCap(cc); if (c) L.push(c); }
  // un giro alla volta: prima la città con il volo più economico di ogni zona, poi le altre
  const quante = l === 0 ? 6 : l === 1 ? 3 : 10; for (let i = 0; i < quante; i++) for (const k in per) if (per[k][i]) L.push(per[k][i]);
  codaH = [...new Set(L)].filter(c => !alb.has(c.k) && !c.h);
  if (!fermo) while (attiveH < 6 && codaH.length) lavoraH(giro);
}
async function cercaHotel() {
  const c = map.getCenter(), g = giro; if (hotelDi && hotelDi.g === g && hotelDi.b === budget && km(hotelDi.la, hotelDi.lo, c.lat, c.lng) < 3) return;
  const q = hotelDi = { la: c.lat, lo: c.lng, g, b: budget }; q.corso = true; stato();
  if (!voloVicino(c.lat, c.lng)) { const a = geo.a.map(a => [km(c.lat, c.lng, a[2], a[3]), a]).filter(x => x[0] < 70).sort((x, y) => y[1][4] - x[1][4])[0]; if (a) accoda([{ k: '@' + a[1][0], a: a[1][0], l: 3 }], true); }
  try {
    const metti = l => { if (q !== hotelDi || g !== giro) return false; const m = new Map([...hotel, ...l].map(h => [h.id, h])); hotel = [...m.values()].filter(h => km(h.la, h.lo, c.lat, c.lng) < 25).sort((a, b) => a.p - b.p).slice(0, 80); disegna(); return true; };
    const f = voloVicino(c.lat, c.lng), tetto = budget ? Math.max(1, Math.round(budget - (f ? f.p * quanti() : 0))) : 0;
    const base = (pref().stelle > 3 ? 130 : pref().stelle || pref().voto || pref().tipo === 'hotel' || pref().colazione ? 100 : 60) * notti() * Math.ceil(quanti() / 2), noto = f && alb.get(f.k); if (noto && (!budget || noto.p <= tetto) && !metti([noto])) return;
    const L = await Promise.all([trivago(c.lat, c.lng, tetto), trivago(c.lat, c.lng, tetto ? Math.min(tetto, base) : base)]); metti(L.flat());
  } catch { if (q === hotelDi) { q.errore = true; } }
  q.corso = false; if (q === hotelDi) stato();
}

// ---- disegno
const punti = () => {
  const l = livello(), P = quanti(), T = [...citta.values()];
  if (l === 3) return hotel.map(h => { const f = voloVicino(h.la, h.lo); return { t: 'h', k: h.id, la: h.la, lo: h.lo, p: h.p + (f ? f.p * P : 0), n: '', h, f }; });
  const cerca = c => tot(c) === undefined, meglio = L => minimo(L.filter(c => tot(c)).map(c => ({ c, p: tot(c) })));
  if (l === 0) { const m = {}; for (const c of T) { const k = geo.c[c.a.cc]?.[0]; if (CONT[k]) (m[k] ||= []).push(c); }
    return Object.entries(m).map(([k, L]) => { const x = meglio(L), b = x && !dentro(x.p) && [...L].sort((a, b) => a.p - b.p).slice(0, 6).some(cerca) ? null : x; return { t: 'k', k, la: CONT[k][2], lo: CONT[k][3], p: b?.p, n: CONT[k][0], c: b?.c, cerca: !b }; }); }
  // Capitale sempre in primo piano; se è fuori dallo schermo il cartellino resta sul bordo, dalla sua parte.
  const per = {}; for (const c of T) (per[c.a.cc] ||= []).push(c);
  const C = Object.entries(per).filter(([cc]) => cap(cc)).map(([cc, L]) => { const k = cap(cc), c = voloCap(cc), m = meglio(L);
    return { t: 'p', k: cc, la: k.la, lo: k.lo, n: k.n, c, p: c ? tot(c) ?? undefined : Infinity, senza: c && tot(c) === null, m: m?.p, mc: m?.c, resta: [...L].sort((a, b) => a.p - b.p).slice(0, 3).some(cerca), cerca: c ? cerca(c) : !visti.has('*' + cc), qui: L.some(x => visibile(x.a.lo, x.a.la)) || visibile(geo.c[cc][2], geo.c[cc][1]) }; });
  if (l === 1) return C;
  return [...C, ...T.filter(c => !cap(c.a.cc)?.io.includes(c.a.i)).map(c => ({ t: 'c', k: c.k, la: c.a.la, lo: c.a.lo, p: tot(c) ?? undefined, n: c.n, c, cerca: cerca(c) })).filter(p => p.cerca || p.p)];
};
const SPOSTA = [0, 15, -15, 30, -30, 45, -45, 60, -60].flatMap(x => [0, 14, -14, 28, -28].map(y => [x, y])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function disegna() {
  segni.forEach(s => s.remove()); segni = []; if (!map) return;
  const l = livello(), e = map.getContainer(), W = e.clientWidth, H = e.clientHeight, pieni = [{ x: 105, y: 38, w: 210, h: 66 }, { x: W - 32, y: 54, w: 64, h: 108 }, { x: 95, y: H - 32, w: 190, h: 56 }], peso = p => p.m ?? p.p ?? 1e9;
  const tutti = punti().filter(p => (dentro(peso(p)) || p.resta) && (visibile(p.lo, p.la) || (p.qui && l === 2))).sort((a, b) => (b.t === 'p') - (a.t === 'p') || peso(a) - peso(b)), fatte = [];
  if (l === 1) { const [q, ...z] = tutti; tutti.splice(0, tutti.length, ...(q ? [q] : []), ...z.sort((a, b) => geo.c[b.k][3] - geo.c[a.k][3])); } // il più economico, poi i paesi più grandi
  const libero = (x, y, w, h) => !pieni.some(q => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) / 2);
  for (const p of tutti) {
    const testo = p.cerca ? '…' : p.senza ? 'nessun hotel' : p.p === Infinity ? 'nessun volo' : eur(p.p) + (p.t === 'h' && !p.f ? ' senza volo' : ''), due = p.t === 'p', sotto = due ? (!p.mc ? (p.resta ? 'cerco gli hotel…' : 'nessun hotel') : p.c === p.mc ? (p.resta ? 'confronto le città…' : 'più economica') : `${p.mc.n} ${eur(p.m)}`) : '';
    const w = due ? Math.max((p.n.length + testo.length + 1) * 8.6, sotto.length * 6.8) + 24 : Math.max(testo.length * 10, p.n.length * 7.4) + 24, h = p.n ? 48 : 34;
    let { x, y } = map.project([p.lo, p.la]), dove = [p.lo, p.la], bordo = '', off = [0, 0];
    if (due && !visibile(p.lo, p.la)) {
      const x0 = x, y0 = y; x = Math.min(W - w / 2 - 12, Math.max(w / 2 + 12, x)); y = Math.min(H - 60, Math.max(100, y));
      bordo = Math.abs(x0 - x) > Math.abs(y0 - y) ? (x0 > x ? '→' : '←') : y0 > y ? '↓' : '↑';
      const prove = [0, 1, -1, 2, -2, 3, -3, 4, -4].map(k => y + k * (h + 4)).filter(v => v > 95 && v < H - 55), v = prove.find(v => libero(x, v, w + 16, h)); if (v === undefined) continue;
      y = v; const u = map.unproject([x, y]); dove = [u.lng, u.lat];
    } else if (due && !libero(x, y, w, h)) { // poco spazio: il cartellino si sposta appena, senza sparire
      off = SPOSTA.find(o => libero(x + o[0], y + o[1], w, h)); if (!off) continue; x += off[0]; y += off[1];
    } else if (p.t !== 'k' && !libero(x, y, w, h)) continue;
    pieni.push({ x, y, w: w + (bordo ? 16 : 0), h });
    const b = document.createElement('button'); b.className = 'bolla' + (due ? ' cap' : '') + (due && p.p < Infinity && p.p > (budget || Infinity) ? ' oltre' : '');
    b.innerHTML = due ? `<span class="r1">${esc(p.n)} <b>${testo}</b>${bordo ? ` <i aria-hidden="true">${bordo}</i>` : ''}</span><small>${esc(sotto)}</small>` : (p.n ? `<span>${esc(p.n)}</span>` : '') + `<b>${testo}</b>`;
    b.setAttribute('aria-label', due ? `${p.n}, capitale: ${testo}. ${p.mc ? `Città più economica: ${p.mc.n}, ${eur(p.m)}` : ''}` : `${p.n || p.h.n}: ${testo}`); b.onclick = v => { v.stopPropagation(); tocca(p); };
    fatte.push({ b, v: l === 1 ? peso(p) : p.p ?? 1e9 }); segni.push(new L.Marker({ element: b, anchor: 'center', offset: off, opacityWhenCovered: '0' }).setLngLat(dove).addTo(map));
    if (segni.length >= 60) break;
  }
  const top = minimo(fatte.map(f => ({ ...f, p: f.v }))); if (top?.p < 1e9) top.b.classList.add('min');
  stato();
}
function tocca(p) {
  if (p.t === 'k') return map.flyTo({ center: [p.lo, p.la], zoom: map.getContainer().clientWidth < 600 ? 2.6 : p.k === 'EU' ? 3.6 : 3 });
  if (p.t === 'p' && livello() === 1) { const Q = geo.a.filter(a => a[1] === p.k), one = Q.length < 2; if (one) return map.flyTo({ center: [Q[0][3], Q[0][2]], zoom: 7 });
    const Y = Q.sort((a, b) => b[4] - a[4]).slice(0, 25).map(a => [km(geo.c[p.k][1], geo.c[p.k][2], a[2], a[3]), a]).sort((x, y) => x[0] - y[0]), lim = 2.2 * Y[Y.length >> 1][0], X = Y.filter(y => y[0] <= lim).map(y => y[1]), B = new L.LngLatBounds(); X.forEach(a => B.extend([a[3], a[2]]));
    const z = map.cameraForBounds(B, { padding: 40 })?.zoom ?? 5.2; return map.flyTo({ center: B.getCenter(), zoom: Math.min(7, Math.max(4.6, z)) }); }
  scheda(p);
}
function scheda(p) {
  scelto = p; const P = quanti(), N = notti(), f = p.t !== 'h' ? p.c : p.f, h = p.t === 'h' ? p.h : f && alb.get(f.k), o = f?.x.outbound, r = f?.x.inbound, ora = s => `${data(s.slice(0, 10), { day: 'numeric', month: 'short' })}, ${s.slice(11, 16)}`, viaggio = l => `${ora(l.departureTime)}, arrivo ${l.arrivalTime.slice(0, 10) === l.departureTime.slice(0, 10) ? 'alle ' + l.arrivalTime.slice(11, 16) : 'il ' + ora(l.arrivalTime)}, ${sc(l.stops)}`, sc = n => n ? n + (n > 1 ? ' scali' : ' scalo') : 'diretto';
  const vu = f && /^https:\/\/(www\.)?kiwi\.com\//.test(f.x.bookingUrl) ? f.x.bookingUrl : '', g6 = g => g.slice(2).replace(/-/g, '');
  const sky = f && /^[A-Z]{3}$/.test(o.from) ? `https://www.skyscanner.it/trasporti/voli/${o.from.toLowerCase()}/${o.to.toLowerCase()}/${g6(going)}/${g6(back)}/${pref().scali === 'diretti' ? '?preferdirects=true' : ''}` : '';
  const bk = h ? `https://www.booking.com/searchresults.it.html?ss=${encodeURIComponent(h.n + (f ? ', ' + f.n : ''))}&checkin=${going}&checkout=${back}&group_adults=${P}&no_rooms=${Math.ceil(P / 2)}${bkF(pref())}` : '', A = (u, t, c = ' alt') => u ? `<a class="btn${c}" target="_blank" rel="noopener" href="${esc(u)}">${t}</a>` : '';
  const volo = f ? `<div class="row"><span>Volo ${esc(da)} – ${esc(f.n)}<br><span class="muted">Andata ${viaggio(o)}. Ritorno ${r ? viaggio(r) : '-'}. Prezzo di Kiwi.com.</span></span><b>${eur(f.p * P)}</b></div>` : `<p class="muted">${p.cerca ? 'Sto ancora cercando il volo.' : 'Nessun volo trovato per queste date.'}</p>`;
  const letto = h ? `<div class="row"><span>${p.t === 'h' ? 'Hotel' : esc(h.n)}, ${N} ${N === 1 ? 'notte' : 'notti'}<br><span class="muted">${+h.v ? `Voto ${esc(String(h.v).replace('.', ','))}, ${(+String(h.vn).replace(/\D/g, '') || 0).toLocaleString('it-IT')} recensioni. ` : ''}${esc(String(h.dove || '').replace(' da: ', ' da '))}. Prezzo di Booking.com, ${eur(h.pn)} a notte.</span></span><b>${eur(h.p)}</b></div>` : f ? `<p class="muted">${alb.has(f.k) ? 'Nessun hotel di Booking.com trovato per queste date.' : "Sto ancora cercando l'hotel."}</p>` : '';
  $('sch').innerHTML = `<button class="x" data-m="chiudi" aria-label="Chiudi">×</button><h3>${esc(p.t !== 'h' ? p.n : p.h.n)}</h3>${volo}${letto}${f && h ? `<div class="row tot"><b>Volo + hotel</b><b>${eur(f.p * P + h.p)}</b></div>` : ''}`
    + (p.t === 'p' && p.mc && p.mc !== p.c ? `<div class="acts"><button class="alt" data-m="min">Più economica: ${esc(p.mc.n)}, ${eur(p.m)}</button></div>` : '')
    + `<p class="muted">Per ${P} ${P > 1 ? 'persone' : 'persona'}. ${f ? (f.x.baggage?.checkedBag ? 'Valigia in stiva compresa. ' : '') + (f.x.baggage?.cabinBag ? 'Bagaglio a mano grande compreso. ' : 'Bagaglio a mano grande escluso. ') : ''}Controlla il prezzo sul sito prima di comprare.</p><div class="acts">${p.t !== 'h' ? '<button data-m="hotel">Vedi gli hotel</button>' : ''}${A(bk, 'Hotel su Booking', p.t === 'h' ? '' : ' alt')}${A(vu, 'Volo su Kiwi.com')}${A(sky, 'Cerca su Skyscanner')}<button class="alt" data-m="viaggio">Aggiungi ai viaggi</button></div>`;
  $('sch').hidden = false;
}
const chiudi = () => { $('sch').hidden = true; scelto = null; };
function stato() {
  if (!map) return; const l = livello(), corso = l === 3 ? hotelDi?.corso : attive + attiveH, T = punti(), n = T.filter(p => !dentro(p.m ?? p.p)).length;
  $('liv').textContent = NOMI[l]; const q = elenco(pref()).length; $('mpref').textContent = q ? `Preferenze: ${q} ${q > 1 ? 'attive' : 'attiva'}` : 'Preferenze';
  const cosa = `Volo (Kiwi.com) + hotel (Booking.com), ${notti()} ${notti() === 1 ? 'notte' : 'notti'}, ${quanti()} ${quanti() > 1 ? 'persone' : 'persona'}`;
  $('mst').textContent = l < 3 && errori >= 5 ? 'Kiwi.com ora non risponde. Riprova tra qualche minuto.' : l === 3 && hotelDi?.errore ? 'trivago ora non risponde. Sposta la mappa per riprovare.'
    : corso ? 'Cerco i prezzi…' : !T.length ? (l === 3 ? 'Nessun hotel trovato qui' : 'Nessun prezzo trovato in questa zona') + (elenco(pref()).length ? ' con le tue preferenze.' : '.') : segni.length ? cosa + (n ? `. ${n} oltre il budget` : '') : n ? 'Tutto oltre il budget in questa zona.' : '';
}
// ---- date
function giorni() {
  const o = oggi(); let h = '', mese = '';
  for (let i = 1; i <= GIORNI; i++) { const g = plus(o, i), d = new Date(g + 'T12:00'), m = g.slice(0, 7); if (m !== mese) { if (mese) h += '</div></div>'; mese = m; h += `<div class="mese" data-mese="${m}"><span>${data(g, { month: 'long', year: 'numeric' })}</span><div>`; }
    h += `<button data-g="${g}" class="${[0, 6].includes(d.getDay()) ? 'we' : ''}" aria-label="${data(g, { weekday: 'long', day: 'numeric', month: 'long' })}"><i>${data(g, { weekday: 'narrow' })}</i>${d.getDate()}</button>`; }
  $('tl').innerHTML = h + '</div></div>';
}
function mostraDate() {
  document.querySelectorAll('#tl [data-g]').forEach(b => { const g = b.dataset.g, e = g === going || g === back; b.classList.toggle('sel', e); b.classList.toggle('in', g > going && g < back); b.setAttribute('aria-pressed', e); });
  const f = { weekday: 'short', day: 'numeric', month: 'short' }; $('d-a').innerHTML = `<span>Partenza</span><b>${data(going, f)}</b>`; $('d-r').innerHTML = `<span>Ritorno, ${notti()} ${notti() === 1 ? 'notte' : 'notti'}</span><b>${data(back, f)}</b>`;
  $('d-a').setAttribute('aria-pressed', attivo === 'a'); $('d-r').setAttribute('aria-pressed', attivo === 'r');
}
const vai = (g, s = 'smooth') => { const b = document.querySelector(`#tl [data-g="${g}"]`), t = $('tl'); if (b) t.scrollTo({ left: b.getBoundingClientRect().left - t.getBoundingClientRect().left + t.scrollLeft - t.clientWidth / 3, behavior: s }); };
function scegli(g) {
  if (attivo === 'a') { const n = notti(); going = g; if (back <= g || notti() > 60) back = plus(g, Math.min(n, 60)); const lim = plus(oggi(), GIORNI); if (back > lim) back = lim; if (back <= going) going = plus(back, -1); attivo = 'r'; }
  else if (g <= going) { going = g; attivo = 'r'; } else { back = g; attivo = 'a'; }
  mostraDate(); clearTimeout(tDate); tDate = setTimeout(daCapo, 900);
}
function daCapo() { giro++; citta = new Map(); fatti = new Set(); visti = new Set(); coda = []; alb = new Map(); codaH = []; attiveH = 0; errH = 0; attive = 0; errori = 0; hotel = []; hotelDi = null; chiudi(); salva(); disegna(); muove(); }
const salva = () => { try { localStorage.setItem('viaggi-cerca', JSON.stringify({ da, going, back, budget })); } catch { } };
function muove() { if (!map) return; disegna(); clearTimeout(hTimer); hTimer = setTimeout(() => livello() === 3 ? cercaHotel() : servono(), 450); }
const mostraBudget = () => { $('bv').textContent = budget ? eur(budget) : 'nessun limite'; };

export async function avvia(a) {
  api = a; let s = {}; try { s = JSON.parse(localStorage.getItem('viaggi-cerca')) || {}; } catch { }
  const mie = origini(api.air()), nomi = [...new Set([...mie, ...Object.keys(DA)])];
  $('da').innerHTML = nomi.map(n => `<option>${esc(n)}</option>`).join(''); da = nomi.includes(s.da) ? s.da : nomi[0]; $('da').value = da;
  const o = oggi(), lim = plus(o, GIORNI); going = s.going > o && s.going < lim ? s.going : plus(o, 45); back = s.back > going && s.back <= lim ? s.back : plus(going, 4);
  budget = s.budget ?? Math.min(api.max() || 0, MAXB - 25); $('bu').value = budget || MAXB; mostraBudget(); giorni(); mostraDate(); vai(going, 'instant');
  $('tl').onclick = e => { const b = e.target.closest('[data-g]'); if (b) scegli(b.dataset.g); };
  $('d-a').onclick = () => { attivo = 'a'; mostraDate(); vai(going); }; $('d-r').onclick = () => { attivo = 'r'; mostraDate(); vai(back); };
  $('tl-').onclick = () => $('tl').scrollBy({ left: -$('tl').clientWidth * .8, behavior: 'smooth' }); $('tl+').onclick = () => $('tl').scrollBy({ left: $('tl').clientWidth * .8, behavior: 'smooth' });
  $('da').onchange = e => { da = e.target.value; daCapo(); };
  $('bu').oninput = e => { budget = +e.target.value >= MAXB ? 0 : +e.target.value; mostraBudget(); disegna(); }; $('bu').onchange = () => { salva(); muove(); };
  $('sch').onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m, p = scelto; if (m === 'chiudi') chiudi(); if (m === 'min') scheda({ t: 'c', la: p.mc.a.la, lo: p.mc.a.lo, n: p.mc.n, c: p.mc, p: p.m }); if (m === 'hotel') { chiudi(); map.flyTo({ center: [p.lo, p.la], zoom: 12.2 }); }
    if (m === 'viaggio') { const f = p.t !== 'h' ? p.c : p.f, h = p.h || (f && alb.get(f.k)), P = quanti(); api.viaggio({ title: (p.t === 'h' ? f?.n : p.n) || p.h.n, place: p.t === 'p' ? `${p.n}, ${nomeIt.of(p.k)}` : f ? `${f.n}, ${nomeIt.of(f.a.cc)}` : '', start: going, end: back, status: 'Idea', budget: { volo: f ? f.p * P : 0, alloggio: h?.p || 0 }, notes: [f && `Volo da ${da}: ${f.x.bookingUrl}`, h && `${h.n}: ${h.u}`].filter(Boolean).join('\n'), shots: [] }); } };
  $('mst').textContent = 'Carico il mappamondo…';
  const [m, g] = await Promise.all([import('./vendor/maplibre-gl.mjs'), fetch('geo.json').then(r => { if (!r.ok) throw Error('geo'); return r.json(); })]);
  L = m.default?.Map ? m.default : m; geo = g; APT = new Map(g.a.map(a => [a[0], { i: a[0], cc: a[1], la: a[2], lo: a[3] }]));
  const e = $('mappa'); map = new L.Map({ container: e, style: stile(), center: [13, 38], zoom: Math.log2(Math.min(e.clientWidth, e.clientHeight) * .92 / 163), minZoom: .3, maxZoom: 17, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
  map.touchZoomRotate.disableRotation(); map.addControl(new L.NavigationControl({ showCompass: false }), 'top-right');
  map.once('load', () => { const a = e.querySelector('.maplibregl-ctrl-attrib'); a?.removeAttribute('open'); a?.classList.remove('maplibregl-compact-show'); });
  map.on('moveend', muove); map.on('click', chiudi); new ResizeObserver(() => map.resize()).observe(e); muove();
}
export const rifai = () => { if (map) daCapo(); };
export const rivedi = () => { if (map) { map.resize(); disegna(); } };
