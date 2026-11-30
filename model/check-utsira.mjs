import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aggregateYears, analyzeChange} from '../public/field-emissions.js';
import {boundaryNames, energyBalance, turbineComparison} from '../public/utsira-model.mjs';

const read = name => readFileSync(new URL('../public/'+name, import.meta.url), 'utf8');
const history = JSON.parse(read('field-emissions.json'));
const energy = JSON.parse(read('utsira-energy.json'));
const monthly = read('field-emissions-production.csv').trim().split(/\r?\n/).slice(1).map(row => row.split(','));
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} vs ${expected}`);
assert.equal(monthly.length, 144);

for (const field of history.fields) {
  for (const record of field.years) {
    const observations = monthly.filter(([name, year]) => name === field.name.toUpperCase() && +year === record.year);
    assert.deepEqual(observations.map(row => +row[2]), Array.from({length:12}, (_,i) => i+1));
    close(observations.reduce((sum,row) => sum + Number(row[3]), 0), record.productionMillionSm3oe);
    close(observations.reduce((sum,row) => sum + Number(row[4]), 0), record.producedWaterMillionSm3);
    close(record.intensityKgPerSm3oe, record.co2Tonnes / (1000*record.productionMillionSm3oe));
  }
}
const pair = aggregateYears(history.fields);
assert.deepEqual(pair.map(r => r.year), [2020,2021,2022,2023,2024,2025]);
assert.equal(pair.at(-1).co2Tonnes, 12891+3540);
const post = analyzeChange(pair);
assert.ok(post.lowAvoidedTonnes <= post.avoidedTonnes && post.avoidedTonnes <= post.highAvoidedTonnes);
close(post.observedChangeTonnes, 260887.5);
assert.throws(() => analyzeChange(pair,2022));

for (const row of energy.years) {
  for (const boundary of Object.keys(boundaryNames)) {
    const flow = energyBalance(row, boundary);
    if (row.year < 2023) continue;
    const fields = history.fields.filter(f => boundary === 'combined' || f.name === boundaryNames[boundary]);
    const annual = aggregateYears(fields).find(r => r.year === row.year);
    close(flow.gridTonnes, annual.gridProxyTonnes);
    close(flow.shore, annual.shoreGWh);
    assert.ok(Math.abs(flow.balance) <= 0.011);
  }
}
const grieg = energyBalance(energy.years.at(-1), 'grieg');
close(grieg.imports + grieg.generation - grieg.exported, 350.57);
close(energyBalance(energy.years.at(-1), 'combined').shore, 486.66);
close(energyBalance(energy.years.at(-1), 'aasen').shore, 141.37);
assert.equal(energyBalance(energy.years[1], 'aasen').shore, null);
close(energyBalance(energy.years[0], 'combined').balance, -1.31);
assert.deepEqual(turbineComparison(energy, energy.years.at(-1)), [239354,242762]);
console.log('Verified 144 monthly records, 12 annual emissions records, both site boundaries and combined ledgers.');
