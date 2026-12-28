import * as db from './db.js';
import {goalFrom,SPORTS,burn} from './goals.js';
import {load,find,all,search,esc,fmt,nutrientRows} from './foods.js';
import {scale,sum} from './nutrition.js';
import {UNITS,toBase} from './units.js';
const BASE=['Frühstück','Mittagessen','Abendessen','Snacks'];
export const today=()=>new Date().toLocaleDateString('sv');
const shift=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return x.toLocaleDateString('sv')};
const nice=d=>new Date(d+'T12:00').toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
const link=(...p)=>'#'+p.map(encodeURIComponent).join('/');
export let target=null; // zuletzt gewählte Mahlzeit, z. B. für den Weg über den Scanner
let undo=null;
export const clearTarget=()=>{target=null};
const calc=i=>scale(i.snap,i.amount,i.unit);
const kcal=t=>t?.kcal?(t.kcal.estimated?'≈ ':'')+fmt(t.kcal.value)+' kcal':'– kcal';
const meals=async date=>(await db.readAll()).meals.filter(m=>m.date===date&&m.items.length);
const config=async()=>(await db.readAll()).settings.find(s=>s.id==='meals')?.list??BASE;
const names=async list=>{const c=await config();return[...c,...list.map(m=>m.category).filter(x=>!c.includes(x))]};

async function change(date,category,fn){
 const id=date+'|'+category,now=new Date().toISOString();
 const m=(await db.readAll()).meals.find(m=>m.id===id)??{id,date,category,items:[],createdAt:now};
 await db.put('meals',{...m,items:fn(m.items),updatedAt:now});
}
function totals(items,open){
 const t=sum(items.map(calc)),n=items.length;
 const main=[['kcal','Energie','kcal'],['protein','Protein','g'],['carbs','Kohlenhydrate','g'],['fat','Fett','g']];
 const row=([k,name,u])=>{const v=t[k];return`<div class="row"><span>${name}${v?.missing?` <span class="muted">(${v.missing} von ${n} ohne Angabe)</span>`:''}</span><span>${v?(v.estimated?'≈ ':'')+fmt(v.value)+' '+u:'–'}</span></div>`};
 const gaps=Object.values(t).some(v=>v.missing);
 return main.map(row).join('')+`<details${open?' open':''}><summary>Alle Nährwerte des Tages</summary>${nutrientRows(t)}${gaps?'<p class="muted">Summen enthalten nur bekannte Werte und können zu niedrig sein.</p>':''}</details>`;
}
const itemRow=(date,cat,i)=>`<a class="row" href="${link('entry',date,cat,i.id)}"><span>${esc(i.nameSnapshot)} <span class="muted">${fmt(i.amount)} ${UNITS[i.unit]}</span></span><span>${kcal(calc(i))}</span></a>`;

const dayName=d=>d===today()?'Heute':d===shift(today(),-1)?'Gestern':d===shift(today(),1)?'Morgen':new Date(d+'T12:00').toLocaleDateString('de-DE',{weekday:'long'});

function summary(items,goal,date){
 const t=sum(items.map(calc)),eat=Math.round(t.kcal?.value??0),g=goal?.show?goal:null,rest=g?g.kcal-eat:0;
 const macro=(k,n)=>`<div><span>${n}</span>${g?`<progress max="${Math.round(g[k])}" value="${t[k]?.value??0}" aria-label="${n}"></progress>`:''}<small>${fmt(Math.round(t[k]?.value??0))}${g?' / '+Math.round(g[k]):''} g</small></div>`;
 return`<section class="card hero-card"><div class="daynav"><a class="arrow" href="${link('tagebuch',shift(date,-1))}" aria-label="Vorheriger Tag">‹</a><label class="datepick"><b>${dayName(date)}</b><small>${nice(date)}</small><input type="date" id="date" value="${date}" aria-label="Datum wählen"></label><a class="arrow" href="${link('tagebuch',shift(date,1))}" aria-label="Nächster Tag">›</a></div>
 <div class="sum"><div><b>${fmt(eat)}</b><small>gegessen</small></div>
 <div class="ring" style="--p:${g?Math.min(100,eat/g.kcal*100):0}"><div><b>${g?fmt(Math.abs(rest)):fmt(eat)}</b><small>${!g?'kcal':rest<0?'kcal über Ziel':'kcal übrig'}</small></div></div>
 <div>${g?`<b>${fmt(g.kcal)}</b><small>Ziel</small>`:'<a href="#ziel">Ziel festlegen</a>'}</div></div>${g?.extra?`<p class="muted">Ziel inklusive ${fmt(g.extra)} kcal aus Aktivität</p>`:''}${g?.note?`<p class="muted">${g.note}</p>`:''}<div class="macros">${macro('carbs','Kohlenhydrate')}${macro('protein','Protein')}${macro('fat','Fett')}</div>${items.length?`<details class="all"><summary>Alle Nährwerte</summary>${totals(items)}</details>`:''}</section>`;
}
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const head=(tile,title,sub,end)=>`<div class="head">${tile}<div class="grow"><h2>${title}</h2><small>${sub}</small></div>${end}</div>`;
const toggle=(id,label,sign)=>`<button type="button" class="round" data-open="${id}" aria-controls="${id}" aria-expanded="false" aria-label="${label}">${sign}</button>`;
const glasses=ml=>{const full=Math.floor(ml/250),n=Math.max(8,full+1);return Array.from({length:n},(_,i)=>`<button type="button" class="glass${i<full?' full':''}" data-g="${i}" aria-pressed="${i<full}" aria-label="Glas ${i+1}, 250 ml"><i></i></button>`).join('')};
const firstLine=t=>(t??'').trim().split('\n')[0]||'Noch leer';
async function day(el,date){
 const list=await meals(date),entry=(await db.readAll()).dayNotes.find(n=>n.id===date)??{id:date};
 const items=list.flatMap(m=>m.items),goal=goalFrom(await db.readAll(),date);
 const cats=await names(list),acts=entry.activities??[],kg=v=>v?fmt(v)+' kg':'Noch nicht eingetragen';
 el.innerHTML=`<div class="title"><h1>Tagebuch</h1><a class="arrow" href="${link('meals',date)}" aria-label="Mahlzeiten bearbeiten">✎</a></div>
 ${undo?'<p role="status">Eintrag gelöscht. <button id="undo">Rückgängig</button></p>':''}
 ${summary(items,goal,date)}
 ${cats.map((c,n)=>{const m=list.find(m=>m.category===c);return`<section class="card">${head(`<span class="tile t${n%4}" aria-hidden="true">${esc([...c][0]??'')}</span>`,esc(c),m?kcal(sum(m.items.map(calc))):'Noch leer',`<a class="round" href="${link('add',date,c)}" aria-label="Zu ${esc(c)} hinzufügen">+</a>`)}${m?m.items.map(i=>itemRow(date,c,i)).join(''):''}</section>`}).join('')}
 <section class="card">${head('','Aktivitäten',acts.length?fmt(acts.reduce((s,a)=>s+a.kcal,0))+' kcal':'Noch keine',toggle('act','Aktivität eintragen','+'))}${acts.map(a=>`<div class="row"><span>${esc(a.name)} <span class="muted">${a.minutes?a.minutes+' min':''}</span></span><span>${fmt(a.kcal)} kcal <button class="round" data-a="${esc(a.id)}" aria-label="${esc(a.name)} löschen">×</button></span></div>`).join('')}
 <form id="act" class="fold" hidden><select name="s" aria-label="Sportart">${Object.keys(SPORTS).map(n=>`<option>${n}</option>`).join('')}<option>Sonstiges</option></select><input name="min" inputmode="numeric" placeholder="Minuten" aria-label="Minuten"><input name="kcal" inputmode="numeric" placeholder="kcal (optional)" aria-label="Verbrannte Kalorien"><button>Eintragen</button></form></section>
 <section class="card">${head('','Wasser',`<span id="water">${fmt(entry.water??0)} ml</span>`,'<button class="round" data-w="-250" aria-label="250 ml Wasser abziehen">−</button><button class="round wide-btn" data-w="250">+250 ml</button>')}<div class="glasses" id="glasses">${glasses(entry.water??0)}</div></section>
 <section class="card">${head(`<span class="tile scale">${svg('M4 4h16v16H4zM8 10a6 6 0 018 0M12 12l2-3')}<small id="scaleVal">${entry.weight?fmt(entry.weight):''}</small></span>`,'Gewicht',`<span id="weightText">${kg(entry.weight)}</span>`,toggle('weightBox','Gewicht eintragen',entry.weight?'✎':'+'))}<form id="weightBox" class="fold" hidden novalidate><input id="weight" inputmode="decimal" enterkeyhint="done" aria-label="Gewicht in kg" placeholder="kg" value="${String(entry.weight??'').replace('.',',')}"><button>Speichern</button></form></section>
 <section class="card">${head(`<span class="tile">${svg('M5 19l1-4L16 5l3 3L9 18zM14 7l3 3')}</span>`,'Tagesnotiz',`<span id="noteText" class="clip">${esc(firstLine(entry.text))}</span>`,toggle('noteBox','Notiz schreiben','✎'))}<div id="noteBox" class="fold" hidden><textarea id="note" rows="2" enterkeyhint="done" aria-label="Tagesnotiz">${esc(entry.text??'')}</textarea><button type="button" id="noteDone">Fertig</button></div></section>
 <p id="status" class="toast" role="status"></p>`;
 const q=s=>el.querySelector(s);
 q('#date').onchange=e=>{if(e.target.value)location.hash=link('tagebuch',e.target.value)};
 if(q('#undo'))q('#undo').onclick=async()=>{const u=undo;undo=null;await change(u.date,u.cat,l=>[...l,u.item]);day(el,date)};
 const save=async patch=>{try{Object.assign(entry,patch);await db.put('dayNotes',{...entry});return true}catch(x){q('#status').textContent='Speichern fehlgeschlagen: '+x.message}};
 const water=async ml=>{const before=Math.floor((entry.water??0)/250);if(!await save({water:Math.max(0,ml)}))return;q('#water').textContent=fmt(entry.water)+' ml';q('#glasses').innerHTML=glasses(entry.water);q('#glasses').querySelectorAll('.full').forEach((g,i)=>{if(i>=before)g.classList.add('new')});wireGlasses()};
 const wireGlasses=()=>el.querySelectorAll('[data-g]').forEach(g=>g.onclick=()=>{const i=Number(g.dataset.g);water(g.classList.contains('full')&&i===Math.floor(entry.water/250)-1?i*250:(i+1)*250)});
 el.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>water((entry.water??0)+Number(b.dataset.w)));wireGlasses();
 const done=id=>{const box=q('#'+id),card=box.closest('.card');box.hidden=true;card.querySelector('[data-open]').setAttribute('aria-expanded',false);card.classList.remove('pop');void card.offsetWidth;card.classList.add('pop')};
 q('#weightBox').onsubmit=async e=>{e.preventDefault();const t=q('#weight').value.trim(),v=Number(t.replace(',','.'));if(t&&!(v>=20&&v<=400)){q('#status').textContent='Bitte ein Gewicht zwischen 20 und 400 kg eingeben.';return}if(await save({weight:t?v:undefined})){q('#weightText').textContent=kg(entry.weight);q('#scaleVal').textContent=entry.weight?fmt(entry.weight):'';done('weightBox');q('#status').textContent='Gewicht gespeichert.';setTimeout(()=>{if(q('#status'))q('#status').textContent=''},2500)}};
 el.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{if(await save({activities:entry.activities.filter(a=>a.id!==b.dataset.a)}))day(el,date)});
 q('#act').onsubmit=async e=>{
  e.preventDefault();const x=e.target.elements,min=Number(x.min.value)||0,data=await db.readAll();
  const kg=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1)?.weight??data.settings.find(s=>s.id==='profile')?.weight;
  const kcal=Number(x.kcal.value.replace(',','.'))||(SPORTS[x.s.value]&&kg&&min>0?burn(SPORTS[x.s.value],kg,min):0);
  if(!(kcal>0&&kcal<=10000&&min>=0&&min<=1440)){q('#status').textContent='Bitte Minuten (mit hinterlegtem Gewicht) oder kcal angeben.';return}
  if(await save({activities:[...(entry.activities??[]),{id:crypto.randomUUID(),name:x.s.value,minutes:min,kcal:Math.round(kcal)}]}))day(el,date);
 };
 const note=q('#note'),grow=()=>{note.style.height='auto';note.style.height=note.scrollHeight+2+'px'};
 note.oninput=()=>{grow();q('#noteText').textContent=firstLine(note.value);save({text:note.value})};
 q('#noteDone').onclick=()=>done('noteBox');
 note.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();note.blur();done('noteBox')}};
 el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
  const box=q('#'+b.dataset.open);box.hidden=!box.hidden;b.setAttribute('aria-expanded',!box.hidden);
  if(!box.hidden){if(box.contains(note))grow();box.querySelector('input:not([type=hidden]),textarea,.dd-btn')?.focus()}
 });
}
async function manage(el,date){
 const list=await config(),today_=await meals(date);
 el.innerHTML=`<p><a href="${link('tagebuch',date)}">‹ Fertig</a></p><h1>Mahlzeiten</h1><p class="muted">Gilt für alle Tage. Beim Entfernen bleiben vorhandene Einträge erhalten.</p>
 ${list.map((c,i)=>`<div class="row"><input data-i="${i}" value="${esc(c)}" maxlength="40" aria-label="Name"> <button data-x="${i}">Entfernen</button></div>`).join('')}
 <form id="new"><p><input name="n" maxlength="40" placeholder="Neue Mahlzeit" required> <button>Hinzufügen</button></p></form><p id="err" role="alert"></p>
 ${today_.length?`<h2>Kopieren</h2><p class="muted">Vom ${nice(date)} auf:</p><input type="date" id="to" value="${today()}">${today_.map(m=>`<div class="row"><span>${esc(m.category)}</span><button data-copy="${esc(m.category)}">Kopieren</button></div>`).join('')}`:''}`;
 const err=t=>el.querySelector('#err').textContent=t;
 const store=l=>db.put('settings',{id:'meals',list:l});
 const guard=fn=>async e=>{e?.preventDefault?.();try{await fn(e)}catch(x){err('Speichern fehlgeschlagen: '+x.message)}};
 el.querySelectorAll('[data-i]').forEach(inp=>inp.onchange=guard(async()=>{
  const old=list[inp.dataset.i],name=inp.value.trim();
  if(!name||list.includes(name)){inp.value=old;err('Name ist leer oder schon vergeben.');return}
  // Umbenennen gilt auch für frühere Tage; der Inhalt der Einträge bleibt gleich.
  for(const m of (await db.readAll()).meals.filter(m=>m.category===old)){await change(m.date,name,l=>[...l,...m.items]);await db.remove('meals',m.id)}
  await store(list.map(c=>c===old?name:c));manage(el,date);
 }));
 el.querySelectorAll('[data-x]').forEach(b=>b.onclick=guard(async()=>{
  if(list.length===1)return err('Mindestens eine Mahlzeit muss bleiben.');
  await store(list.filter((_,i)=>i!=b.dataset.x));manage(el,date);
 }));
 el.querySelector('#new').onsubmit=guard(async e=>{
  const n=e.target.n.value.trim();if(!n||list.includes(n))return err('Name ist leer oder schon vergeben.');
  await store([...list,n]);manage(el,date);
 });
 el.querySelectorAll('[data-copy]').forEach(b=>b.onclick=guard(async()=>{
  const to=el.querySelector('#to').value,src=today_.find(m=>m.category===b.dataset.copy);
  if(!to)return err('Bitte ein Datum wählen.');
  b.disabled=true;
  await change(to,src.category,l=>[...l,...src.items.map(i=>({...i,id:crypto.randomUUID(),createdAt:new Date().toISOString()}))]);
  b.textContent='Kopiert';
 }));
}
async function recent(){
 const items=(await db.readAll()).meals.flatMap(m=>m.items).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 return[...new Map(items.reverse().map(i=>[i.foodId,i])).values()].reverse();
}
async function pick(el,date,cat){
 target={date,cat};
 const {fav}=await load(),list=await all(),used=await recent();
 el.innerHTML=`<p><a href="${link('tagebuch',date)}">‹ Zurück</a></p><h1>Zu ${esc(cat)}</h1><p><a class="btn" href="#scan">Barcode scannen</a> <a class="btn" href="#lebensmittel">Online suchen oder anlegen</a></p><input type="search" id="q" placeholder="Lebensmittel suchen" aria-label="Lebensmittel suchen"><div id="hits"></div>`;
 const q=el.querySelector('#q'),hits=el.querySelector('#hits'),by=new Map(list.map(f=>[f.id,f]));
 const row=f=>`<a class="row" href="${link('entry',date,cat,'new:'+f.id)}"><span>${esc(f.name)} <span class="muted">${esc(f.brand)}</span></span><span>+</span></a>`;
 const group=(t,l)=>l.length?`<h2>${t}</h2>${l.map(row).join('')}`:'';
 const show=()=>{
  if(q.value.trim()){hits.innerHTML=search(list,q.value).slice(0,40).map(row).join('')||'<p class="muted">Nichts gefunden.</p>';return}
  const last=used.map(i=>by.get(i.foodId)).filter(Boolean).slice(0,10);
  hits.innerHTML=group('Zuletzt verwendet',last)+group('Favoriten',list.filter(f=>fav.has(f.id)&&!last.includes(f)))||'<p class="muted">Tippe, um zu suchen.</p>';
 };
 q.oninput=show;show();
}
async function entry(el,date,cat,ref){
 const isNew=ref.startsWith('new:');let item,prev;
 if(isNew){
  const {own}=await load(),f=await find(ref.slice(4),own);
  if(!f)throw new Error('Lebensmittel nicht gefunden');
  prev=(await recent()).find(i=>i.foodId===f.id);
  const snap={referenceAmount:f.referenceAmount,referenceUnit:f.referenceUnit,nutrients:f.nutrients,units:f.units,density:f.density};
  item={foodId:f.id,nameSnapshot:f.name,snap,amount:100,unit:f.referenceUnit};
  if(f.source==='recipe'){item.amount=1;item.unit='portion'}
  if(prev&&toBase(prev.amount,prev.unit,snap)!==null){item.amount=prev.amount;item.unit=prev.unit}
 }else{
  item=(await meals(date)).find(m=>m.category===cat)?.items.find(i=>i.id===ref);
  if(!item){location.replace(link('tagebuch',date));return}
 }
 const cats=await names(await meals(date));
 if(!cats.includes(cat)){if(isNew)cat=cats[0];else cats.push(cat)}
 const units=Object.keys(UNITS).filter(u=>toBase(1,u,item.snap)!==null);
 el.innerHTML=`<p><a href="${link('tagebuch',date)}">‹ Tagebuch</a></p><h1>${esc(item.nameSnapshot)}</h1><form>
 <label class="row"><span>Menge</span><input name="amount" inputmode="decimal" value="${String(item.amount).replace('.',',')}"></label>
 <label class="row"><span>Einheit</span><select name="unit">${units.map(u=>`<option value="${u}"${u===item.unit?' selected':''}>${UNITS[u]}</option>`).join('')}</select></label>
 <label class="row"><span>Datum</span><input type="date" name="date" value="${date}" required></label>
 <label class="row"><span>Mahlzeit</span><select name="cat">${cats.map(c=>`<option${c===cat?' selected':''}>${esc(c)}</option>`).join('')}</select></label>
 <p id="err" role="alert"></p><p><button>${isNew?'Eintragen':'Speichern'}</button>${isNew?'':' <button type="button" id="del">Löschen</button>'}</p></form><div id="values"></div>`;
 const fm=el.querySelector('form'),x=fm.elements,num=()=>Number(x.amount.value.trim().replace(',','.')||NaN);
 const show=()=>{const s=scale(item.snap,num(),x.unit.value);el.querySelector('#values').innerHTML=s?nutrientRows(s):''};
 x.amount.oninput=x.unit.onchange=show;show();
 const fail=e=>el.querySelector('#err').textContent='Speichern fehlgeschlagen: '+e.message;
 let busy=false;
 fm.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  if(!(num()>0&&num()<Infinity)){el.querySelector('#err').textContent='Bitte eine Menge über 0 eingeben.';return}
  busy=true;
  const rec={...item,id:item.id??crypto.randomUUID(),createdAt:item.createdAt??new Date().toISOString(),amount:num(),unit:x.unit.value};
  try{
   const to=x.date.value,c=x.cat.value;
   await change(to,c,l=>l.some(i=>i.id===rec.id)?l.map(i=>i.id===rec.id?rec:i):[...l,rec]);
   if(!isNew&&(to!==date||c!==cat))await change(date,cat,l=>l.filter(i=>i.id!==rec.id));
   target=null;undo=null;location.replace(link('tagebuch',to));
  }catch(x){busy=false;fail(x)}
 };
 if(!isNew)el.querySelector('#del').onclick=async()=>{try{await change(date,cat,l=>l.filter(i=>i.id!==item.id));undo={date,cat,item};location.replace(link('tagebuch',date))}catch(e){fail(e)}};
}
export function show(el,page,a,b,c){
 const run=page==='add'?pick(el,a,b):page==='entry'?entry(el,a,b,c):page==='meals'?manage(el,a):day(el,/^\d{4}-\d\d-\d\d$/.test(a)?a:today());
 run.catch(e=>el.innerHTML=`<p>Fehler: ${esc(e.message)}. Bitte die App neu öffnen.</p>`);
}
