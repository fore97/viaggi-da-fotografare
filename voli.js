// Ricerca voli su Kiwi.com, usata sia da check.mjs (GitHub) sia dalla pagina sul telefono.
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const it = s => s.split('-').reverse().join('/');
export const plus = (s, k) => new Date(Date.parse(s + 'T00:00Z') + k * 864e5).toISOString().slice(0, 10);
export const adesso = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'short' }).format(new Date()).replace(' ', 'T');
const CITTA = { MXP: 'Milano', LIN: 'Milano', BGY: 'Milano', MIL: 'Milano', FCO: 'Roma', CIA: 'Roma', ROM: 'Roma', BLQ: 'Bologna' }, CERCA = { Milano: 'Milan', Roma: 'Rome' };
export const PARTENZA = 'BLQ';
export const origini = t => [...new Set((t || PARTENZA).toUpperCase().split(/[^A-Z]+/).filter(a => /^[A-Z]{3}$/.test(a)).map(a => CITTA[a] || a))];

// Su GitHub il programma si presenta con un nome proprio: Kiwi.com rifiuta spesso le ricerche anonime.
const CHI = typeof window === 'undefined' ? { 'user-agent': 'trip-price-check/1.0' } : {};
export async function cerca(args) {
  const r = await fetch('https://mcp.kiwi.com', {
    method: 'POST', signal: AbortSignal.timeout(60000),
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...CHI },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search-flight', arguments: args } })
  });
  if (!r.ok) throw new Error('Kiwi.com ha risposto ' + r.status);
  const t = await r.text(), line = t.split('\n').filter(l => l.startsWith('data:')).pop();
  const m = JSON.parse(line ? line.slice(5) : t);
  if (m.error || m.result?.isError) throw new Error(m.error?.message || m.result?.content?.[0]?.text || 'errore di Kiwi.com');
  const d = JSON.parse(m.result.content.find(c => c.type === 'text').text);
  if (d.error) throw new Error(String(d.error));
  return d.itineraries || [];
}
// Voli da cercare, cominciando da quelli visti meno di recente.
export function lavori(events, names, seen) {
  const oggi = adesso().slice(0, 10), L = [];
  for (const e of events) {
    const dep = plus(e.start, -(e.before || 0)), ret = plus(dep, e.cost?.nights || 0);
    if (e.iata && dep > oggi) for (const o of names) L.push({ e, o, dep, ret, key: e.id + '|' + o });
  }
  return L.sort((a, b) => (seen[a.key] || '') < (seen[b.key] || '') ? -1 : 1);
}
export async function volo({ e, o, dep, ret }, pausa) {
  const args = { flyFrom: CERCA[o] || o, flyTo: e.iata, departureDate: it(dep), returnDate: it(ret), adults: 1, currency: 'EUR' };
  const good = i => i.price > 0 && i.outbound?.to === e.iata && (!e.arriveBy || i.outbound.arrivalTime.slice(0, 10) <= e.arriveBy);
  const first = await cerca({ ...args, one_for_city: true });
  let f = first.find(good);
  if (!f && first.length) { await wait(pausa); f = (await cerca(args)).filter(good).sort((a, b) => a.price - b.price)[0]; }
  if (!f) return null;
  const s = f.outbound.stops + (f.inbound?.stops || 0), at = adesso();
  return { eventId: e.id, kind: 'volo', origin: o, amount: f.price, source: 'Kiwi.com', at, seen: at,
    url: /^https:\/\/(www\.)?kiwi\.com\//.test(f.bookingUrl) ? f.bookingUrl : 'https://www.kiwi.com/it/',
    note: `da ${o} (${f.outbound.from}), ${it(dep)} - ${it(ret)}, ${s ? s + (s > 1 ? ' scali' : ' scalo') + ' in tutto' : 'diretto'}, arrivo il ${it(f.outbound.arrivalTime.slice(0, 10))} alle ${f.outbound.arrivalTime.slice(11, 16)}` };
}
// Aggiunge il prezzo solo se è cambiato, altrimenti segna che è stato rivisto. Restituisce i prezzi precedenti.
export function registra(prices, p) {
  const same = prices.filter(x => x.eventId === p.eventId && x.kind === p.kind && x.origin === p.origin).sort((a, b) => a.at < b.at ? 1 : -1);
  if (same[0]?.amount === p.amount) Object.assign(same[0], { seen: p.seen, url: p.url, note: p.note }); else prices.push(p);
  return same;
}
export function taglia(prices, keep) {
  const c = {};
  return prices.sort((a, b) => a.at < b.at ? 1 : -1).filter(p => { const k = p.eventId + p.kind + (p.origin || ''); return (c[k] = (c[k] || 0) + 1) <= keep; });
}
