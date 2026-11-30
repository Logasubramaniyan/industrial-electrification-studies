import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {defaults, dairy, offshore, stepResponse, sensitivity, chart} from '../public/industry-models.mjs';

const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+' versus '+b);
for (const cop of [2,3,5]) for (const steam of [1,12,15]) for (const headroom of [0,2,14,24]) {
  const r = dairy({cop,steam,headroom});
  close(r.warmServed+r.steamServed+r.backupHeat,8+steam);
  close(r.warmServed,r.warmServed/cop+r.recovered);
  assert.ok(r.electric<=headroom+1e-8);
}
for (const demand of [10,70,90]) for (const availability of [0,85,100]) {
  const inputs={demand,availability,backup:5,hours:6};
  const r=offshore(inputs);
  close(r.delivered+r.reserve+r.deficit,demand);
  close(r.drawn-r.cableLoss-r.drawn*0.01-r.delivered*(1/0.99-1),r.delivered);
  close(stepResponse(inputs,0),offshore({...inputs,demand:demand-4}).delivered);
  close(stepResponse(inputs,10),r.delivered);
  assert.ok(r.drawn<=78*availability/100+1e-8);
}
for (const [id,inputs] of Object.entries(defaults)) {
  writeFileSync(new URL('../public/'+id+'-reference.svg',import.meta.url),chart(sensitivity(id,inputs))+'\n');
}
console.log(JSON.stringify({arla:dairy(defaults.arla),valhall:offshore(defaults.valhall)},null,2));
