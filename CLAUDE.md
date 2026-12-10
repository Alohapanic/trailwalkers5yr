# TrailWalkers 5th anniversary trip page

Handover notes for whoever (person or Claude) picks this up next.

## What this is
- One page, `index.html`, for the group's 5th anniversary trip to The Lodge, 66 Temple St, Heyfield VIC 3858, Fri 4 Dec to Sun 6 Dec 2026.
- Live at https://alohapanic.github.io/trailwalkers5yr/ (GitHub Pages, deploys automatically from `main`, repo root).
- Shared lists are stored in Firebase Firestore, project `trailwalkers-heyfield-25-d5379`, on the free Spark plan. The Firebase web config inside `index.html` is meant to be public.
- No login: anyone with the link can read and edit. The page asks people to pick their family before any change.
- Kids' view-only link: https://alohapanic.github.io/trailwalkers5yr/?kids shows every page read-only (`ro` mode: `.ro .w` hides edit controls, and `need()` / `needMe()` block every save). It is honour-system only; the database still accepts edits from the normal link.

## Pages (menu order)
My trip, Overview, What are we doing?, Route, The house, Who is coming?, Food, What to bring?, Expenses.

## Data in Firestore
| Collection | What | Notes |
|---|---|---|
| `bring` | Packing items: `what, cat, who, qty, cost, notes, packed, ts` | `who` is a family number, 0 = unclaimed. A `cost` counts as an expense paid by `who`. |
| `expenses` | `what, amount, paidBy, cat, split, notes, ts` | `split` is `'all'` or a list of family numbers. |
| `eta` | Arrival time per family, doc id = family number: `{plan}` | Older docs may also have `seats` (ignored). |
| `paid` | Paid marks, doc id `from-to` (family numbers): `{from, to, amt, ts}` | Payer marks a settle-up payment paid; delete = undo. Read separately, never blocks the page. |
| `meals`, `settings` | Old data, no longer read by the page | Safe to leave. |

The page only stores family **numbers**, never names.

## Families
- Defined in the `FAM` array in `index.html` (`n`, `name`, adults `a`, kids under 12 `k`). Currently 9 families: 26 adults, 4 kids, 30 people. (Rajiv & Anitha, family 10, were added and later removed; `firestore.rules` still allows family numbers up to 10, which is harmless, and any leftover family-10 data is treated as unclaimed or ignored.)
- Every headcount on the site is calculated from `FAM` (the `TOT` object and `data-n` elements). Never type totals into the page.
- Expenses are split **equally per family**. Headcounts never affect money.
- Settle-up uses the fewest possible payments (`settle()`), like Splitwise's "simplify debts".

### To change a family's numbers
Edit `a` / `k` in `FAM`, update the `data-n` fallback numbers in the HTML and the expectations in `tests/full.js` (S2, S7, S12), run the tests, push.

### To add a family
1. Add it to `FAM` with the next number, and add a colour token `--fN` / `--fNfg` in the CSS `:root` block.
2. Raise the family-number limits in `firestore.rules` (`who`, `paidBy`, meal `owner`, and the `split` list size).
3. **The owner must publish the new rules** in the Firebase console (Firestore Database, then Rules, then Publish). Sessions cannot deploy rules. Until then the new family's saves fail with "Could not save".
4. Update test expectations, run the full suite, push.

## Security rules
`firestore.rules` in this repo is a copy of what is published in Firebase. Keep them the same. Rules are published by hand in the Firebase console.

## Date-based behaviour
- `phase()` (Melbourne time): before, friDay (Fri until 6 PM), friEve, sat, sun (until 11 AM checkout), after. Overview banner, What are we doing? (Now / Next), My trip, Route, Food, What to bring?, The house and Expenses each show extras for the phase. A one-minute timer (`tick()`) keeps them current.
- From Sunday 5 AM, a plain link opens on Expenses (not the kids' link). The home page leads with an Expenses card; weather is hidden.
- Friday dinner notes: families arriving by 7:30 PM see "Dinner together in Heyfield?"; later families see others arriving within 45 minutes. Arrival times are free text read by `etaSpan()`.
- Sunday visit: Sunil & Diana's home, 6 Oliphant Ct, Mulgrave VIC 3170, 2 to 3:30 PM (Plan, Route, My trip, Overview).

## Expenses extras
- `SETTLE_FINAL` in `index.html` is `true` (set when the owner said "ready to settle"): settle-up says "Final · pay now", chips say "You pay" / "You receive", and the Overview card shows a Final pill. To go back to draft wording, set it to `false` and restore the "not final yet" / "So far, you pay" expectations in `tests/full.js` (S20, S23, S25, S26).
- `LOCKED=true` in `index.html`: all editing is closed (acts like the kids' link, `ro`), except the "Mark as paid" / "Undo" buttons on the viewer's own settle-up payments (Expenses and My trip). Honour-system only: the database rules still accept edits to `bring` / `expenses`. Set `false` to reopen editing. Tests serve the page with `LOCKED=false` unless `L.locked=true` (S28).
- `UPFRONT=300`: every family paid $300 upfront for the house. It is added to Total trip cost, Per family, By category and a fixed "House, paid upfront" row, but never to who pays whom (it is equal for all).
- Settle-up is grouped by receiver, with the viewer's own "You pay" chip on top. "See split" on each expense shows each family's share (`compute().per`).
- Money figures roll (`money()` / `runCounts()`, class `roll`; do not reuse `cnt`, which is the menu badge). They replay on every page open and respect reduced motion.

## Testing
See `tests/README.md`. The suite runs the real page with the real Firebase SDK against the Firestore emulator using `firestore.rules`, and checks every page, every save, older-data compatibility, expense maths and the security rules. Last full run: 404 of 404 passed.
- Tests pin the clock to 1 Dec 2026 (`mk({now})` in `tests/full.js`) and turn animations off (`motion:false`) unless a test sets its own. Without the pinned clock, date-based pages would break older tests.
- S18 dinner together, S19 on the road, S20 pages by trip day, S21 home weather, S22 Sunday visit, S23 Sunday opens on Expenses, S24 See split, S25 settle-up layout, S26 Sunday home page and rolling figures, S27 $300 upfront, S28 locked editing and Paid marks, S29 a family paying two people sees separate payment lines (no "also pays" note).

## How the owner likes to work
- Make the change, run the full test suite, then push to `main` only after the owner says so (usually "once it passes all tests, push it").
- When asked, show a downloadable copy or screenshots before pushing.
- Keep replies short and in plain English. The page is English only.
- Commit only `index.html` (and `firestore.rules` / `tests/` when they change).

## Still to do (owner's choice)
- Restrict the Firebase browser API key to `https://alohapanic.github.io/*` (Google Cloud console, APIs and Services, Credentials, "Browser key (auto created by Firebase)", Websites). Leave API restrictions alone.
- Optional: delete the unused Google Cloud project `trailwalkers-heyfield-25593` left from setup.

## Shelved
- Editable headcounts (anyone edits a family's adults/kids on Who is coming?, stored in a `people` collection). Built and tested, then shelved by the owner. Kept on branch `editable-headcounts`. It was built on an older version of the page (9 families, old Food page), so it needs porting before use, plus a rules change.

## Known limits
- Very small 320px screens scroll about 8px sideways; fine from 340px up.
- Weather on The house comes from Open-Meteo (free, no key). If it is down the card says so.
