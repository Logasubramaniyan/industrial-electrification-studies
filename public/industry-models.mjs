export function dairy({steam, headroom, cop}) {
  const warmHeat = 8;
  const pumpPower = Math.min(warmHeat / cop, headroom);
  const recovered = pumpPower * (cop - 1);
  const boilerPower = Math.min(16, Math.max(0, headroom - pumpPower), steam / 0.98);
  const steamServed = boilerPower * 0.98;
  const warmServed = pumpPower * cop;
  const backupHeat = Math.max(0, warmHeat + steam - warmServed - steamServed);
  const electric = pumpPower + boilerPower;
  const withoutRecovery = (warmHeat + steam) / 0.98;
  return {electric, recovered, steamServed, warmServed, backupHeat,
    gas: backupHeat / 0.90, gasAvoided: (warmServed + steamServed) / 0.90,
    fullImport: warmHeat / cop + steam / 0.98, withoutRecovery};
}

// Sending-end voltage in kV, current in kA and round-trip effective resistance in ohms.
export function offshore({demand, availability, backup, hours}) {
  const voltage = 150, resistance = 292 * 0.020, efficiency = 0.99;
  const incomingMW = 78 * availability / 100;
  const availableCurrent = incomingMW * efficiency / voltage;
  const capacity = efficiency * (voltage * availableCurrent - resistance * availableCurrent ** 2);
  const delivered = Math.min(demand, capacity);
  // Rationalised low-current root of P_received/efficiency = V*I - R*I².
  const current = 2 * delivered / efficiency /
    (voltage + Math.sqrt(voltage ** 2 - 4 * resistance * delivered / efficiency));
  const drawn = voltage * current / efficiency;
  const reserve = Math.min(backup, Math.max(0, demand - delivered));
  const deficit = Math.max(0, demand - delivered - reserve);
  return {capacity, delivered, drawn, reserve, deficit, unserved: deficit * hours,
    current, cableLoss: resistance * current ** 2, losses: drawn - delivered};
}

// Illustrative response of delivered HVDC power to a 4 MW upward demand step.
export function stepResponse(inputs, seconds, tau = 0.25) {
  const initial = offshore({...inputs, demand: Math.max(0, inputs.demand - 4)}).delivered;
  const target = offshore(inputs).delivered;
  return target - (target - initial) * Math.exp(-seconds / tau);
}

export const defaults = {
  arla: {steam: 12, headroom: 14, cop: 3},
  valhall: {demand: 70, availability: 85, backup: 5, hours: 6}
};

export function sensitivity(id, inputs) {
  if (id === 'arla') {
    return {title:'Steam supplied as import capacity increases', x:'Available import (MW)', y:'Electric steam (MW heat)',
      points:Array.from({length:25}, (_,i)=>[i,dairy({...inputs, headroom:i}).steamServed]),
      selected:inputs.headroom};
  }
  return {title:'Offshore capacity as the link is derated', x:'Available sending capacity (%)', y:'Power at offshore bus (MW)',
    points:Array.from({length:21}, (_,i)=>[5*i,offshore({...inputs, availability:5*i}).capacity]),
    selected:inputs.availability};
}

export function chart({title, x, y, points, selected}) {
  const xmin=points[0][0], xmax=points.at(-1)[0];
  const ymax=Math.max(1,...points.map(p=>p[1]))*1.12;
  const px=v=>76+480*(v-xmin)/(xmax-xmin), py=v=>205-125*v/ymax;
  const num=v=>Number(v.toFixed(1));
  const ticks=[0,0.5,1].map(f=>'<path d="M76 '+py(f*ymax)+'H556" stroke="#c7d5c6"/><text x="68" y="'+(py(f*ymax)+4)+'" text-anchor="end">'+num(f*ymax)+'</text><text x="'+px(xmin+f*(xmax-xmin))+'" y="226" text-anchor="middle">'+num(xmin+f*(xmax-xmin))+'</text>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 263" role="img" aria-label="'+title+'"><rect width="600" height="263" fill="#edf2e7"/><g font-family="Arial,sans-serif" font-size="14" fill="#18392e"><text x="22" y="34" font-size="22">'+title+'</text><text x="22" y="60">'+y+'</text>'+ticks+'<polyline fill="none" stroke="#287454" stroke-width="4" points="'+points.map(([a,b])=>px(a)+','+py(b)).join(' ')+'"/><path d="M'+px(selected)+' 72V205" stroke="#b45225" stroke-width="2" stroke-dasharray="4 4"/><text x="315" y="253" text-anchor="middle">'+x+'</text></g></svg>';
}
