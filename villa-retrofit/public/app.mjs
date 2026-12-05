import {prepare,compare,importCsv} from "./model.mjs";
import {drawHouse} from "./house.mjs";
const $=id=>document.getElementById(id);
const fmt=(n,d=0)=>n.toLocaleString("en-GB",{minimumFractionDigits:d,maximumFractionDigits:d});
const safe=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const metric=(k,v)=>'<div class="metric"><span>'+k+'</span><b>'+v+'</b></div>';
const start=Date.UTC(2015,11,31,23), step=900000;
const base={buy:2,sell:.6,fixed:450,kw:3,eff:90,small:5,large:10,smallPrice:12000,largePrice:40000,heatOK:true,batteryOK:true,controls:2500,flex:25,hours:3,shiftKw:1,rate:4,years:12,fuse:16,equipment:"Illustrative mixed-brand installation",evidence:"Demo assumes compatible inverter and controls",contract:"Ellevio 16 A · June 2026 scenario",reserve:0,backup:false};
const cases=[
 {name:"Surplus solar",desc:"Lower battery quote",tag:"Measured German household · Swedish pricing",pv:true,hp:true},
 {name:"Higher installed cost",desc:"Same meters, higher quote",tag:"Measured German household · Swedish pricing",pv:true,hp:true},
 {name:"Stockholm villa",desc:"Weather-based estimate",tag:"Estimated load · Stockholm weather",pv:true,hp:true}
];
let active=0,selected=0,results=[],best;
for(const [i,c] of cases.entries()){c.cfg={...base,...(i===1?{smallPrice:32000}:{})};c.invoices={};}
const inputs=[
 ["buy","All-in import (SEK/kWh)",0,50,.01],["sell","Net export (SEK/kWh)",-10,50,.01],["fixed","Fixed fees (SEK/month)",0,10000,.01],
 ["fuse","Main fuse (A)",1,100,1],["small","Small usable capacity (kWh)",.1,100,.1],["large","Large usable capacity (kWh)",.1,200,.1],["kw","Battery charge/discharge (kW)",.1,100,.1],["eff","Round-trip efficiency (%)",1,100,.1],["smallPrice","Small installed quote (SEK)",0,1e6,1],["largePrice","Large installed quote (SEK)",0,1e6,1],
 ["reserve","Optional net reserve income (SEK/year)",0,100000,1],["controls","Control setup quote (SEK)",0,1e6,1],["flex","Comfort-approved flexible HP share (%)",0,100,1],["hours","Maximum advance (hours)",0,12,.25],["shiftKw","Extra heat-pump input limit (kW)",0,20,.1],["years","Assessment horizon (years)",1,30,1],["rate","Real discount rate (%)",0,30,.1]
];
function configForm(){
 const c=cases[active].cfg;
 $("fields").innerHTML=inputs.map(([id,label,min,max,step])=>'<label>'+label+'<input required type="number" id="f-'+id+'" value="'+c[id]+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>').join("");
 $("equipment").innerHTML=[["equipment","Installed inverter, heat pump and firmware"],["evidence","Manufacturer evidence / supported actions"],["contract","Operator, tariff version and export contract"]].map(([id,t])=>'<label>'+t+'<input maxlength="400" id="f-'+id+'" value="'+safe(c[id])+'"></label>').join("")+[["batteryOK","Battery control and inverter compatibility confirmed"],["heatOK","Scheduling, hot-water reserve and comfort window confirmed"],["backup","Homeowner requires outage backup"]].map(([id,t])=>'<label><input id="f-'+id+'" type="checkbox" '+(c[id]?"checked":"")+'> '+t+'</label>').join("");
}
$("settings").onsubmit=e=>{e.preventDefault();const c=cases[active].cfg;
 if(+$("f-large").value<=+$("f-small").value){$("f-large").setCustomValidity("Large capacity must exceed small capacity.");$("f-large").reportValidity();return;}
 for(const [id] of inputs)c[id]=+$("f-"+id).value;
 for(const id of ["equipment","evidence","contract"])c[id]=$("f-"+id).value.trim();
 for(const id of ["batteryOK","heatOK","backup"])c[id]=$("f-"+id).checked;
 if(!c.equipment||!c.evidence){c.batteryOK=false;c.heatOK=false;}
 calculate();view("overview");};
$("settings").oninput=()=>$("f-large").setCustomValidity("");
function view(name){for(const b of document.querySelectorAll("nav button")){const on=b.dataset.view===name;$(b.dataset.view).hidden=!on;b.setAttribute("aria-pressed",on);}}
document.querySelector("nav").onclick=e=>{if(e.target.dataset.view)view(e.target.dataset.view);};
function chart(monthly){
 const ms=Object.entries(monthly),top=Math.max(1,...ms.flatMap(([,m])=>[m.pv,m.imp]));
 const unit=top>1500?500:100,max=Math.ceil(top/unit)*unit;
 let svg='<svg viewBox="0 0 600 180" role="img" aria-label="Monthly solar generation and grid imports in kWh">';
 for(let j=0;j<=2;j++){let y=148-j*62;svg+='<path d="M37 '+y+'h557" stroke="#dce4d8"/><text x="0" y="'+(y+3)+'" font-size="10">'+fmt(j*max/2)+'</text>';}
 ms.forEach(([month,m],i)=>{let x=42+i*46; for(const [k,v,col] of [[0,m.pv,"#91ab51"],[1,m.imp,"#23553f"]]){const h=v/max*124;svg+='<rect x="'+(x+k*15)+'" y="'+(148-h)+'" width="13" height="'+h+'" rx="2" fill="'+col+'"><title>'+month+' '+(k?"import":"PV")+' '+fmt(v)+' kWh</title></rect>';}
 svg+='<text x="'+x+'" y="168" font-size="11">'+new Date(month+"-15T12:00Z").toLocaleString("en-GB",{month:"short"})+'</text>';});
 $("chart").innerHTML=svg+'</svg>';
}
function checks(){
 const c=cases[active].cfg;
 return '<p><b>Estimator</b> · '+safe(c.contract||"Tariff evidence missing")+'. Match monthly bills and confirm installed prices after any eligible deduction.</p><p><b>Equipment supplier</b> · '+safe(c.equipment||"Model / firmware missing")+'. '+safe(c.evidence||"Collect manufacturer control evidence")+'.</p><p><b>Heating installer</b> · Verify maximum advance of '+c.hours+' h, domestic hot-water reserve, cycling and comfort at design outdoor temperature.</p><p><b>Electrician</b> · Check '+c.fuse+' A fuse, individual phase currents, inverter ratings, protection and network notification. '+(c.backup?'Verify islanding equipment, changeover and essential loads.':'Confirm whether outage backup is required.')+'</p>';
}
function recBill(){
 const c=cases[active],month=$("month").value,estimated=results[0].result.monthly[month].bill,value=c.invoices[month];
 $("actual").value=value??"";$("reconcile").textContent="Modelled net bill "+fmt(estimated)+" SEK. "+(value===undefined?"Actual invoice missing.":"Model minus invoice "+fmt(estimated-value,2)+" SEK.");
}
function render(){
 const c=cases[active],option=results[selected],r=option.result,baseline=results[0].result;
 $("decision").textContent=best.name==="Keep current system"?"Keep the current system":"Investigate "+best.name.toLowerCase();
 $("saving").textContent=fmt(best.saving)+" SEK";
 $("reason").textContent=best.cost===0&&best===results[0]?"No verified upgrade beats the current setup on discounted savings at these prices.":"The "+fmt(best.cost)+" SEK quote is "+fmt(best.npv)+" SEK below its discounted break-even price.";
 $("options").innerHTML=results.map((o,i)=>o.enabled?'<tr class="'+(i===selected?"selected":"")+'"><td><button data-option="'+i+'" aria-pressed="'+(i===selected)+'">'+o.name+'</button></td>'+[o.cost,o.saving,o.ceiling,o.npv].map(n=>'<td>'+fmt(n)+'</td>').join("")+'</tr>':'<tr><td>'+o.name+'</td><td colspan="4">Requires data and verified controls</td></tr>').join("");
 chart(r.monthly); $("chart").parentElement.hidden=!c.pv;
 const generation=c.pv&&!c.existing;
 $("metrics").innerHTML=metric("Annual grid imports",fmt(r.imports)+" kWh")+metric("Solar self-consumption",generation?fmt(r.selfUse*100,1)+"%":"Unavailable")+metric("Household self-sufficiency",generation?fmt(r.sufficiency*100,1)+"%":"Unavailable")+metric("Net annual bill",fmt(r.bill)+" SEK");
 $("winter").innerHTML=metric("Selected option",option.name)+metric("Winter grid imports",fmt(r.winter)+" kWh")+metric("Worst winter week",fmt(r.weekMax)+" kWh")+'<p>'+c.rows[r.weekEnd>=671?r.weekEnd-671:0].stamp+' through '+c.rows[r.weekEnd].stamp+' (interval starts, Stockholm).</p>';
 const p=c.rows[r.peakIndex];$("peak").innerHTML='<p><b>'+fmt(r.peak,2)+' kW</b> average grid import at '+p.stamp+' Stockholm time · '+option.name+'.</p><p>Original meter import '+fmt(p.imp*4,2)+' kW · PV '+(c.pv?fmt(p.pv*4,2)+' kW':'missing')+' · heat pump '+(c.hp?fmt(p.hp*4,2)+' kW':'missing')+' · scheduled adjustment '+fmt(r.moved[r.peakIndex]*4,2)+' kW. Other appliance and phase currents require site measurements.</p>';
 $("checks").innerHTML=checks();
 const battery=results[2];
 $("sensitivity").textContent=battery.enabled?"At "+fmt(c.cfg.small,1)+" kWh, the break-even installed quote is "+fmt(battery.ceiling)+" SEK. The entered quote is "+fmt(Math.abs(battery.npv))+" SEK "+(battery.npv>=0?"below":"above")+" that threshold.":"Verify battery compatibility and generation data to calculate a price threshold.";
 $("reserveNote").textContent=battery.enabled&&c.cfg.reserve?"Separate reserve-contract illustration: annual battery benefit rises to "+fmt(battery.saving+c.cfg.reserve)+" SEK, assuming delivery leaves solar dispatch unchanged. Confirm availability, fees and cycling with the provider.":"Base case uses zero reserve income. Enter an optional net contract payment under Inputs & tariff to compare.";
 recBill();
 const rows=results.filter(o=>o.enabled).map(o=>'<tr><td>'+o.name+'</td><td>'+fmt(o.cost)+'</td><td>'+fmt(o.saving)+'</td><td>'+fmt(o.ceiling)+'</td></tr>').join("");
 $("paper").innerHTML='<small>Villa Retrofit · Customer quote attachment</small><h1>'+safe(c.name)+'</h1><p>'+safe(c.tag)+'</p><h2>'+safe($("decision").textContent)+'</h2><p>'+safe($("reason").textContent)+'</p><table><tr><th>Option</th><th>Quote SEK</th><th>Saving SEK/yr</th><th>Break-even SEK</th></tr>'+rows+'</table><h2>Operating assumptions</h2><p>'+safe(c.cfg.contract)+' · import '+c.cfg.buy+' / export '+c.cfg.sell+' SEK/kWh · fixed '+c.cfg.fixed+' SEK/month · '+c.cfg.years+' years at '+c.cfg.rate+'% real discount.</p><p>Current net bill '+fmt(baseline.bill)+' SEK/year. '+safe($("reconcile").textContent)+' ('+$("month").value+')</p><p>Recommended option winter import '+fmt(best.result.winter)+' kWh · worst winter week '+fmt(best.result.weekMax)+' kWh · peak '+fmt(best.result.peak,2)+' kW at '+c.rows[best.result.peakIndex].stamp+'.</p><h2>Checks before quoting</h2>'+checks()+'<p>Assessment assumes repeated annual performance. Battery wear, replacements and reserve revenue are excluded.</p>';
}
function calculate(){
 const c=cases[active];results=compare(c.rows,c.cfg,c);best=results.filter(o=>o.enabled).reduce((a,b)=>a.npv>=b.npv?a:b);selected=results.indexOf(best);
 $("caseName").textContent=c.name;$("caseTag").textContent=c.tag;
 $("month").innerHTML=Object.keys(results[0].result.monthly).map(k=>'<option>'+k+'</option>').join("");
 $("caseList").innerHTML=cases.map((c,i)=>'<button class="case" data-case="'+i+'" aria-pressed="'+(i===active)+'">'+safe(c.name)+'<span>'+(i<2?fmt(c.cfg.smallPrice)+" SEK · "+fmt(c.cfg.small,1)+" kWh quote":safe(c.desc))+'</span></button>').join("");
 configForm();render();
}
$("caseList").onclick=e=>{const b=e.target.closest("[data-case]");if(b){active=+b.dataset.case;calculate();view("overview");}};
$("options").onclick=e=>{if(e.target.dataset.option!==undefined){selected=+e.target.dataset.option;render();}};
$("month").onchange=render;$("actual").oninput=()=>{const invoices=cases[active].invoices;if($("actual").value==="")delete invoices[$("month").value];else invoices[$("month").value]=+$("actual").value;recBill();};
$("print").onclick=()=>{render();window.print();};
$("openImport").onclick=()=>$("importer").showModal();
$("file").onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>15e6)throw Error("CSV exceeds 15 MB.");const data=importCsv(await file.text(),$("existing").checked);
 const c={...data,name:file.name,desc:"Local meter file",tag:"Uploaded meter readings · "+(data.pv?"PV supplied":"PV missing")+" · "+(data.hp?"HP supplied":"HP missing"),cfg:{...base,equipment:"",evidence:"",batteryOK:false,heatOK:false},invoices:{}};
 cases[3]=c;active=3;calculate();view("inputs");$("importer").close();$("error").textContent="";}catch(err){$("error").textContent=err.message;}finally{e.target.value="";}};
$("sample").onclick=e=>{e.preventDefault();const content=["timestamp,import_kwh,export_kwh,pv_kwh,hp_kwh",...cases[0].rows.map((r,i)=>[new Date(start+i*step).toISOString(),r.imp,r.exp,r.pv,r.hp].join(","))].join("\n");
 const url=URL.createObjectURL(new Blob([content],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="residential4-2016.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
async function dataset(name){const resp=await fetch(name+".json.gz");if(!resp.ok)throw Error("Could not load "+name);const bytes=await resp.arrayBuffer();return new Uint8Array(bytes)[0]===31?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json():JSON.parse(new TextDecoder().decode(bytes));}
drawHouse($("house"));
try{const [meter,weather]=await Promise.all([dataset("residential4"),dataset("stockholm")]);
 cases[0].rows=cases[1].rows=prepare(start,meter.map(row=>row.map(n=>n/1000)));
 const synthetic=weather.flatMap(([watts,temp],i)=>Array.from({length:4},(_,q)=>{
 const hour=Number(cases[0].rows[i*4+q].stamp.slice(11,13));
 const hp=(Math.max(0,17-temp)*.19/Math.max(1.7,2.7+.05*temp)+.12)/4;
 const load=(.36+(hour>=17&&hour<=21?1.35:0)+(hour===7?.65:0))/4+hp,pv=watts/4000;
 return [Math.max(0,load-pv),Math.max(0,pv-load),pv,hp];}));
 cases[2].rows=prepare(start,synthetic);calculate();$("status").hidden=true;$("workspace").hidden=false;
}catch(err){$("status").textContent="Unable to open the assessment. "+err.message;}




