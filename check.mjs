// Controllo prezzi dei voli: gira su GitHub Actions ogni ora, senza Claude e senza chiavi.
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { wait, it, plus, adesso, lavori, volo, registra, taglia } from './voli.js';
const read = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };
const write = (f, v) => writeFile(f, JSON.stringify(v, null, 1) + '\n');
const cfg = await read('data/config.json', {}), events = await read('data/events.json', []), state = await read('data/state.json', { alerts: {} });
let prices = await read('data/prices.json', []);
state.seen ||= {};
// Avvisi via mail solo per gli interessi scelti in config.json.
const avvisa = e => !cfg.avvisi || (e.in || []).some(i => cfg.avvisi.includes(i));
const rome = adesso(), today = rome.slice(0, 10);
if (process.env.GITHUB_EVENT_NAME === 'schedule' && state.lastOk && Date.parse(rome + 'Z') - Date.parse(state.lastOk + 'Z') < 40 * 6e4) {
  console.log('Prezzi già controllati alle ' + state.lastOk.slice(11) + '.'); process.exit(0);
}
let ok = 0, none = 0, failed = 0, row = 0; const alerts = [];
// Una ricerca ogni 15 secondi per non pesare su Kiwi.com, al massimo 24 per giro cominciando dai voli visti meno di recente, e dopo 8 rifiuti di fila si aspetta l'ora dopo.
for (const j of lavori(events, cfg.origins || [], state.seen).slice(0, cfg.perRun || 24)) {
  if (row === 8) break;
  try {
    const p = await volo(j, 15000);
    row = 0; state.seen[j.key] = adesso();
    if (!p) none++; else {
      ok++;
      const same = registra(prices, p);
      // Avviso: almeno 10% sotto il prezzo più alto degli ultimi 7 giorni, senza ripetere lo stesso avviso.
      const ref = Math.max(0, ...same.filter((x, i) => i === 0 || x.at >= plus(today, -7)).map(x => x.amount)), sent = state.alerts[j.key];
      if (avvisa(j.e) && p.amount <= ref * .9 && (!sent || p.amount <= sent.amount * .9 || sent.at < plus(today, -7))) {
        alerts.push(`**${j.e.title}**: volo da ${j.o} sceso da ${Math.round(ref)} € a ${Math.round(p.amount)} €. [Apri su Kiwi.com](${p.url})`);
        state.alerts[j.key] = { amount: p.amount, at: rome };
      }
    }
  } catch (err) { failed++; row++; console.log(`${j.key}: ${err.message}`); }
  await wait(15000);
}
if (ok + none) { state.lastOk = rome; delete state.alerts.fermo; }
else if (!state.alerts.fermo && (state.lastOk || rome) < plus(today, -1) + rome.slice(10)) {
  alerts.push('Da un giorno Kiwi.com non risponde alle ricerche automatiche. Apri l\'app per aggiornare i voli dal telefono.'); state.alerts.fermo = { at: rome };
}
for (const e of events) if (avvisa(e) && e.buyBy >= today && e.buyBy <= plus(today, 7) && !state.alerts['entro|' + e.id + '|' + e.buyBy]) {
  alerts.push(`**${e.title}**: conviene comprare entro il ${it(e.buyBy)}.`); state.alerts['entro|' + e.id + '|' + e.buyBy] = { at: rome };
}
prices = taglia(prices, cfg.keep || 30);

if (alerts.length && process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues`, {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'prezzi' },
    body: JSON.stringify({ title: alerts.length === 1 ? 'Avviso viaggio' : alerts.length + ' avvisi viaggi', body: alerts.map(a => '- ' + a).join('\n'), assignees: [process.env.GITHUB_REPOSITORY_OWNER] })
  });
  if (!r.ok) throw new Error('Avviso non inviato: ' + r.status + ' ' + await r.text());
} else if (alerts.length) console.log(alerts.join('\n'));

await write('data/prices.json', prices); await write('data/state.json', state);
if (ok) await write('data/status.json', { at: rome, summary: `Controllo automatico: ${ok} ${ok === 1 ? 'volo trovato' : 'voli trovati'}.` });
console.log(`trovati ${ok}, senza risultati ${none}, errori ${failed}, avvisi ${alerts.length}`);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `Trovati ${ok}, senza risultati ${none}, errori ${failed}, avvisi ${alerts.length}\n`);
