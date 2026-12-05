const STEP = 900000;
const stockholm = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
export function prepare(start, values) {
  return values.map(([imp,exp,pv,hp,charge=0,discharge=0],i)=>{
    const stamp = stockholm.format(start+i*STEP);
    return {imp,exp,pv,hp,charge,discharge,load:imp-exp+pv+discharge-charge,stamp,month:stamp.slice(0,7),winter:[12,1,2].includes(Number(stamp.slice(5,7)))};
  });
}
export function importCsv(source, existing=false) {
  const lines=source.trim().replace(/^\uFEFF/,"").split(/\r?\n/);
  const sep=lines[0].includes(";")?";":",";
  const names=lines.shift().toLowerCase().split(sep).map(x=>x.trim());
  const keys=["import_kwh","export_kwh","pv_kwh","hp_kwh","charge_kwh","discharge_kwh"];
  const needed=["timestamp",...keys.slice(0,2),...(existing?keys.slice(4):[])];
  if(needed.some(k=>!names.includes(k))) throw Error("Required columns: "+needed.join(", "));
  const series=[]; let start;
  for(const [i,line] of lines.entries()) {
    const cells=line.split(sep).map(s=>s.trim());
    const time=cells[names.indexOf("timestamp")];
    const ms=Date.parse(time);
    if(!/(Z|[+-]\d\d:\d\d)$/i.test(time)||!Number.isFinite(ms)||ms%STEP|| (i && ms!==start+i*STEP)) throw Error("Check timestamp, time zone or gap on line "+(i+2));
    if(!i) start=ms;
    const values=keys.map(k=>{
      if(!names.includes(k)) return 0;
      const s=cells[names.indexOf(k)]||"";
      const n=Number(s.replace(",","."));
      if(!s||!Number.isFinite(n)||n<0) throw Error("Invalid "+k+" on line "+(i+2));
      return n;
    });
    if(names.includes("pv_kwh") && (values[0]-values[1]+values[2]+values[5]-values[4]+0.00001 < values[3] || (!existing && values[1]>values[2]+0.00001))) throw Error("Inconsistent energy balance on line "+(i+2));
    series.push(values);
  }
  const first=stockholm.format(start), end=stockholm.format(start+series.length*STEP);
  if(!first.endsWith("01 00:00")|| first.slice(4)!==end.slice(4)||Number(end.slice(0,4))!==Number(first.slice(0,4))+1) throw Error("Use 12 complete consecutive Stockholm billing months, starting on the first.");
  return {rows:prepare(start,series),pv:names.includes("pv_kwh"),hp:names.includes("hp_kwh"),existing:existing||series.some(v=>v[4]||v[5])};
}
export function replay(rows,c,capacity=0,shift=false) {
  const moved=new Float64Array(rows.length);
  const available=rows.map(r=>Math.min(r.hp*c.flex/100,r.imp));
  if(shift) for(let i=0;i<rows.length;i++){
    let room=Math.min(Math.max(0,rows[i].exp-rows[i].imp),c.shiftKw/4);
    for(let j=i+1;j<rows.length && j<=i+c.hours*4 && rows[j].stamp.slice(0,10)===rows[i].stamp.slice(0,10) && room>0;j++){
      const debit=Math.min(room/1.05,available[j]);
      moved[j]-=debit; moved[i]+=debit*1.05; available[j]-=debit; room-=debit*1.05;
    }
  }
  const eta=Math.sqrt(c.eff/100), monthly={}, trace=[];
  let soc=0,bill=0,imports=0,exports=0,load=0,pv=0,winter=0,peak=-1,peakIndex=0,week=0,weekMax=0,weekEnd=0,winterCount=0,loss=0;
  rows.forEach((r,i)=>{
    const m=monthly[r.month]??={imp:0,exp:0,pv:0,bill:c.fixed};
    const more=Math.max(0,moved[i]),less=Math.max(0,-moved[i]);
    let imp=r.imp-Math.min(less,r.imp)+Math.max(0,more-r.exp);
    let exp=r.exp-Math.min(more,r.exp)+Math.max(0,less-r.imp);
    const charge=Math.min(Math.max(0,exp-imp),c.kw/4,(capacity-soc)/eta);
    const out=Math.min(Math.max(0,imp-exp),c.kw/4,soc*eta);
    soc=Math.max(0,Math.min(capacity,soc+charge*eta-out/eta));
    imp-=out; exp-=charge; loss+=charge*(1-eta)+out*(1/eta-1);
    m.imp+=imp; m.exp+=exp; m.pv+=r.pv; m.bill+=imp*c.buy-exp*c.sell;
    imports+=imp; exports+=exp; load+=r.load+moved[i]; pv+=r.pv;
    trace.push(imp);
    if(r.winter){
      winter+=imp; week+=imp; winterCount++;
      if(winterCount>672) week-=trace[i-672];
      if(winterCount>=672 && week>weekMax){weekMax=week;weekEnd=i;}
    } else {week=0;winterCount=0;}
    if(imp*4>peak){peak=imp*4;peakIndex=i;}
  });
  bill=Object.values(monthly).reduce((s,m)=>s+m.bill,0);
  return {bill,imports,exports,load,pv,monthly,winter,peak,peakIndex,weekMax,weekEnd,loss,soc,trace,moved,selfUse:pv?(pv-exports)/pv:0,sufficiency:load?(load-imports)/load:0};
}
export function compare(rows,c,meta){
  const battery=meta.pv&&!meta.existing&&c.batteryOK;
  const heat=meta.pv&&meta.hp&&!meta.existing&&c.heatOK;
  const choices=[["Keep current system",0,false,0,true],["Schedule heat pump",0,true,c.controls,heat],["Small battery",c.small,false,c.smallPrice,battery],["Large battery",c.large,false,c.largePrice,battery],["Small battery + scheduling",c.small,true,c.smallPrice+c.controls,battery&&heat]];
  let base;
  const factor=c.rate===0?c.years:(1-(1+c.rate/100)**(-c.years))/(c.rate/100);
  return choices.map(([name,size,shift,cost,enabled],i)=>{
    if(!enabled)return {name,enabled};
    const result=replay(rows,c,size,shift);
    if(!i)base=result;
    const saving=base.bill-result.bill,ceiling=saving*factor;
    return {name,size,cost,result,saving,ceiling,npv:ceiling-cost,enabled};
  });
}
