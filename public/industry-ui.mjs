import {dairy, offshore, defaults, stepResponse, sensitivity, chart} from './industry-models.mjs';

const id = document.querySelector('[data-study]').dataset.study;
const controls = [...document.querySelectorAll('input[type="range"]')];
const fmt = value => value.toFixed(2);
function render() {
  const inputs = {};
  for (const control of controls) {
    inputs[control.id] = Number(control.value);
    document.querySelector('output[for="'+control.id+'"]').textContent = control.value+' '+control.dataset.unit;
  }
  let metrics, message;
  if (id === 'arla') {
    const r = dairy(inputs);
    metrics = [['Electrical draw',r.electric,'MW'],['Recovered heat',r.recovered,'MW'],['Steam supplied electrically',r.steamServed,'MW'],['Gas backup heat',r.backupHeat,'MW'],['Gas input avoided',r.gasAvoided,'MW fuel'],['Import for full electric duty',r.fullImport,'MW']];
    message = 'Serving both heat duties entirely by resistance heating would require '+fmt(r.withoutRecovery)+' MW of import. With recovery, the requirement falls by '+fmt(r.withoutRecovery-r.fullImport)+' MW. At the selected import limit, gas backup consumes '+fmt(r.gas)+' MWh of fuel in one hour.';
  } else {
    const r = offshore(inputs);
    metrics = [['Receiving-end capacity',r.capacity,'MW'],['Power drawn onshore',r.drawn,'MW'],['Delivered by HVDC',r.delivered,'MW'],['Converter and cable losses',r.losses,'MW'],['Local backup dispatched',r.reserve,'MW'],['Unserved event energy',r.unserved,'MWh']];
    message = 'Cable current is '+fmt(r.current*1000)+' A and resistive loss is '+fmt(r.cableLoss)+' MW. The residual shortfall is '+fmt(r.deficit)+' MW throughout the selected event.';
    const points = Array.from({length:51},(_,i)=>[i/50,stepResponse(inputs,i/50)]);
    document.querySelector('#stepPlot').innerHTML = chart({title:'Delivered power after a load step',x:'Time after step (s)',y:'Link power (MW)',points,selected:0.25});
    document.querySelector('#stepText').textContent = 'Before the step: '+fmt(points[0][1])+' MW. At 0.25 s: '+fmt(stepResponse(inputs,0.25))+' MW. Target after the step: '+fmt(r.delivered)+' MW. A flat response means the transfer ceiling already binds.';
  }
  document.querySelector('#metrics').innerHTML = metrics.map(([label,value,unit])=>'<div class="stat"><b>'+fmt(value)+' '+unit+'</b><span>'+label+'</span></div>').join('');
  document.querySelector('#finding').textContent = message;
  document.querySelector('#plot').innerHTML = chart(sensitivity(id,inputs));
}
controls.forEach(control=>control.addEventListener('input',render));
document.querySelector('#reset').onclick=()=>{controls.forEach(control=>{control.value=defaults[id][control.id];});render();};
render();
