export const HOURS = 8760;
export const CALENDARS = { short: 3, shift: 18, extended: 73 };
export const defaults = { capacity: 120, grid: 15, backup: 12, tariff: 90, discount: 40 };
export const plant = { boiler: 0.98, charge: 0.97, discharge: 0.96, standing: 0.0002, exchanger: 12, gas: 0.90 };
const crf = 0.07 / (1 - 1.07 ** -20);

export function steamProfile(weights) {
  if (weights.length !== HOURS || !weights.every(w => Number.isFinite(w) && w > 0)) throw new Error('Invalid Hotmaps profile');
  const sum = weights.reduce((s, x) => s + x, 0);
  return weights.map(w => w * 87600 / sum);
}

export function calendar(kind) {
  const block = CALENDARS[kind];
  if (!block) throw new Error('Unknown calendar');
  const mask = Array(HOURS).fill(false);
  const events = 1314 / block;
  for (let k = 0; k < events; k++) {
    const start = Math.floor((k + 0.5) * HOURS / events - block / 2);
    mask.fill(true, start, start + block);
  }
  return mask;
}

export function dispatch(load, restricted, { capacity, grid, backup }) {
  let soc = 0;
  const totals = { electric: 0, gasHeat: 0, unserved: 0, shortHours: 0, maxBackup: 0, loss: 0 };
  const rows = [];
  // Repeating year. All UI cases saturate or empty the store during the warm-up.
  for (let pass = 0; pass <= 1; pass++) {
    const startSoc = soc;
    for (let h = 0; h < HOURS; h++) {
      const previous = soc;
      soc *= 1 - plant.standing;
      const available = restricted[h] ? 0 : grid;
      const direct = Math.min(load[h], available * plant.boiler);
      const charged = Math.min(available * plant.boiler - direct, plant.exchanger, (capacity - soc) / plant.charge);
      const discharged = Math.min(load[h] - direct, plant.exchanger, soc * plant.discharge);
      soc += charged * plant.charge - discharged / plant.discharge;
      soc = Math.max(0, Math.min(capacity, soc));
      if (!pass) continue;
      const deficit = load[h] - direct - discharged;
      const gasHeat = Math.min(backup, deficit);
      const unserved = deficit - gasHeat;
      const electric = (direct + charged) / plant.boiler;
      const loss = charged - discharged - (soc - previous);
      rows.push({hour: h + 1, restricted: +restricted[h], demand: load[h], available, electric, direct, charged, discharged, startSoc:previous, endSoc:soc, loss, gasHeat, unserved});
      totals.electric += electric;
      totals.gasHeat += gasHeat;
      totals.unserved += unserved;
      totals.shortHours += Number(unserved > 1e-7);
      totals.loss += loss;
      totals.maxBackup = Math.max(totals.maxBackup, deficit);
    }
    if (pass && Math.abs(startSoc - soc) > 1e-6) throw new Error('Year-end store has not converged');
  }
  return { rows, ...totals };
}

// Indicative annual costs: common boiler/exchanger investment and capacity-specific charges.
export function annualCost(run, grid, capacity, backup, networkRate) {
  const electricity = run.electric * 70;
  const fuelCarbon = run.gasHeat / plant.gas * (55 + 0.202 * 80);
  const assets = (grid * 1000 * 120 + capacity * 1000 * 25) * (crf + 0.02) + backup * 1000 * 12;
  const network = grid * 1000 * networkRate;
  return { electricity, fuelCarbon, assets, network, total: electricity + fuelCarbon + assets + network };
}

export function compare(load, kind, settings) {
  const mask = calendar(kind);
  const directGrid = Math.ceil(Math.max(...load) / plant.boiler);
  const designs = [
    ['Firm electric', directGrid, 0, 0, false],
    ['Flexible + store', settings.grid, settings.capacity, settings.backup, true],
    ['Flexible + backup', directGrid, 0, settings.backup, true]
  ];
  return designs.map(([name, grid, capacity, backup, flexible]) => {
    const run = dispatch(load, flexible ? mask : Array(HOURS).fill(false), { grid, capacity, backup });
    const rate = settings.tariff * (flexible ? 1 - settings.discount / 100 : 1);
    return { name, grid, run, cost: annualCost(run, grid, capacity, backup, rate) };
  });
}

export function dispatchCSV(schedules, kind, selected) {
  const first = schedules[0].run.rows[0];
  const keys = Object.keys(first);
  const labels = ['hour_2018_1_based','restricted_0_or_1','demand_MWh_heat','available_MW_e','electricity_MWh_e','direct_MWh_heat','charge_input_MWh_heat','discharge_delivered_MWh_heat','opening_inventory_MWh_heat','closing_inventory_MWh_heat','storage_loss_MWh_heat','gas_delivered_MWh_heat','unserved_MWh_heat'];
  const lines = [['design','calendar','boiler_MW_e','usable_store_MWh','backup_MW_heat','firm_EUR_kWyr','flex_discount_pct',...labels].join(',')];
  for (const [i,d] of schedules.entries()) for (const row of d.run.rows) {
    lines.push([d.name,kind,d.grid,i===1?selected.capacity:0,i===0?0:selected.backup,selected.tariff,i===0?0:selected.discount,...keys.map(k=>+row[k].toFixed(7))].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
