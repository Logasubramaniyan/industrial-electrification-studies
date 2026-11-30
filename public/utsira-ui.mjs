import {aggregateYears, analyzeChange} from './field-emissions.js';
import {boundaryNames, energyBalance, turbineComparison} from './utsira-model.mjs';

const element = id => document.getElementById(id);
const number = (value, digits = 2) => value.toLocaleString('en-GB', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
});
const energy = await fetch('utsira-energy.json').then(response => response.json());
let historyData;
const ledgerLabels = {
  generation: 'Local production', export: 'Export of locally reported generation¹',
  ownUse: 'Own generation used here', landImport: 'Reported import from land',
  fieldImport: 'Reported import from another field', use: 'Reported total use'
};
const phase = year => year < 2022 ? 'Before switch' : year === 2022 ? 'December switch' : 'Shore power';
const stat = (value, label) => '<div class="stat"><b>' + value + '</b><span>' + label + '</span></div>';
const flowItem = (label, value, note) => '<li><span>' + label + '</span><strong>' + value + '</strong><span>' + note + '</span></li>';
const gwh = value => number(value) + ' GWh';

function renderHistory(boundary, year) {
  if (!historyData) return;
  const fieldLabel = boundaryNames[boundary].toLowerCase();
  const fields = historyData.fields.filter(field => boundary === 'combined' || field.name.toLowerCase() === fieldLabel);
  const rows = aggregateYears(fields);
  const peak = Math.max(...rows.map(row => row.intensityKgPerSm3oe));
  element('history').innerHTML = rows.map(row => {
    const sources = fields.map(field => {
      const record = field.years.find(item => item.year === row.year);
      return '<a href="' + record.sourceUrl + '#page=' + record.sourcePage + '">' + field.name + '</a>';
    });
    return '<tr aria-current="' + (row.year === year) + '"><th scope="row">' + row.year + '</th><td>' +
      phase(row.year) + '</td><td>' + number(row.co2Tonnes,0) + '</td><td>' + number(row.productionMillionSm3oe,3) +
      '</td><td>' + number(row.producedWaterMillionSm3,3) + '</td><td>' + number(row.intensityKgPerSm3oe) +
      '<div aria-hidden="true" class="track"><i style="width:' + 100 * row.intensityKgPerSm3oe / peak +
      '%"></i></div></td><td>' + sources.join(' · ') + '</td></tr>';
  }).join('');
  const scenario = year > 2022 ? analyzeChange(rows, year) : null;
  element('normalised').textContent = scenario ? 'At ' + boundaryNames[boundary] + ', the change from average 2020–21 direct emissions to ' + year +
    ' is ' + number(scenario.observedChangeTonnes/1000,2) + ' kt CO₂ (positive means lower). Applying the pooled pre-switch emissions per unit of production to ' +
    year + ' output instead gives an estimated direct reduction of ' + number(scenario.avoidedTonnes/1000,2) + ' kt. Using the baseline years individually gives ' +
    number(scenario.lowAvoidedTonnes/1000,2) + ' to ' + number(scenario.highAvoidedTonnes/1000,2) + ' kt. This spread tests baseline choice only.' :
    'Select a full post-switch year (2023–25) to compare the observed change with a production-adjusted estimate.';
  element('history-intro').textContent = boundaryNames[boundary] + ' · Calendar-year fixed-installation combustion CO₂ divided by saleable field production in standard cubic metres of oil equivalent. Combined intensity divides summed tonnes by summed production.';
  element('history-note').textContent = 'Turbine emissions accrue at Grieg even when its power serves Aasen. Production decline, tieback processing, flaring and equipment outages can also change the ratio. The named fields’ production is a proxy for platform throughput. Mobile rigs lie outside the fixed-installation numerator.';
}

function render() {
  const year = Number(element('year').value);
  const boundary = element('boundary').value;
  const row = energy.years.find(entry => entry.year === year);
  const flow = energyBalance(row, boundary);
  element('flow-title').textContent = boundaryNames[boundary] + ' · ' + year + ' · ' + phase(year);
  const importNote = boundary === 'combined' && year === 2022 ? 'Shore entry reported by Grieg' :
    flow.shore === null ? 'Mixed origin across the cable' : gwh(flow.shore) + ' of shore origin';
  element('flow').innerHTML = flowItem('External input', gwh(flow.imports), importNote) +
    flowItem('Local production', gwh(flow.generation), boundary === 'combined' ? gwh(row.grieg.export) + ' transferred within boundary¹' : gwh(flow.exported) + ' exported¹') +
    flowItem('Reported energy use', gwh(flow.use), 'Mechanical and electrical energy');
  element('balance').textContent = 'Imports + generation − exports − reported use = ' + number(Math.abs(flow.balance) < .00001 ? 0 : flow.balance) + ' GWh. ' +
    (Math.abs(flow.balance) < .005 ? 'The reported balance closes at this precision.' : 'The published figures leave this residual.');
  element('power-note').textContent = row.note;
  element('ledger').innerHTML = Object.entries(ledgerLabels).map(([key,label]) =>
    '<tr><th scope="row">' + label + '</th><td>' + number(row.grieg[key]) + '</td><td>' + number(row.aasen[key]) + '</td></tr>').join('');
  element('report-links').innerHTML = '¹ The export row follows Grieg’s report. The 2022 transfer includes a December change of origin. ' + row.sources.map((source,i) =>
    '<a href="' + source.url + '">' + ['Edvard Grieg','Ivar Aasen'][i] + ' ' + year + ', tables ' + source.tables + '</a>').join(' · ');
  const interval = turbineComparison(energy, row);
  element('carbon').innerHTML = stat(number(row.turbineTonnes,0) + ' t', 'Reported Grieg turbine CO₂ · both platforms served') +
    stat(interval ? interval.map(v => number(v / 1000,1)).join('–') + ' kt' : '—', 'Conditional annual turbine CO₂ avoided · both platforms') +
    stat(flow.gridTonnes === null ? 'Unresolved' : number(flow.gridTonnes,0) + ' t', 'Imported-power CO₂e · ' + boundaryNames[boundary]);
  element('carbon-note').textContent = !interval ? 'The counterfactual is evaluated for full post-switch years (2023–25).' :
    'For ' + year + ', the gross turbine estimate assumes 2020 or 2021 turbine operation would have continued. The electricity estimate applies ' +
    number(row.gridFactor,1) + ' g CO₂e/kWh to ' + gwh(flow.shore) + ' of shore supply at the selected boundary.';
  renderHistory(boundary, year);
}
element('year').addEventListener('change', render);
element('boundary').addEventListener('change', render);
render();
try {
  const response = await fetch('field-emissions.json');
  if (!response.ok) throw new Error('Field series unavailable');
  historyData = await response.json();
  render();
} catch {
  element('history-note').textContent = 'The production and emissions series could not be loaded. Reload to try again.';
}
