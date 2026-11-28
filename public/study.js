const result = document.querySelector('#result');
const buttons = [...document.querySelectorAll('[data-case]')];
const money = n => new Intl.NumberFormat('en', {style:'currency', currency:'EUR', maximumFractionDigits:0}).format(n);
async function loadStudy() {
  const response = await fetch('study.json');
  if (!response.ok) throw new Error('Results unavailable');
  const study = await response.json();
  function render(index) {
    const item = study.cases[index];
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(i === index)));
    const label = item.limiting === 'r1v11.0b3' ? 'B1 → B3' : 'B3 → B2';
    result.innerHTML = '<div class="stats"></div><p></p>';
    for (const [value,caption] of [[item.mw.toFixed(3)+' MW','Additional constant load'],[label,'First limiting cable'],[item.hour.slice(0,10),'Critical date']]) {
      const card = document.createElement('div');
      card.className = 'stat';
      const title = document.createElement('b');
      title.textContent = value;
      const text = document.createElement('span');
      text.textContent = caption;
      card.append(title,text);
      result.firstElementChild.append(card);
    }
    result.lastElementChild.textContent = 'Critical hour: '+item.hour+' (source clock). Capacity is conditional on the published network model.';
    document.querySelector('#decision').textContent = item.direct === null
      ? 'At B2 the direct electric boiler misses the peak steam duty. An 8 MWh accumulator shifts production and meets every hour at an illustrative annual cost of '+money(item.storage)+'.'
      : 'At B3 the direct boiler satisfies every hour of steam demand. Electricity costs '+money(item.direct)+' per year under the study assumptions. Adding the accumulator increases annual cost to '+money(item.storage)+'.';
    document.querySelector('#threshold').textContent = 'Downstream reinforcement breaks even at '+money(study.cases[1].reinforcement_break_even)+' per year. A lower annualised works cost favours reinforcement; a higher one favours the accumulator.';
  }
  buttons.forEach((button,i) => button.addEventListener('click',() => render(i)));
  render(0);
}
loadStudy().catch(() => {result.textContent='Results could not be loaded. Open the results JSON below or reload the page.';});
