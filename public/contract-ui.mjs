import { CALENDARS, compare, defaults, plant, steamProfile } from './contract-model.mjs';

const el = id => document.getElementById(id);
const format = (v, digits = 1) => v.toLocaleString('en-GB', {maximumFractionDigits:digits, minimumFractionDigits:digits});
const money = v => format(v / 1e6, 3);
let schedules;
let selected;

function hardestWindow(rows) {
  let best = -1, start = 0, end = 0;
  for (let h=0; h<rows.length; h++) {
    if (!rows[h].restricted) continue;
    const first = h;
    let residual = 0, demand = 0;
    while (h < rows.length && rows[h].restricted) {
      residual += rows[h].gasHeat + rows[h].unserved;
      demand += rows[h].demand;
      h++;
    }
    const score = residual + demand * 1e-10;
    if (score > best) { best = score; start = first; end = h; }
  }
  return { start, end, rows:rows.slice(Math.max(start-8,0), end+12) };
}

function draw(rows, usable) {
  const w = 760, left = 69, right = 744, upper = 152, lower = 268;
  const x = h => left + h * (right-left)/rows.length;
  const heat = v => upper - v * 94 / 12;
  const inventory = v => lower - v * 63 / Math.max(1,usable);
  const rect = (x1,y1,x2,y2,fill) => `<rect x="${x1}" y="${y1}" width="${x2-x1}" height="${Math.max(0,y2-y1)}" fill="${fill}"/>`;
  let bars = '', shade = '', path = '';
  const colours = ['#286651','#77a66e','#a9572d','#9e3449'];
  rows.forEach((r,h) => {
    if (r.restricted) shade += rect(x(h),48,x(h+1),lower,'#d3dacd');
    let stack = 0;
    for (const [i,v] of [r.direct,r.discharged,r.gasHeat,r.unserved].entries()) {
      bars += rect(x(h),heat(stack+v),x(h+1),heat(stack),colours[i]);
      stack += v;
    }
    path += `${h===0?'M':'L'}${x(h+0.5)},${inventory(r.endSoc)} `;
  });
  const legend = ['Boiler','Store','Gas','Unserved'].map((l,i)=>rect(left+i*110,9,left+12+i*110,21,colours[i])+`<text x="${left+17+i*110}" y="20">${l}</text>`).join('');
  el('dispatch-chart').innerHTML = `<svg viewBox="0 0 ${w} 305" role="img" aria-label="Hourly steam sources and stored energy in the selected restriction window">${shade}${legend}<text x="5" y="49">MW heat</text><text x="36" y="66">12</text><text x="44" y="152">0</text>${bars}<text x="5" y="188">MWh</text><text x="23" y="212">${usable || 1}</text><text x="44" y="268">0</text><path d="${path}" stroke="#31576c" fill="none" stroke-width="3"/><path d="M${left},${upper}H${right} M${left},${lower}H${right}" stroke="#829488"/><text x="${left}" y="292">Hour ${rows[0].hour}</text><text x="${right}" y="292" text-anchor="end">Hour ${rows.at(-1).hour}</text></svg>`;
}

function render(load) {
  selected = Object.fromEntries(Object.keys(defaults).map(key=>[key, Number(el(key).value)]));
  const kind = el('calendar').value;
  schedules = compare(load,kind,selected);
  const [firm,stored,hybrid] = schedules;
  const run = stored.run;
  const peak = Math.max(...load);
  const metric = (value,label)=>`<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  el('metrics').innerHTML = metric(`${format(run.gasHeat/1000,2)} GWh`,'Backup steam · storage design')+metric(`${format(run.unserved,0)} MWh`,'Unserved steam · storage design')+metric(`${format(run.maxBackup,2)} MW`,'Peak backup required · storage design');
  const window = hardestWindow(run.rows);
  el('window-text').textContent = `Hours ${window.start+1}–${window.end} contain the block requiring the most heat beyond the store. If all blocks are covered, the plot shows the one with the highest steam demand.`;
  draw(window.rows,selected.capacity);
  el('cost-rows').innerHTML = schedules.map(({name,cost,run:r})=>`<tr><th scope="row">${name}</th>${[cost.electricity,cost.fuelCarbon,cost.network,cost.assets,cost.total].map(v=>`<td>${money(v)}</td>`).join('')}<td>${format(r.unserved,0)} MWh</td></tr>`).join('');
  const cheapest = schedules.filter(d=>d.run.shortHours === 0).sort((a,b)=>a.cost.total-b.cost.total)[0];
  el('cost-finding').textContent = `${cheapest.name} has the lowest cost among designs delivering every hour’s steam, at €${format(cheapest.cost.total / 1e6,2)} million/year. The storage design leaves a shortfall in ${format(run.shortHours,0)} hours.`;
  let energy = selected.capacity, bridge = 0;
  while (energy * (1-plant.standing) * plant.discharge >= peak) {
    energy = energy * (1-plant.standing) - peak / plant.discharge;
    bridge++;
  }
  el('terms').textContent = `A full ${selected.capacity} MWh store can guarantee ${bridge} complete hours at the profile peak of ${format(peak,2)} MW heat. The selected ${CALENDARS[kind]}-hour block must also be tested against inventory at its start. The minimum backup rating for this specific calendar is ${format(Math.ceil(run.maxBackup*100)/100,2)} MW heat.`;
  const spare = Math.min(plant.exchanger, selected.grid * plant.boiler - peak);
  let refill = 0, inventory = 0;
  if (spare > 0) while (inventory < selected.capacity && refill < 8760) {
    inventory = inventory*(1-plant.standing) + spare*plant.charge;
    refill++;
  }
  el('recharge').textContent = selected.capacity ? `Ask for a recovery interval as well as a maximum interruption. With ${selected.grid} MW import and continuous peak demand, the boiler has ${format(spare,2)} MW thermal charging headroom. Recharging from empty takes ${inventory >= selected.capacity ? `${refill} full-import hours` : 'longer than the model year'}.` : 'No store is installed. A recovery interval cannot replace the backup duty.';
  const threshold = d=> 100 * (1-(firm.cost.total - (d.cost.total-d.cost.network))/(d.grid*1000*selected.tariff));
  const thresholdText = d => d.run.shortHours ? 'cannot match firm continuity at the selected backup rating' : threshold(d) > 100 ? 'costs more than firm even at zero network charge' : threshold(d) <= 0 ? 'beats or matches firm at zero discount' : `matches firm cost at a ${format(threshold(d))}% network discount`;
  el('price-threshold').textContent = `At the selected firm charge of €${selected.tariff}/kW-year, flexible supply with storage ${thresholdText(stored)}. Flexible supply with backup alone ${thresholdText(hybrid)}.`;
  el('download').disabled = false;
}

function download() {
  const first = schedules[0].run.rows[0];
  const keys = Object.keys(first);
  const labels = ['hour_2018_1_based','restricted_0_or_1','demand_MWh_heat','available_MW_e','electricity_MWh_e','direct_MWh_heat','charge_input_MWh_heat','discharge_delivered_MWh_heat','opening_inventory_MWh_heat','closing_inventory_MWh_heat','storage_loss_MWh_heat','gas_delivered_MWh_heat','unserved_MWh_heat'];
  const lines = [['design','calendar','boiler_MW_e','usable_store_MWh','backup_MW_heat','firm_EUR_kWyr','flex_discount_pct',...labels].join(',')];
  for (const [i,d] of schedules.entries()) for (const row of d.run.rows) {
    lines.push([d.name,el('calendar').value,d.grid,i===1?selected.capacity:0,i===0?0:selected.backup,selected.tariff,i===0?0:selected.discount,...keys.map(k=>+row[k].toFixed(7))].join(','));
  }
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'], {type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href=url; link.download=`dutch-steam-${el('calendar').value}.csv`; link.click(); setTimeout(()=>URL.revokeObjectURL(url),5000);
}

try {
  const response = await fetch('contract-hotmaps.json');
  if (!response.ok) throw new Error('Profile unavailable');
  const load = steamProfile(await response.json());
  render(load);
  for (const id of ['calendar', ...Object.keys(defaults)]) el(id).addEventListener('change',()=>render(load));
  el('download').addEventListener('click',download);
} catch (error) { el('status').textContent = `The hourly study could not load. ${error.message}`; }
