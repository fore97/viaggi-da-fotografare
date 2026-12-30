# Viaggi da fotografare

App personale: eventi da fotografare in Europa, prezzi dei voli aggiornati ogni ora, viaggi e spese.

- `check.mjs` cerca i voli su Kiwi.com da Bologna. Gira ogni ora con GitHub Actions, senza chiavi.
- `voli.js` è la ricerca condivisa: la usa anche la pagina, che aggiorna i voli dal telefono quando la apri.
- Gli aeroporti stanno in `data/config.json`, gli eventi in `data/events.json`.
- Quando un volo scende di almeno il 10%, o una scadenza è vicina, apre una issue e GitHub manda una mail.
- Viaggi, spese e preferenze restano nel browser e non arrivano mai qui.

## Mappamondo (scheda Cerca)
`mappa.js` cerca dal telefono di chi apre la pagina: il prezzo è volo + hotel: voli da Kiwi.com, hotel solo di Booking.com letti tramite trivago. `geo.json` contiene aeroporti e paesi (OurAirports, dominio pubblico; GeoNames, CC BY 4.0). La mappa è MapLibre GL (licenza in `vendor/`) con dati OpenStreetMap, OpenMapTiles e OpenFreeMap.

## Interessi
Ogni voce di `data/events.json` ha in `in` gli interessi in cui compare. Le voci con `spot: true` sono posti per fotografare animali selvatici: `season` è il periodo, `how` come arrivarci, `rules` le regole. In `data/config.json`, `avvisi` elenca gli interessi per cui partono le mail e `perRun` quanti voli si cercano a ogni giro.
