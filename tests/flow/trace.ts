import { LINES, rideLine } from './lines';
const only = process.argv[2];
for (const l of LINES) {
  if (only && l.name !== only) continue;
  const r = rideLine(l);
  console.log(`\n== ${l.name} ${l.up}-${l.back}: ${r.ok ? 'OK' : 'FEHLER ' + r.why} ${r.timeS.toFixed(1)}s Tor dz ${r.gateZ.toFixed(2)} ${r.gateDeg.toFixed(1)}° v${r.speed.toFixed(1)} x${r.mult}`);
  console.log(r.log.join('\n'));
  console.log(r.names.join(' + '));
}
