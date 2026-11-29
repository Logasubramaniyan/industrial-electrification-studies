const el = id => document.getElementById(id);
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const euros = n => '€' + n.toLocaleString('en-IE');
const buttons = [...document.querySelectorAll('[data-node]')];
let node = 0;

function capacityChart(values, draw, month) {
  const height = mw => 150 - 19 * mw;
  const bars = values.map((mw,i) => {
    const x = 44 + i * 42;
    return '<rect x="'+x+'" y="'+height(mw)+'" width="29" height="'+(150-height(mw))+'" fill="'+(i===month?'#bd622c':'#31745d')+'"/><text x="'+(x+14)+'" y="173" text-anchor="middle">'+months[i]+'</text>';
  }).join('');
  const ticks = [0,2,4,6].map(mw => '<path d="M34 '+height(mw)+'H550" stroke="#cbd5c9"/><text x="20" y="'+(height(mw)+4)+'">'+mw+'</text>').join('');
  return '<svg viewBox="0 0 566 184" role="img" aria-label="Monthly minimum electrical headroom and selected peak demand in megawatts"><text x="7" y="15">MW</text>'+ticks+bars+'<path d="M34 '+height(draw)+'H550" stroke="#172c28" stroke-width="2" stroke-dasharray="6 3"/></svg>';
}

async function start() {
  const response = await fetch('study.json');
  if (!response.ok) throw new Error('Missing results');
  const data = await response.json();
  months.forEach((name,i) => el('month').add(new Option(name,i)));
  el('month').value = '10';
  function render() {
    const c = data.cases[node];
    const peak = Number(el('peak').value);
    const draw = peak / 0.98;
    const misses = c.deficit_hours_by_month[data.peak_heat_mw.indexOf(peak)];
    const m = Number(el('month').value);
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===node)));
    el('downpath').setAttribute('stroke',node ? '#c8eb8a' : '#82988a');
    el('pathtext').textContent = node ? 'B2 draws through both cables. Its 4.57 MVA incoming cable binds first.' : 'B3 draws through the upstream cable. Its 7.62 MVA incoming cable binds first.';
    el('peakout').textContent = peak.toFixed(1)+' MW heat';
    el('headroom').textContent = c.mw.toFixed(3)+' MW';
    el('draw').textContent = draw.toFixed(3)+' MW';
    el('hours').textContent = misses.reduce((a,b)=>a+b,0).toLocaleString('en-IE');
    el('chart').innerHTML = capacityChart(c.monthly,draw,m);
    el('detail').textContent = months[m]+' · '+c.monthly[m].toFixed(3)+' MW minimum headroom · '+misses[m]+' hours of unmet steam duty with direct electrification.';
    el('rows').innerHTML = months.map((name,i)=>'<tr><td>'+name+'</td><td>'+c.monthly[i].toFixed(3)+'</td><td>'+misses[i]+'</td></tr>').join('');
  }
  function cost() {
    const b2 = data.cases[1], quote = Number(el('quote').value);
    const cable = b2.reinforced_energy_cost + quote;
    const difference = cable - b2.storage;
    el('quoteout').textContent = euros(quote)+'/year';
    const choices = [['Steam accumulator', b2.storage],['Parallel cable', cable]];
    el('costbars').innerHTML = choices.map(([name,total]) => '<div class="costrow"><span>'+name+'</span><b>'+euros(total)+'/yr</b><i style="width:'+ (total/1400000*100)+'%"></i></div>').join('');
    el('winner').textContent = difference === 0 ? 'At this quote the two options have equal annual cost to the nearest euro.' : (difference > 0 ? 'Steam storage' : 'Cable reinforcement')+' costs '+euros(Math.abs(difference))+' less per year at this quote.';
  }
  buttons.forEach((b,i) => b.onclick = () => {node=i; render();});
  el('peak').oninput = render;
  el('month').onchange = render;
  el('reset').onclick = () => {node=0; el('peak').value='4.5'; el('month').value='10'; render();};
  el('quote').oninput = cost;
  el('breakeven').onclick = () => {el('quote').value=data.cases[1].reinforcement_break_even; cost();};
  render();
  cost();
}
start().catch(() => {el('error').textContent='The study results could not be loaded. Reload this page or open the computed results file.';});
