# Tests

End-to-end tests for `index.html`. They load the real page in Chromium, with the real Firebase SDK pointed at the local Firestore emulator, which enforces the repo's `firestore.rules`. Nothing touches the live database.

## Run
Needs Node, Java (for the emulator) and Playwright with Chromium installed.

```bash
cd tests
npm install
npm test
```

`npm test` copies `../firestore.rules` into this folder, builds a small Firebase bundle (`fb.js`), starts the emulator and runs `full.js`. It ends with a line like `==== 239 passed, 0 failed ====`. Screenshots of each page go to `tests/shots/` (not committed).

## What is covered
- S0 first visit, welcome card, "pick your family first" gate
- S1 What to bring? (claim, pack, add, edit, delete, filters, limits)
- S2 Food board (days, read-only, phone swipe with peek, laptop columns)
- S3 Route arrival times
- S4 Expenses (splits, costed items, validation, edit, delete, fewest-payment settle-up)
- S5 My trip and its Route button
- S6 older data still works
- S7 every page at 360, 390, 768, 1200 px and dark mode
- S8 menu behaviour, S9 The house, S10 two phones in sync
- S12 headcounts and equal-per-family split, S14 the 10th family end to end
- S11 security rules hit directly (allowed and blocked writes)

## Files
- `full.js` the suite, `lib.js` helpers (local server, seeding, reading the emulator), `run.js` entry point
- `entry.js` Firebase bundle that connects the page to the emulator
- `firebase.json` emulator settings
