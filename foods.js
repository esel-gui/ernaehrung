import * as db from './db.js';
import {asFood} from './recipes.js';
import {scale,withEnergy} from './nutrition.js';
import * as online from './online.js';
import * as diary from './diary.js';
import {sheet} from './ui.js';
import {icon} from './icons.js';
const G=1,MG=1e-3,UG=1e-6;
const MAIN=[['kcal','Energie','kcal'],['kj','Energie','kJ'],['protein','Protein'],['carbs','Kohlenhydrate'],['sugar','davon Zucker'],['fat','Fett'],['satFat','davon gesättigt'],['fiber','Ballaststoffe'],['salt','Salz']];
const MORE=[['monoFat','Einfach ungesättigt'],['polyFat','Mehrfach ungesättigt'],['sodium','Natrium','mg'],
...[['vitA','A','µg'],['vitB1','B1','mg'],['vitB2','B2','mg'],['vitB3','B3','mg'],['vitB5','B5','mg'],['vitB6','B6','µg'],['vitB7','B7','µg'],['vitB9','B9','µg'],['vitB12','B12','µg'],['vitC','C','mg'],['vitD','D','µg'],['vitE','E','mg'],['vitK','K','µg']].map(([k,n,u])=>[k,'Vitamin '+n,u]),
['calcium','Calcium','mg'],['magnesium','Magnesium','mg'],['potassium','Kalium','mg'],['iron','Eisen','mg'],['zinc','Zink','mg'],['phosphorus','Phosphor','mg'],['selenium','Selen','µg'],['iodine','Jod','µg']];
const factor=u=>({mg:MG,'µg':UG}[u]??G);
const SIZES=[['piece','Stück'],['portion','Portion'],['tbsp','Esslöffel'],['tsp','Teelöffel']];
const line=s=>([k,n,u='g'])=>`<div class="row"><span>${n}</span><span>${!s[k]?'–':s[k].trace?'Spuren':(s[k].partial?'≥ ':'')+(s[k].estimated?'≈ ':'')+fmt(s[k].value/factor(u))+' '+u}</span></div>`;
export const nutrientRows=(n,open)=>{const l=line(withEnergy(n));return MAIN.map(l).join('')+`<details${open?' open':''}><summary>Weitere Nährstoffe, Vitamine, Mineralstoffe</summary>${MORE.map(l).join('')}</details>`};
const SOURCE='Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, CC BY 4.0, DOI 10.25826/Data20251217-134202-0. Umgerechnet und auf ausgewählte Nährstoffe gekürzt.';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const norm=s=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/\p{M}/gu,'');
export const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:n<10?2:n<100?1:0});

let blsp;
function bls(){
 return blsp??=fetch('bls.json').then(r=>{if(!r.ok)throw new Error('BLS-Daten nicht geladen');return r.json()}).then(d=>d.foods.map(([code,name,...v])=>({
  id:'bls-'+code,name,source:'bls',referenceAmount:100,referenceUnit:'g',
  nutrients:Object.fromEntries(d.keys.flatMap((k,i)=>v[i]===null?[]:[[k,v[i]==='t'?{value:0,trace:true}:{value:v[i]}]]))
 }))).catch(e=>{blsp=null;throw e});
}
export async function load(){
 const d=await db.readAll();
 return{own:d.foods,fav:new Set(d.settings.find(s=>s.id==='favorites')?.ids??[])};
}
export const row=f=>{const k=f.source!=='recipe'&&f.nutrients?.kcal;return`<a class="card food" href="#food/${encodeURIComponent(f.id)}"><span class="grow"><b>${esc(f.name)}</b><small>${f.brand?esc(f.brand)+', ':''}${f.source==='bls'?'BLS':'Eigenes'}${k?', je 100 '+f.referenceUnit:''}</small></span>${k?`<span>${fmt(Math.round(k.value))} kcal</span>`:''}<span aria-hidden="true">›</span></a>`};
export const all=async()=>{const {own}=await load();return[...(await db.readAll()).recipes.map(asFood),...own.filter(f=>!f.archived),...await bls().catch(()=>[])]};
export function search(list,q){
 const words=norm(q).split(/\s+/).filter(Boolean);
 return list.map(f=>{const n=norm(f.name+' '+(f.brand??''));
  return words.every(w=>n.includes(w))?[f,(n.startsWith(words[0]??'')?0:1000)+n.length+(f.source==='bls'?100:0)]:null;
 }).filter(Boolean).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
}
let query='',filter='all',group='';
// Hauptgruppen nach dem ersten Buchstaben des BLS-Schlüssels
const GROUPS={B:'Brot und Brötchen',C:'Getreide',D:'Backwaren und Kuchen',E:'Teigwaren',F:'Obst',G:'Gemüse',H:'Hülsenfrüchte, Nüsse, Soja',K:'Kartoffeln und Pilze',M:'Milch und Käse',N:'Alkoholfreie Getränke',P:'Alkoholische Getränke',Q:'Fette und Öle',R:'Würzmittel und Zutaten',S:'Süßwaren',T:'Fisch und Meerestiere',U:'Fleisch',V:'Geflügel, Wild, Kaninchen',W:'Wurstwaren',X:'Gerichte 1',Y:'Gerichte 2'};
const PICS={B:'bread',C:'wheat',D:'cake',E:'pasta',F:'apple',G:'leaf',H:'beans',K:'potato',M:'milk',N:'cup',P:'wine',Q:'oil',R:'spice',S:'candy',T:'fish',U:'meat',V:'poultry',W:'sausage',X:'plate',Y:'bowl'};
const SHORT={B:'Brot',D:'Backwaren',H:'Hülsenfrüchte',K:'Kartoffeln',M:'Milch',N:'Getränke',P:'Alkohol',Q:'Fette',R:'Würzen',S:'Süßes',T:'Fisch',V:'Geflügel',W:'Wurst'};
// Die fünf im Tagebuch am häufigsten genutzten Kategorien, aufgefüllt mit Standardwerten
async function topGroups(){
 const n={};for(const i of (await db.readAll()).meals.flatMap(m=>m.items)){const g=String(i.foodId).startsWith('bls-')&&i.foodId[4];if(GROUPS[g])n[g]=(n[g]??0)+1}
 return[...new Set([...Object.keys(n).sort((a,b)=>n[b]-n[a]),'F','G','C','M','U'])].slice(0,5);
}
async function list(el){
 const top=await topGroups();
 el.innerHTML=`<div class="title"><h1>Lebensmittel</h1><a class="btn" href="#new">+ Eigenes</a></div><div class="searchrow"><input type="search" id="q" placeholder="Suchen, z. B. Apfel roh" aria-label="Lebensmittel suchen"><a class="round" href="#scan" aria-label="Barcode scannen">${icon('scan')}</a></div>
 <p class="chips">${[['all','Alle'],['own','Eigene'],['fav','Favoriten'],['arch','Archiv']].map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${filter===k}">${t}</button>`).join('')}</p><div id="cats" class="cats"></div><div id="hits" aria-live="polite">lädt …</div><div class="card"><button id="online">Bei Open Food Facts suchen</button><p class="muted">Dabei wird der Suchbegriff an Open Food Facts gesendet.</p></div><div id="off" aria-live="polite"></div>`;
 const box=el.querySelector('#off');
 el.querySelector('#online').onclick=()=>{const t=el.querySelector('#q').value.trim();t?online.results(box,t):box.textContent='Bitte zuerst einen Suchbegriff eingeben.'};
 const q=el.querySelector('#q'),hits=el.querySelector('#hits');q.value=query;
 const {own,fav}=await load();
 let base=[],warn='';
 try{base=await bls()}catch(e){warn=`<p>${esc(e.message)}. Bitte einmal mit Internetverbindung öffnen.</p>`}
 const show=()=>{
  query=q.value;
  const all=[...own.filter(f=>!f.archived),...base];
  const pool=filter==='own'?all.filter(f=>f.source!=='bls'):filter==='fav'?all.filter(f=>fav.has(f.id)):all;
  const cat=group;cats();
  let found=filter==='arch'?search(own.filter(f=>f.archived),query):filter==='all'&&!query.trim()?pool.filter(f=>f.source!=='bls'||fav.has(f.id)):search(pool,query);
  if(cat){const inCat=base.filter(f=>f.id[4]===cat&&(filter!=='fav'||fav.has(f.id)));found=filter==='own'||filter==='arch'?[]:query.trim()?search(inCat,query):inCat}
  hits.innerHTML=warn+(found.slice(0,50).map(row).join('')||'<p class="muted">Nichts gefunden. Tippe zum Suchen oder lege ein eigenes Lebensmittel an.</p>')+(found.length>50?`<p class="muted">50 von ${found.length} Treffern. Suche genauer.</p>`:'');
 };
 function cats(){
  const c=el.querySelector('#cats'),keys=group&&!top.includes(group)?[group,...top.slice(0,4)]:top;
  c.innerHTML=keys.map(k=>`<button type="button" data-c="${k}" aria-pressed="${k===group}">${icon(PICS[k])}<span>${SHORT[k]??GROUPS[k]}</span></button>`).join('')+`<button type="button" id="more">${icon('more')}<span>Mehr</span></button>`;
  c.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{group=group===b.dataset.c?'':b.dataset.c;show()});
  c.querySelector('#more').onclick=()=>sheet('Kategorien',[['','Alle Kategorien'],...Object.entries(GROUPS)].map(([k,t])=>`<button type="button" class="opt" data-k="${k}" aria-pressed="${k===group}">${icon(PICS[k]??'more')}<span>${t}</span></button>`).join(''),d=>d.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{group=b.dataset.k;d.close();show()}));
 }
 q.oninput=()=>{box.textContent='';show()};
 el.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;el.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));show()});
 show();
}
export const find=async(id,own)=>id.startsWith('recipe-')?(await db.readAll()).recipes.filter(r=>r.id===id).map(asFood)[0]:own.find(f=>f.id===id)??(id.startsWith('bls-')?(await bls()).find(f=>f.id===id):undefined);

async function detail(el,id){
 const {own,fav}=await load(),f=await find(id,own);
 if(!f){el.innerHTML='<p>Lebensmittel nicht gefunden.</p>';return}
 el.innerHTML=`<p><a class="back" href="#lebensmittel">‹ Lebensmittel</a></p><h1>${esc(f.name)}</h1><p class="muted">${esc([f.brand,f.category].filter(Boolean).join(', '))}</p>
 <p><a class="btn" id="eat">Ins Tagebuch</a></p>
 <p><button id="fav" aria-pressed="${fav.has(id)}"></button> <a class="btn" href="#edit/${encodeURIComponent(id)}">${f.source==='bls'?'Als eigenes kopieren':'Bearbeiten'}</a>${f.source==='bls'?'':` <button id="arch">${f.archived?'Wiederherstellen':'Archivieren'}</button>`}</p>
 <label>Menge in ${f.referenceUnit} <input id="amount" inputmode="decimal" value="100"></label><div id="values"></div>
 ${f.ingredients?`<h2>Zutaten</h2><p>${esc(f.ingredients)}</p>`:''}${f.allergens?.length?`<p>Allergene laut Quelle: ${esc(f.allergens.join(', '))}</p>`:''}
 ${f.source==='bls'?`<p class="muted">${SOURCE}</p>`:f.source==='off'?`<p class="muted">Quelle: Open Food Facts (ODbL), Stand ${new Date(f.lastUpdated).toLocaleDateString('de-DE')}</p>`:''}`;
 const h=new Date().getHours(),t=diary.target??{date:diary.today(),cat:h<11?'Frühstück':h<15?'Mittagessen':h<21?'Abendessen':'Snacks'};
 el.querySelector('#eat').href='#'+['entry',t.date,t.cat,'new:'+id].map(encodeURIComponent).join('/');
 const star=el.querySelector('#fav'),label=()=>star.textContent=fav.has(id)?'★ Favorit':'☆ Als Favorit';label();
 star.onclick=async()=>{fav.has(id)?fav.delete(id):fav.add(id);await db.put('settings',{id:'favorites',ids:[...fav]});star.setAttribute('aria-pressed',fav.has(id));label()};
 const arch=el.querySelector('#arch');
 if(arch)arch.onclick=async()=>{await db.put('foods',{...f,archived:!f.archived});detail(el,id)};
 const amount=el.querySelector('#amount'),values=el.querySelector('#values');
 const show=()=>{
  const open=values.querySelector('details')?.open;
  const s=scale(f,Number(amount.value.replace(',','.')||NaN),f.referenceUnit);
  if(!s){values.innerHTML='<p>Bitte eine Menge ab 0 eingeben.</p>';return}
  values.innerHTML=nutrientRows(s,open)+'<p class="muted">– bedeutet: keine Angabe, ≈ geschätzt</p>';
 };
 amount.oninput=show;show();
}

async function form(el,id,barcode){
 const {own}=await load(),src=id?await find(id,own):null,isOwn=src&&src.source!=='bls';
 const f=src??{name:'',barcode,referenceUnit:'g',nutrients:{}};
 const val=(k,u)=>f.nutrients[k]?String(Number((f.nutrients[k].value/factor(u)).toPrecision(6))).replace('.',','):'';
 const input=(name,label,value,mode='text')=>`<label class="row"><span>${label}</span><input name="${name}" value="${esc(value)}" inputmode="${mode}"></label>`;
 const nut=([k,n,u='g'])=>input('n_'+k,`${n} (${u})`,val(k,u),'decimal');
 el.innerHTML=`<h1>${isOwn?'Bearbeiten':'Neues Lebensmittel'}</h1><form novalidate>
 ${input('name','Name',f.name)}${input('brand','Marke',f.brand??'')}${input('category','Kategorie',f.category??'')}${input('barcode','Barcode',f.barcode??'','numeric')}
 <label class="row"><span>Werte je</span><select name="unit"><option value="g">100 g</option><option value="ml">100 ml</option></select></label>
 ${MAIN.map(nut).join('')}<details><summary>Weitere Nährstoffe</summary>${MORE.map(nut).join('')}</details>
 <details><summary>Stück-, Portions- und Löffelgrößen</summary>${SIZES.map(([k,n])=>input('u_'+k,`1 ${n} in g bzw. ml`,f.units?.[k]?.amount??'','decimal')).join('')}</details>
 <p class="muted">Leere Felder bleiben unbekannt.</p><p id="err" role="alert"></p><p><button>Speichern</button> <a href="#lebensmittel">Abbrechen</a></p></form>`;
 const fm=el.querySelector('form');fm.elements.unit.value=f.referenceUnit;
 let confirmed=false;
 fm.onsubmit=async e=>{
  e.preventDefault();
  const x=n=>fm.elements[n].value.trim(),err=t=>el.querySelector('#err').textContent=t;
  const num=n=>{const t=x(n);if(!t)return null;const v=Number(t.replace(',','.'));if(!(v>=0&&v<Infinity))throw new Error(`Ungültige Zahl: ${t}`);return v};
  try{
   const unit=x('unit'),nutrients={},units={};
   for(const [k,,u='g'] of [...MAIN,...MORE]){
    if(x('n_'+k)===val(k,u)){if(f.nutrients[k])nutrients[k]=f.nutrients[k];continue}
    const v=num('n_'+k);if(v!==null)nutrients[k]={value:v*factor(u)};
   }
   for(const [k] of SIZES){const v=num('u_'+k);if(v>0)units[k]={amount:v,base:unit}}
   if(!x('name'))return err('Bitte einen Namen eingeben.');
   const rec={...(isOwn?f:{}),id:isOwn?f.id:'food-'+crypto.randomUUID(),name:x('name'),brand:x('brand'),category:x('category'),barcode:x('barcode'),referenceAmount:100,referenceUnit:unit,nutrients,units,source:isOwn?f.source:'manual',lastUpdated:new Date().toISOString()};
   const dup=own.find(o=>o.id!==rec.id&&!o.archived&&((rec.barcode&&o.barcode===rec.barcode)||(norm(o.name)===norm(rec.name)&&norm(o.brand??'')===norm(rec.brand))));
   if(dup&&!confirmed){confirmed=true;return err(`Ähnliches Lebensmittel vorhanden: ${dup.name}. Nochmals „Speichern“ legt es trotzdem an.`)}
   await db.put('foods',rec);location.hash='food/'+rec.id;
  }catch(x){err(x.message)}
 };
}
export function show(el,page,id){
 const run=page==='food'?detail(el,id):page==='new'?form(el,null,id):page==='edit'?form(el,id):page==='scan'?Promise.resolve(online.scan(el)):page==='off'?online.preview(el,id):list(el);
 run.catch(e=>el.innerHTML=`<p>Fehler: ${esc(e.message)}. Bitte die App neu öffnen.</p>`);
}
