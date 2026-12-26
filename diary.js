import * as db from './db.js';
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
const calc=i=>scale(i.snap,i.amount,i.unit);
const kcal=t=>t?.kcal?(t.kcal.estimated?'≈ ':'')+fmt(t.kcal.value)+' kcal':'– kcal';
const meals=async date=>(await db.readAll()).meals.filter(m=>m.date===date&&m.items.length);
const names=list=>[...BASE,...list.map(m=>m.category).filter(c=>!BASE.includes(c))];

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

async function day(el,date){
 const list=await meals(date),data=await db.readAll(),note=data.dayNotes.find(n=>n.id===date)?.text??'';
 const items=list.flatMap(m=>m.items);
 el.innerHTML=`<h1>Tagebuch</h1><p class="daynav"><a class="btn" href="${link('tagebuch',shift(date,-1))}" aria-label="Vorheriger Tag">‹</a> <input type="date" id="date" value="${date}"> <a class="btn" href="${link('tagebuch',shift(date,1))}" aria-label="Nächster Tag">›</a></p><p class="muted">${nice(date)}</p>
 ${undo?'<p role="status">Eintrag gelöscht. <button id="undo">Rückgängig</button></p>':''}
 ${items.length?totals(items):''}
 ${names(list).map(c=>{const m=list.find(m=>m.category===c);return`<div class="row"><h2>${esc(c)}</h2><a class="btn" href="${link('add',date,c)}" aria-label="Zu ${esc(c)} hinzufügen">+</a></div>${m?m.items.map(i=>itemRow(date,c,i)).join('')+`<details><summary>${kcal(sum(m.items.map(calc)))}, Mahlzeit kopieren</summary><form data-c="${esc(c)}"><input type="date" value="${today()}" required> <button>Dorthin kopieren</button></form></details>`:''}`}).join('')}
 <form id="own"><h2>Eigene Mahlzeit</h2><input name="n" maxlength="40" placeholder="z. B. Zweites Frühstück" required> <button>Anlegen</button></form>
 <h2><label for="note">Tagesnotiz</label></h2><textarea id="note" rows="3">${esc(note)}</textarea><p id="status" role="status"></p>`;
 const q=s=>el.querySelector(s);
 q('#date').onchange=e=>{if(e.target.value)location.hash=link('tagebuch',e.target.value)};
 if(q('#undo'))q('#undo').onclick=async()=>{const u=undo;undo=null;await change(u.date,u.cat,l=>[...l,u.item]);day(el,date)};
 el.querySelectorAll('form[data-c]').forEach(f=>f.onsubmit=async e=>{
  e.preventDefault();const to=f.querySelector('input').value,src=list.find(m=>m.category===f.dataset.c);
  await change(to,src.category,l=>[...l,...src.items.map(i=>({...i,id:crypto.randomUUID(),createdAt:new Date().toISOString()}))]);
  if(to===date)day(el,date);else location.hash=link('tagebuch',to);
 });
 q('#own').onsubmit=e=>{e.preventDefault();const n=e.target.n.value.trim();if(n)location.hash=link('add',date,n)};
 q('#note').onchange=async e=>{try{await db.put('dayNotes',{id:date,text:e.target.value});q('#status').textContent='Notiz gespeichert.'}catch(x){q('#status').textContent='Speichern fehlgeschlagen: '+x.message}};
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
  if(prev&&toBase(prev.amount,prev.unit,snap)!==null){item.amount=prev.amount;item.unit=prev.unit}
 }else{
  item=(await meals(date)).find(m=>m.category===cat)?.items.find(i=>i.id===ref);
  if(!item){location.replace(link('tagebuch',date));return}
 }
 const cats=names(await meals(date));if(!cats.includes(cat))cats.push(cat);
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
async function overview(el){
 const list=await meals(today()),items=list.flatMap(m=>m.items),{fav,own}=await load();
 const favs=(await all()).filter(f=>fav.has(f.id)),used=(await recent()).slice(0,5);
 const week=await Promise.all([1,2,3].map(async n=>{const d=shift(today(),-n);return[d,(await meals(d)).flatMap(m=>m.items)]}));
 el.innerHTML=`<h1>Heute</h1><p class="muted">${nice(today())}</p>${items.length?totals(items):''}
 ${names(list).map(c=>`<a class="row" href="${link('add',today(),c)}"><span>${esc(c)} <span class="muted">${esc(list.find(m=>m.category===c)?.items.map(i=>i.nameSnapshot).join(', ')??'noch leer')}</span></span><span>+</span></a>`).join('')}
 ${used.length?'<h2>Zuletzt verwendet</h2>'+used.map(i=>`<a class="row" href="${link('entry',today(),target?.cat??'Snacks','new:'+i.foodId)}"><span>${esc(i.nameSnapshot)}</span><span>+</span></a>`).join(''):''}
 ${favs.length?'<h2>Favoriten</h2>'+favs.map(f=>`<a class="row" href="${link('food',f.id)}">${esc(f.name)}</a>`).join(''):''}
 <h2>Letzte Tage</h2>${week.map(([d,i])=>`<a class="row" href="${link('tagebuch',d)}"><span>${nice(d)}</span><span class="muted">${i.length?kcal(sum(i.map(calc))):'nichts eingetragen'}</span></a>`).join('')}`;
}
export function show(el,page,a,b,c){
 const run=page==='add'?pick(el,a,b):page==='entry'?entry(el,a,b,c):page==='tagebuch'?day(el,/^\d{4}-\d\d-\d\d$/.test(a)?a:today()):overview(el);
 run.catch(e=>el.innerHTML=`<p>Fehler: ${esc(e.message)}. Bitte die App neu öffnen.</p>`);
}
