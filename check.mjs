// Controllo prezzi dei voli: gira su GitHub Actions ogni ora, senza Claude e senza chiavi.
import { readFile, writeFile, appendFile } from 'node:fs/promises';
const read = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };
const write = (f, v) => writeFile(f, JSON.stringify(v, null, 1) + '\n');
const cfg = await read('data/config.json', {}), events = await read('data/events.json', []), state = await read('data/state.json', { alerts: {} });
let prices = await read('data/prices.json', []);
const now = new Date();
const rome = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome', dateStyle: 'short', timeStyle: 'short' }).format(now).replace(' ', 'T');
const today = rome.slice(0, 10);
const plus = (s, k) => new Date(Date.parse(s + 'T00:00Z') + k * 864e5).toISOString().slice(0, 10);
const it = s => s.split('-').reverse().join('/');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function search(args) {
  const r = await fetch('https://mcp.kiwi.com', {
    method: 'POST', signal: AbortSignal.timeout(60000),
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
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

let ok = 0, none = 0, failed = 0; const alerts = [], jobs = [];
for (const e of events) {
  const dep = plus(e.start, -(e.before || 0)), ret = plus(dep, e.cost?.nights || 0);
  if (!e.iata || dep <= today) continue;
  for (const origin of cfg.origins || []) jobs.push({ e, origin, dep, ret });
}
// Kiwi.com dà errori se le ricerche sono troppo ravvicinate: una ogni 15 secondi, e chi fallisce si riprova una volta sola alla fine.
for (let i = 0; i < jobs.length; i++) {
  const { e, origin, dep, ret, again } = jobs[i];
  if (again === 1 && !jobs[i - 1].again) await wait(30000);
  {
    const args = { flyFrom: origin.search, flyTo: e.iata, departureDate: it(dep), returnDate: it(ret), adults: 1, currency: 'EUR' };
    const good = i => i.price > 0 && i.outbound?.to === e.iata && (!e.arriveBy || i.outbound.arrivalTime.slice(0, 10) <= e.arriveBy);
    try {
      let f = (await search({ ...args, one_for_city: true })).find(good);
      if (!f) { await wait(15000); f = (await search(args)).filter(good).sort((a, b) => a.price - b.price)[0]; }
      if (!f) { none++; continue; }
      ok++;
      const key = e.id + '|' + origin.name, same = prices.filter(p => p.eventId === e.id && p.kind === 'volo' && p.origin === origin.name).sort((a, b) => a.at < b.at ? 1 : -1), last = same[0];
      const s = f.outbound.stops + (f.inbound?.stops || 0), url = /^https:\/\/(www\.)?kiwi\.com\//.test(f.bookingUrl) ? f.bookingUrl : 'https://www.kiwi.com/it/';
      const p = { eventId: e.id, kind: 'volo', origin: origin.name, amount: f.price, source: 'Kiwi.com', url, at: rome,
        note: `da ${origin.name} (${f.outbound.from}), ${it(dep)} - ${it(ret)}, ${s ? s + (s > 1 ? ' scali' : ' scalo') + ' in tutto' : 'diretto'}, arrivo il ${it(f.outbound.arrivalTime.slice(0, 10))} alle ${f.outbound.arrivalTime.slice(11, 16)}` };
      if (!last || last.amount !== p.amount) prices.push(p); else last.url = p.url;
      // Avviso: almeno 10% sotto il prezzo più alto degli ultimi 7 giorni, senza ripetere lo stesso avviso.
      const ref = Math.max(0, ...same.filter((x, i) => i === 0 || x.at >= plus(today, -7)).map(x => x.amount)), sent = state.alerts[key];
      if (ref && p.amount <= ref * .9 && (!sent || p.amount <= sent.amount * .9 || sent.at < plus(today, -7))) {
        alerts.push(`**${e.title}**: volo da ${origin.name} sceso da ${Math.round(ref)} € a ${Math.round(p.amount)} €. [Apri su Kiwi.com](${url})`);
        state.alerts[key] = { amount: p.amount, at: rome };
      }
    } catch (err) {
      if (again) { failed++; console.log(`${e.id} da ${origin.name}: ${err.message}`); } else jobs.push({ e, origin, dep, ret, again: 1 });
    }
    await wait(15000);
  }
}
for (const e of events) if (e.buyBy >= today && e.buyBy <= plus(today, 7) && !state.alerts['entro|' + e.id + '|' + e.buyBy]) {
  alerts.push(`**${e.title}**: conviene comprare entro il ${it(e.buyBy)}.`); state.alerts['entro|' + e.id + '|' + e.buyBy] = { at: rome };
}
const seen = {};
prices = prices.sort((a, b) => a.at < b.at ? 1 : -1).filter(p => { const k = p.eventId + p.kind + (p.origin || ''); return (seen[k] = (seen[k] || 0) + 1) <= (cfg.keep || 30); });

if (alerts.length && process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues`, {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'prezzi' },
    body: JSON.stringify({ title: alerts.length === 1 ? 'Avviso viaggio' : alerts.length + ' avvisi viaggi', body: alerts.map(a => '- ' + a).join('\n'), assignees: [process.env.GITHUB_REPOSITORY_OWNER] })
  });
  if (!r.ok) throw new Error('Avviso non inviato: ' + r.status + ' ' + await r.text());
} else if (alerts.length) console.log(alerts.join('\n'));

await write('data/prices.json', prices); await write('data/state.json', state);
if (ok) await write('data/status.json', { at: rome, summary: `Trovati ${ok} voli${none ? `, ${none} ricerche senza risultati` : ''}${failed ? `, ${failed} non riuscite, per cui vale l'ultimo prezzo` : ''}.` });
console.log(`trovati ${ok}, senza risultati ${none}, errori ${failed}, avvisi ${alerts.length}`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `Trovati ${ok}, senza risultati ${none}, errori ${failed}, avvisi ${alerts.length}\n`);
if (!ok && failed) process.exitCode = 1;
