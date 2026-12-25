"use strict";
// Tests the actual app.js event handlers with a minimal DOM contract.
// A separate optional Chromium test checks real rendering.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const model=require("../assets/model.js");
const html=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
const app=fs.readFileSync(path.join(__dirname,"../assets/app.js"),"utf8");
const ids=new Map(),all=[];
const camel=value=>value.replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
let activeElement=null;
class Element{
  constructor(attrs,tag){
    this.attrs=attrs;this.tagName=tag;
    this.dataset=Object.fromEntries(Object.entries(attrs).filter(([k])=>k.startsWith("data-")).map(([k,v])=>[camel(k.substring(5)),v]));
    this.style={setProperty(k,v){this[k]=v;}};
    this.listeners=new Map();this.value=attrs.value||"";
    this.hidden=Object.hasOwn(attrs,"hidden");
    this.firstChild={textContent:""};this.textContent="";
    this.className=attrs.class||"";
    this.classList={
      toggle:(cls,on)=>{const a=new Set(this.className.split(/\s+/).filter(Boolean));if(on)a.add(cls);else a.delete(cls);this.className=[...a].join(" ");},
      contains:cls=>this.className.split(/\s+/).includes(cls)
    };
  }
  setAttribute(k,v){this.attrs[k]=v;}
  getAttribute(k){return this.attrs[k]??null;}
  addEventListener(event,callback){this.listeners.set(event,callback);}
  trigger(event){assert.ok(this.listeners.has(event),"Missing listener: "+event);this.listeners.get(event)({target:this});}
  focus(){activeElement=this;}
  scrollIntoView(){this.scrolled=true;}
}
for(const match of html.matchAll(/<([a-z][a-z0-9-]*)(\s[^<>]*?)?>/gi)){
  const attrs={};
  for(const attr of (match[2]||"").matchAll(/([\w:-]+)(?:="([^"]*)")?/g))attrs[attr[1]]=attr[2]??"";
  const el=new Element(attrs,match[1]);all.push(el);
  if(attrs.id){assert.ok(!ids.has(attrs.id),"Duplicate id: "+attrs.id);ids.set(attrs.id,el);}
}
const get=id=>{assert.ok(ids.has(id),"Missing HTML id: "+id);return ids.get(id);};
const queryAll=sel=>{assert.match(sel,/^\[data-[\w-]+\]$/);const a=sel.slice(1,-1);return all.filter(e=>Object.hasOwn(e.attrs,a));};
const document={getElementById:get,querySelectorAll:queryAll};
const window={NovaModel:model,matchMedia:()=>({matches:true})};
vm.runInNewContext(app,{window,document,Intl});
function clickData(group,value,index=0){
  const el=queryAll("[data-"+group+"]").filter(e=>e.dataset[camel(group)]===String(value))[index];
  assert.ok(el);el.trigger("click");
  for(const e of queryAll("[data-"+group+"]"))assert.equal(e.getAttribute("aria-pressed"),String(e.dataset[camel(group)]===String(value)));
}
function input(id,value){const el=get(id);el.value=String(value);el.trigger("input");}
assert.equal(get("warm-count").textContent,"176");
assert.equal(get("hot-count").textContent,"18");
assert.equal(get("funnel-conversion").textContent,"43%");
assert.equal(get("base-staff").textContent,"10");
assert.equal(get("reserve-staff").textContent,"12");
for(const [month,warm,hot] of [["june","92","9"],["july","127","14"],["august","176","18"]]){
  clickData("month",month);
  assert.equal(get("warm-count").textContent,warm);assert.equal(get("hot-count").textContent,hot);
  assert.equal(queryAll("[data-chart]").filter(e=>e.classList.contains("chart-active")).length,1);
  assert.ok(queryAll("[data-chart]").find(e=>e.dataset.chart===month).classList.contains("chart-active"));
}
clickData("lead","warm");assert.equal(get("funnel-conversion").textContent,"7%");assert.equal(get("funnel-dialog").textContent,"64");assert.equal(get("bar-order").style.width,"18%");
clickData("lead","hot");assert.equal(get("funnel-conversion").textContent,"43%");assert.equal(get("funnel-paid").textContent,"43");
clickData("schedule","6",0);assert.equal(get("base-staff").textContent,"9");assert.equal(get("detail-base-staff").textContent,"9");
clickData("schedule","5",1);assert.equal(get("base-staff").textContent,"10");
for(const [n,status] of [[6,"deficit"],[7,"balance"],[8,"reserve"]]){
  input("managers",n);assert.ok(get("capacity-box").classList.contains(status));assert.ok(get("detail-status-box").classList.contains(status));
  assert.equal(get("detail-managers").value,String(n));assert.equal(get("detail-manager-count").textContent,String(n));
}
get("staff-details").trigger("click");assert.equal(get("analysis-detail").hidden,false);
assert.equal(get("staff-details").getAttribute("aria-expanded"),"true");
assert.equal(activeElement,get("detail-heading"));
clickData("scenario","launch");assert.equal(get("minimum-shift").textContent,"Минимум 17 в смене");
assert.equal(get("compact-scenario").textContent,"Средний запуск");
input("detail-managers",17);assert.ok(get("capacity-box").classList.contains("balance"));assert.equal(get("managers").value,"17");
assert.equal(get("required-hours").firstChild.textContent,"114,5");
clickData("scenario","peak");assert.equal(get("minimum-shift").textContent,"Минимум 27 в смене");
assert.ok(get("capacity-box").classList.contains("deficit"));
input("detail-managers",27);assert.ok(get("capacity-box").classList.contains("balance"));assert.equal(get("manager-count").textContent,"27");
assert.equal(get("required-hours").firstChild.textContent,"188,2");
clickData("scenario","base");input("detail-managers",7);
assert.equal(get("capacity-difference").firstChild.textContent,"+1");
assert.equal(get("per-person").firstChild.textContent,"6,86");
assert.equal(get("detail-reserve-staff").textContent,"12");
get("close-details").trigger("click");assert.equal(get("analysis-detail").hidden,true);assert.equal(activeElement,get("staff-details"));
get("contractor-details").trigger("click");assert.equal(get("analysis-detail").hidden,false);assert.equal(activeElement,get("contractor-detail-heading"));
get("hero-recommendation").trigger("click");assert.equal(get("recommendation-body").hidden,false);assert.equal(get("recommendation-toggle").getAttribute("aria-expanded"),"true");assert.ok(get("recommendation").scrolled);
get("recommendation-toggle").trigger("click");assert.equal(get("recommendation-body").hidden,true);
get("recommendation-toggle").trigger("click");assert.equal(get("recommendation-body").hidden,false);
console.log("OK: HTML DOM-contract + all controls, synced sliders/schedules, scenario switching, details and recommendation.");
