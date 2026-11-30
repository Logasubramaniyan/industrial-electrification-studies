import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {CALENDARS, calendar, defaults, dispatch, steamProfile} from '../public/contract-model.mjs';
import {energyBalance} from '../public/utsira-model.mjs';

const publicFile = name => new URL('../public/' + name, import.meta.url);
const readJSON = name => JSON.parse(readFileSync(publicFile(name), 'utf8'));
const record = readJSON('utsira-energy.json').years.find(row => row.year === 2025);
const balance = energyBalance(record, 'combined');
const demand = steamProfile(readJSON('contract-hotmaps.json'));
const cases = Object.entries(CALENDARS).map(([name, hours]) => ({
  label: hours + '-hour events',
  value: dispatch(demand, calendar(name), defaults).gasHeat / 1000
}));

const bars = (rows, max, start, color, digits) => rows.map(({label,value}, i) => {
  const y = start + 35 * i;
  return `<g transform="translate(0 ${y})"><text x="24" y="15">${label}</text><rect x="216" y="0" width="300" height="16" fill="#dce4d9"/><rect x="216" y="0" width="${(300*value/max).toFixed(2)}" height="16" fill="${color}"/><text x="602" y="15" text-anchor="end">${value.toFixed(digits)}</text></g>`;
}).join('\n');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="630" height="376" viewBox="0 0 630 376" role="img" aria-labelledby="title description">
<title id="title">Two industrial electrification study results</title>
<desc id="description">2025 power supply for Edvard Grieg and Ivar Aasen, and modelled annual backup heat for three Dutch mill interruption calendars.</desc>
<rect width="630" height="376" rx="8" fill="#f3f5ec"/>
<g font-family="system-ui,sans-serif" fill="#18392e" font-size="16">
<text x="24" y="36" font-size="21" font-weight="bold">Utsira High · 2025 supply, GWh</text>
${bars([{label:'Reconstructed shore input',value:balance.shore},{label:'Local generation',value:balance.generation}],500,58,'#32745e',2)}
<text x="24" y="153" font-size="14">Combined boundary · both fields’ annual operating reports</text>
<path d="M24 173 H606" stroke="#aabaad"/>
<text x="24" y="208" font-size="21" font-weight="bold">Dutch paper mill · annual backup heat, GWh</text>
${bars(cases,12,230,'#a3522e',2)}
<text x="24" y="355" font-size="14">Each calendar restricts import for 1,314 hours. Storage capacity is 120 MWh.</text>
</g></svg>\n`;

const target = publicFile('verification-results.svg');
if (process.argv.includes('--write')) writeFileSync(target, svg);
else assert.equal(readFileSync(target, 'utf8'), svg, 'Regenerate with node model/check-reference.mjs --write');
