import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calendar, CALENDARS, compare, defaults, dispatch, dispatchCSV, plant, steamProfile} from '../public/contract-model.mjs';
const weights = JSON.parse(readFileSync(new URL('../public/contract-hotmaps.json', import.meta.url)));
const load = steamProfile(weights);
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-6, `${a} vs ${b}`);
near(weights.reduce((a,b)=>a+b), 1e6);
near(load.reduce((a,b)=>a+b), 87600);
let lastGas = 0;
for (const [kind, duration] of Object.entries(CALENDARS)) {
  const mask = calendar(kind);
  near(mask.filter(Boolean).length,1314);
  let span = 0, longest = 0;
  for (const value of mask) { span = value ? span+1 : 0; longest = Math.max(longest, span); }
  near(longest, duration);
  const designs = compare(load, kind, defaults);
  for (const {run,cost} of designs) {
    near(run.rows[0].startSoc,run.rows.at(-1).endSoc);
    near(run.unserved,0);
    near(cost.total, cost.assets + cost.network + cost.electricity + cost.fuelCarbon);
    for (const r of run.rows) {
      near(r.demand, r.direct + r.discharged + r.gasHeat + r.unserved);
      near(r.electric * plant.boiler, r.direct + r.charged);
      near(r.endSoc, r.startSoc * (1-plant.standing) + r.charged * plant.charge - r.discharged / plant.discharge);
      assert.ok(r.electric <= r.available + 1e-8 && r.endSoc >= 0 && r.endSoc <= defaults.capacity && r.loss >= -1e-8);
    }
  }
  const csv = dispatchCSV(designs, kind, defaults).trimEnd().split(/\r?\n/);
  assert.equal(csv.length, 3 * 8760 + 1);
  const columns = csv[0].split(',');
  for (const [index, design] of designs.entries()) {
    const rows = csv.slice(1 + index*8760, 1 + (index+1)*8760).map(line => line.split(','));
    assert.equal(rows[0][0], design.name);
    assert.equal(rows.at(-1)[columns.indexOf('hour_2018_1_based')], '8760');
    const gasIndex = columns.indexOf('gas_delivered_MWh_heat');
    const exportedGas = rows.reduce((sum, values) => sum + Number(values[gasIndex]), 0);
    assert.ok(Math.abs(exportedGas - design.run.gasHeat) < 0.001);
  }
  const stored = designs[1];
  assert.ok(stored.run.gasHeat >= lastGas);
  lastGas = stored.run.gasHeat;
  console.log(kind, designs.map(d=>[d.name,Math.round(d.run.gasHeat),Math.round(d.cost.total)]));
}
for (const grid of [11,18]) for(const capacity of [0,240]) for(const kind of Object.keys(CALENDARS)) {
  const run = dispatch(load, calendar(kind), {grid,capacity,backup:0});
  assert.equal(run.gasHeat,0);
}
