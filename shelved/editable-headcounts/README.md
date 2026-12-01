# Shelved: editable headcounts

Lets anyone change a family's adults and kids on **Who is coming?**. Totals update live everywhere; expenses stay split equally per family. Built, tested (235 of 235) and then shelved by the owner.

## Important: built on an older version
These files are a snapshot from before:
- the 10th family (Rajiv & Anitha) and Roy & Susan's change to 2 adults,
- the read-only Friday | Saturday | Sunday Food board (meal owners removed),
- the rename of Bring to What to bring?, and later house-page edits.

Do **not** copy `index.html` over the live one. Port the feature into the current `index.html` instead.

## What the feature adds (to port)
- A `people` collection: doc id = family number, fields `{a, k, by, ts}` (adults, kids under 12, family who changed it, time).
- Live counts: `cnt(n)` uses the database value if present, otherwise `FAM`; `recount()` recalculates `TOT` and refreshes every `data-n` element and the Who is coming? hint.
- Who is coming? table: an Edit button per row (asks for the family first), "Changed by …" and "Not coming" notes, and validation of whole numbers 0 to 20.
- Rules: the `match /people/{id}` block in `firestore.rules` here. Raise the allowed family ids to include 10 before using it. The owner must publish the rules in the Firebase console.
- Tests: section S13 in `full-tests.js`.

Screenshots of the mock-up are in this folder.
