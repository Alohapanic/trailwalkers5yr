// Starts the local page server, then runs the full suite (used by `npm test`).
const L=require('./lib');L.serve().then(()=>require('./full.js'));
