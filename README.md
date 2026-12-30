# Viaggi da fotografare

App personale: eventi da fotografare in Europa, prezzi dei voli aggiornati ogni ora, viaggi e spese.

- `check.mjs` cerca i voli su Kiwi.com da Milano e Roma. Gira ogni ora con GitHub Actions, senza chiavi.
- `voli.js` è la ricerca condivisa: la usa anche la pagina, che aggiorna i voli dal telefono quando la apri.
- Gli aeroporti stanno in `data/config.json`, gli eventi in `data/events.json`.
- Quando un volo scende di almeno il 10%, o una scadenza è vicina, apre una issue e GitHub manda una mail.
- Viaggi, spese e preferenze restano nel browser e non arrivano mai qui.
