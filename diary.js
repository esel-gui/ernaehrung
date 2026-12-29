import * as online from './online.js';
import {sheet} from './ui.js';
import {icon} from './icons.js';
import {greeting} from './prefs.js';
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
const SPORT_ICON={Gehen:'walk',Wandern:'hike',Joggen:'run',Radfahren:'bike',Schwimmen:'swim',Krafttraining:'gym',Yoga:'yoga'};
const GLASS='M5 3h30l-4 44q-.3 3-3.5 3h-15q-3.200 0-3.500-3z';
const glasses=ml=>{const full=Math.floor(ml/250);return Array.from({length:full+1},(_,i)=>`<button type="button" class="glass${i<full?' full':''}" data-g="${i}" aria-pressed="${i<full}" aria-label="${i<full?'Glas '+(i+1)+', 250 ml':'Nächstes Glas füllen'}"><svg viewBox="0 0 40 52" aria-hidden="true"><clipPath id="gl${i}"><path d="${GLASS}"/></clipPath><g clip-path="url(#gl${i})"><g class="water"><path class="back-wave" d="M-40 13q10 5 20 0t20 0t20 0t20 0V54H-40z"/><path class="wave" d="M-40 14q10-5 20 0t20 0t20 0t20 0V54H-40z"/></g></g><path class="rim" d="${GLASS}"/><path class="shine" d="M11 9l2.500 34"/>${i<full?'':'<path class="rim" d="M20 22v12M14 28h12"/>'}</svg></button>`).join('')};
const angle=v=>v?Math.round(Math.min(1,Math.max(0,(v-40)/110))*180-90):-90;
const dial=v=>`<svg class="dial" viewBox="0 0 48 34" aria-hidden="true"><path class="arc" d="M5 29a19 19 0 0138 0"/><path class="ticks" d="M8 19l3 2M15 12l2 3M24 10v3M33 12l-2 3M40 19l-3 2"/><path class="needle" style="transform:rotate(${angle(v)}deg)" d="M24 29V14"/><circle cx="24" cy="29" r="2.500"/></svg>`;
const notePic=has=>`<svg class="notepic${has?' has':''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11v18H5z"/><path class="line" d="M8 8h5"/><path class="line" d="M8 12h5"/><path class="line" d="M8 16h3"/><path class="pencil" d="M14 17l1-3 5-5 2 2-5 5z"/></svg>`;
const firstLine=t=>(t??'').trim().split('\n')[0]||'Wie war dein Tag?';
async function day(el,date){
 const list=await meals(date),entry=(await db.readAll()).dayNotes.find(n=>n.id===date)??{id:date};
 const items=list.flatMap(m=>m.items),goal=goalFrom(await db.readAll(),date);
 const cats=await names(list),acts=entry.activities??[],kg=v=>v?fmt(v)+' kg':'Noch nicht eingetragen';
 el.innerHTML=`<div class="title"><div>${greeting()?`<small class="hello">${greeting()}</small>`:''}<h1>Tagebuch</h1></div><a class="editbtn" href="${link('meals',date)}">${icon('pen')}<span>Mahlzeiten bearbeiten</span></a></div>
 ${undo?'<p role="status">Eintrag gelöscht. <button id="undo">Rückgängig</button></p>':''}
 ${summary(items,goal,date)}
 ${cats.map((c,n)=>{const m=list.find(m=>m.category===c);const[tile,sub]=mealHead(c,n,m,goal);return`<section class="card">${head(tile,esc(c),sub,`<a class="round" href="${link('add',date,c)}" aria-label="Zu ${esc(c)} hinzufügen">+</a>`)}${m?m.items.map(i=>itemRow(date,c,i)).join(''):''}</section>`}).join('')}
 <section class="card">${head('','Aktivitäten',acts.length?fmt(acts.reduce((s,a)=>s+a.kcal,0))+' kcal':'Noch keine',toggle('act','Aktivität eintragen','+'))}${acts.map(a=>`<div class="row"><span class="sport">${icon(SPORT_ICON[a.name]??'dots')}${esc(a.name)} <span class="muted">${a.minutes?a.minutes+' min':''}</span></span><span>${fmt(a.kcal)} kcal <button class="round" data-a="${esc(a.id)}" aria-label="${esc(a.name)} löschen">×</button></span></div>`).join('')}
 <form id="act" class="fold" hidden><select name="s" aria-label="Sportart">${Object.keys(SPORTS).map(n=>`<option>${n}</option>`).join('')}<option>Sonstiges</option></select><input name="min" inputmode="numeric" placeholder="Minuten" aria-label="Minuten"><input name="kcal" inputmode="numeric" placeholder="kcal (optional)" aria-label="Verbrannte Kalorien"><button>Eintragen</button></form></section>
 <section class="card">${head('','Wasser',`<span id="water">${fmt(entry.water??0)} ml</span>`,'<button class="round" data-w="-250" aria-label="250 ml Wasser abziehen">−</button><button class="round wide-btn" data-w="250">+250 ml</button>')}<div class="glasses" id="glasses">${glasses(entry.water??0)}</div></section>
 <section class="card">${head(`<span class="tile scale" id="dial">${dial(entry.weight)}</span>`,'Gewicht',`<span id="weightText">${kg(entry.weight)}</span>`,toggle('weightBox','Gewicht eintragen',entry.weight?'✎':'+'))}<form id="weightBox" class="fold" hidden novalidate><input id="weight" inputmode="decimal" enterkeyhint="done" aria-label="Gewicht in kg" placeholder="kg" value="${String(entry.weight??'').replace('.',',')}"><button type="button" class="round" data-step="-0.1" aria-label="0,1 kg weniger">−</button><button type="button" class="round" data-step="0.1" aria-label="0,1 kg mehr">+</button><button>Speichern</button></form></section>
 <section class="card">${head(`<span class="tile" id="pen">${notePic(entry.text?.trim())}</span>`,'Tagesnotiz',`<span id="noteText" class="clip">${esc(firstLine(entry.text))}</span>`,toggle('noteBox','Notiz schreiben','✎'))}<div id="noteBox" class="fold" hidden><textarea id="note" rows="2" enterkeyhint="done" aria-label="Tagesnotiz">${esc(entry.text??'')}</textarea><button type="button" id="noteDone">Fertig</button></div></section>
 <p id="status" class="toast" role="status"></p>`;
 const q=s=>el.querySelector(s);
 q('#date').onchange=e=>{if(e.target.value)location.hash=link('tagebuch',e.target.value)};
 if(q('#undo'))q('#undo').onclick=async()=>{const u=undo;undo=null;await change(u.date,u.cat,l=>[...l,u.item]);day(el,date)};
 const save=async patch=>{try{Object.assign(entry,patch);await db.put('dayNotes',{...entry});return true}catch(x){q('#status').textContent='Speichern fehlgeschlagen: '+x.message}};
 const water=async ml=>{const before=Math.floor((entry.water??0)/250);if(!await save({water:Math.max(0,ml)}))return;q('#water').textContent=fmt(entry.water)+' ml';q('#glasses').innerHTML=glasses(entry.water);q('#glasses').querySelectorAll('.full').forEach((g,i)=>{if(i>=before)g.classList.add('new')});wireGlasses()};
 const wireGlasses=()=>el.querySelectorAll('[data-g]').forEach(g=>g.onclick=()=>{const i=Number(g.dataset.g);water(g.classList.contains('full')&&i===Math.floor(entry.water/250)-1?i*250:(i+1)*250)});
 el.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>water((entry.water??0)+Number(b.dataset.w)));wireGlasses();
 const done=id=>{const box=q('#'+id),card=box.closest('.card');box.hidden=true;card.querySelector('[data-open]').setAttribute('aria-expanded',false)};
 el.querySelectorAll('[data-step]').forEach(b=>b.onclick=async()=>{
  const all=(await db.readAll()).dayNotes.filter(n=>n.weight&&n.id<=date).sort((a,c)=>a.id.localeCompare(c.id));
  const now=Number(q('#weight').value.trim().replace(',','.'))||all.at(-1)?.weight;
  if(!now){q('#status').textContent='Bitte zuerst ein Gewicht eintippen.';return}
  q('#weight').value=String(Math.round((now+Number(b.dataset.step))*10)/10).replace('.',',');
 });
 q('#weightBox').onsubmit=async e=>{e.preventDefault();const t=q('#weight').value.trim(),v=Number(t.replace(',','.'));if(t&&!(v>=20&&v<=400)){q('#status').textContent='Bitte ein Gewicht zwischen 20 und 400 kg eingeben.';return}if(await save({weight:t?v:undefined})){q('#weightText').textContent=kg(entry.weight);done('weightBox');q('.needle').style.transform=`rotate(${angle(entry.weight)}deg)`;q('#status').textContent='Gewicht gespeichert.';setTimeout(()=>{if(q('#status'))q('#status').textContent=''},2500)}};
 el.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{if(await save({activities:entry.activities.filter(a=>a.id!==b.dataset.a)}))day(el,date)});
 q('#act').onsubmit=async e=>{
  e.preventDefault();const x=e.target.elements,min=Number(x.min.value)||0,data=await db.readAll();
  const kg=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1)?.weight??data.settings.find(s=>s.id==='profile')?.weight;
  const kcal=Number(x.kcal.value.replace(',','.'))||(SPORTS[x.s.value]&&kg&&min>0?burn(SPORTS[x.s.value],kg,min):0);
  if(!(kcal>0&&kcal<=10000&&min>=0&&min<=1440)){q('#status').textContent='Bitte Minuten (mit hinterlegtem Gewicht) oder kcal angeben.';return}
  if(await save({activities:[...(entry.activities??[]),{id:crypto.randomUUID(),name:x.s.value,minutes:min,kcal:Math.round(kcal)}]}))day(el,date);
 };
 const note=q('#note'),grow=()=>{note.style.height='auto';note.style.height=note.scrollHeight+2+'px'};
 note.oninput=()=>{grow();q('#noteText').textContent=firstLine(note.value);const p=q('.notepic');p.classList.toggle('has',!!note.value.trim());p.classList.add('writing');clearTimeout(note.idle);note.idle=setTimeout(()=>p.classList.remove('writing'),900);save({text:note.value})};
 q('#noteDone').onclick=()=>done('noteBox');
 note.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();note.blur();done('noteBox')}};
 el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
  const box=q('#'+b.dataset.open);box.hidden=!box.hidden;b.setAttribute('aria-expanded',!box.hidden);
  if(!box.hidden){if(box.contains(note))grow();box.querySelector('input:not([type=hidden]),textarea,.dd-btn')?.focus()}
 });
}
async function manage(el,date){
 const list=await config(),today_=await meals(date);
 el.innerHTML=`<div class="topbar"><a class="back" href="${link('tagebuch',date)}">‹ Fertig</a></div>
 <div class="hero-meal"><span class="tile">${icon('pen')}</span><div><h1>Mahlzeiten bearbeiten</h1><small>Umbenennen, hinzufügen oder entfernen</small></div></div>
 <p class="muted">Änderungen gelten für alle Tage. Beim Entfernen bleiben vorhandene Einträge erhalten.</p>
 ${list.map((c,i)=>`<section class="card mealedit"><span class="tile t${i%4}">${icon(mealIcon(c))}</span><label class="grow"><small>Name antippen zum Ändern</small><input data-i="${i}" value="${esc(c)}" maxlength="40"></label><button type="button" class="round" data-x="${i}" aria-label="${esc(c)} entfernen">${icon('trash')}</button></section>`).join('')}
 <form id="new" class="card"><h2>Neue Mahlzeit</h2><div class="searchrow"><input name="n" maxlength="40" placeholder="z. B. Spätsnack" aria-label="Name der neuen Mahlzeit" required><button>${icon('plus')}Hinzufügen</button></div></form><p id="err" role="alert"></p>
 ${today_.length?`<section class="card"><h2>Einträge kopieren</h2><p class="muted">Vom ${nice(date)} auf diesen Tag:</p><input type="date" id="to" value="${today()}">${today_.map(m=>`<div class="row"><span>${esc(m.category)}</span><button type="button" data-copy="${esc(m.category)}">${icon('copy')}Kopieren</button></div>`).join('')}</section>`:''}`;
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
const mealIcon=c=>/früh/i.test(c)?'sunrise':/mittag/i.test(c)?'sun':/abend/i.test(c)?'moon':'apple';
// Richtwerte je Mahlzeit, Anteil am Tagesziel ohne Aktivität
const SHARE=[[/früh/i,.3],[/mittag/i,.4],[/abend/i,.25],[/snack/i,.05]];
function mealHead(c,n,m,goal){
 const share=goal?.show&&SHARE.find(([r])=>r.test(c))?.[1],eat=m?sum(m.items.map(calc)).kcal?.value??0:0;
 const target=share?Math.round((goal.kcal-(goal.extra??0))*share/10)*10:0,pic=icon(mealIcon(c));
 const tile=target?`<span class="mring t${n%4}" style="--p:${Math.min(100,eat/target*100)}" aria-hidden="true"><span>${pic}</span></span>`:`<span class="tile t${n%4}">${pic}</span>`;
 return[tile,target?`${fmt(Math.round(eat))} / ${fmt(target)} kcal`:m?kcal(sum(m.items.map(calc))):'Noch leer'];
}
function quickAdd(date,cat){
 const field=(n,t,req)=>`<label class="field"><span>${t}</span><input name="${n}" ${n==='name'?'':'inputmode="decimal"'} ${req?'placeholder="Pflichtfeld"':'placeholder="optional"'}></label>`;
 sheet('Schnell hinzufügen',`<form novalidate>${field('name','Beschreibung',true)}${field('kcal','Kalorien (kcal)',true)}${field('carbs','Kohlenhydrate (g)')}${field('protein','Eiweiß (g)')}${field('fat','Fett (g)')}<p role="alert"></p><button class="primary">Eintragen</button></form>`,d=>{
  let busy=false;
  d.querySelector('form').onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   const x=e.target.elements,say=t=>d.querySelector('[role=alert]').textContent=t,name=x.name.value.trim(),nutrients={};
   for(const k of['kcal','carbs','protein','fat']){const t=x[k].value.trim();if(!t)continue;const v=Number(t.replace(',','.'));if(!(v>=0&&v<1e5))return say('Bitte nur Zahlen ab 0 eingeben.');nutrients[k]={value:v}}
   if(!name||!nutrients.kcal)return say('Beschreibung und Kalorien werden gebraucht.');
   busy=true;
   const item={id:crypto.randomUUID(),foodId:'quick-'+crypto.randomUUID(),nameSnapshot:name,snap:{referenceAmount:1,referenceUnit:'portion',units:{portion:{amount:1,base:'portion'}},nutrients},amount:1,unit:'portion',createdAt:new Date().toISOString()};
   try{await change(date,cat,l=>[...l,item]);d.close();target=null;location.hash=link('tagebuch',date)}catch(x){busy=false;say('Speichern fehlgeschlagen: '+x.message)}
  };
 });
}
let tab='last';
async function pick(el,date,cat){
 target={date,cat};
 const {fav}=await load(),list=await all(),used=await recent();
 el.innerHTML=`<div class="topbar"><a class="back" href="${link('tagebuch',date)}">‹ Zurück</a><button type="button" id="moreAdd">${icon('plus')}Mehr</button></div>
 <div class="hero-meal"><span class="tile">${icon(mealIcon(cat))}</span><div><h1>${esc(cat)}</h1><small>${nice(date)}</small></div></div>
 <div class="searchrow"><input type="search" id="q" placeholder="Lebensmittel suchen" aria-label="Lebensmittel suchen"><a class="round" href="#scan" aria-label="Barcode scannen">${icon('scan')}</a></div>
 <p class="chips tabs">${[['last','clock','Zuletzt'],['fav','star','Favoriten'],['own','user','Eigene']].map(([k,i,t])=>`<button type="button" class="chip" data-t="${k}" aria-pressed="${tab===k}">${icon(i)}${t}</button>`).join('')}</p><div id="hits"></div>
 <div class="card online"><button type="button" id="online">${icon('globe')}Online suchen</button><small>Sendet den Suchbegriff an Open Food Facts.</small></div><div id="off" aria-live="polite"></div>`;
 const q=el.querySelector('#q'),hits=el.querySelector('#hits'),box=el.querySelector('#off'),by=new Map(list.map(f=>[f.id,f]));
 const row=f=>{const k=f.source!=='recipe'&&f.nutrients?.kcal;return`<a class="card food" href="${link('entry',date,cat,'new:'+f.id)}"><span class="grow"><b>${esc(f.name)}</b><small>${esc(f.brand||(f.source==='bls'?'BLS':'Eigenes'))}${k?', '+fmt(Math.round(k.value))+' kcal je 100 '+f.referenceUnit:''}</small></span><span class="round" aria-hidden="true">+</span></a>`};
 const show=()=>{
  if(q.value.trim()){hits.innerHTML=search(list,q.value).slice(0,40).map(row).join('')||'<p class="muted">Nichts gefunden.</p>';return}
  const l=tab==='fav'?list.filter(f=>fav.has(f.id)):tab==='own'?list.filter(f=>f.source!=='bls'):used.map(i=>by.get(i.foodId)).filter(Boolean).slice(0,15);
  hits.innerHTML=l.map(row).join('')||`<div class="empty">${icon(tab==='fav'?'star':tab==='own'?'user':'clock')}<p>${tab==='fav'?'Noch keine Favoriten.':tab==='own'?'Noch nichts Eigenes angelegt.':'Noch nichts eingetragen.'}</p></div>`;
 };
 q.oninput=()=>{box.textContent='';show()};show();
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;q.value='';el.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x===b));show()});
 el.querySelector('#online').onclick=()=>{const t=q.value.trim();t?online.results(box,t):(box.textContent='Bitte zuerst oben einen Suchbegriff eingeben.')};
 el.querySelector('#moreAdd').onclick=()=>sheet('Hinzufügen',[['quick','bolt','Schnell hinzufügen'],['new','pen','Lebensmittel ohne Barcode'],['scan','scan','Lebensmittel mit Barcode'],['redit/new/mahlzeit','bowl','Neue Mahlzeit erstellen'],['redit/new','cake','Neues Rezept erstellen']].map(([k,i,t])=>`<button type="button" class="opt" data-go="${k}">${icon(i)}${t}</button>`).join(''),d=>d.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{d.close();b.dataset.go==='quick'?quickAdd(date,cat):location.hash=b.dataset.go}));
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
 el.innerHTML=`<p><a class="back" href="${link('tagebuch',date)}">‹ Tagebuch</a></p><h1>${esc(item.nameSnapshot)}</h1><form>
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
