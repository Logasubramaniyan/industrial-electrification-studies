import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {prepare,compare,importCsv,replay} from "../public/model.mjs";
const start=Date.UTC(2015,11,31,23);
const raw=JSON.parse(gunzipSync(fs.readFileSync(new URL("../public/residential4.json.gz",import.meta.url))));
const rows=prepare(start,raw.map(r=>r.map(x=>x/1000)));
const config={buy:2,sell:.6,fixed:450,kw:3,eff:90,small:5,large:10,smallPrice:12000,largePrice:40000,heatOK:true,batteryOK:true,controls:2500,flex:25,hours:3,shiftKw:1,rate:4,years:12};
const meta={pv:true,hp:true};
test("measured baseline preserves gross meter flows and twelve monthly fees",()=>{
 const r=replay(rows,config);
 assert.equal(rows.length,35136);assert.equal(Object.keys(r.monthly).length,12);
 assert.ok(Math.abs(r.bill-(12*450+2*r.imports-.6*r.exports))<1e-6);
 assert.ok(Math.abs(r.imports-3919.6)<1);assert.ok(Math.abs(r.exports-8698.4)<1);
});
test("charge/discharge conserves energy including losses and residual SOC",()=>{
 for(const shift of [true,false]){
 const r=replay(rows,config,5,shift);
 assert.ok(Math.abs(r.pv+r.imports-r.exports-r.load-r.loss-r.soc)<1e-7);
 assert.ok(r.soc>=0 && r.soc<=5);assert.ok(r.trace.every(n=>n>=0));}
});
test("changing only the small quote flips the recommendation",()=>{
 for(const [price,winner] of [[12000,"Small battery"],[32000,"Keep current system"]]){
 const options=compare(rows,{...config,smallPrice:price},meta);
 assert.equal(options.reduce((a,b)=>a.npv>b.npv?a:b).name,winner);
 assert.ok(Math.abs(options[2].ceiling-14523.71)<.02);}
});
test("absent generation or an existing battery gates upgrade claims",()=>{
 for(const m of [{pv:false,hp:true},{...meta,existing:true}]){
 assert.equal(compare(rows,config,m).filter(x=>x.enabled).length,1);}
});
test("CSV accepts a whole local year across both clock changes and rejects a gap",()=>{
 const lines=rows.map((r,i)=>[new Date(start+i*900000).toISOString(),r.imp,r.exp,r.pv,r.hp].join(","));
 const header="timestamp,import_kwh,export_kwh,pv_kwh,hp_kwh\n";
 assert.equal(importCsv(header+lines.join("\n")).rows.length,35136);
 lines.splice(400,1);assert.throws(()=>importCsv(header+lines.join("\n")),/gap/);
 assert.throws(()=>importCsv(header+lines.join("\n"),true),/charge_kwh/);
});
