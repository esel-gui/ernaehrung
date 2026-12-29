import * as db from './db.js';
import {all,search,esc,fmt,nutrientRows} from './foods.js';
import {scale} from './nutrition.js';
import {UNITS,toBase} from './units.js';
import {icon} from './icons.js';
import * as diary from './diary.js';
import {SUGGESTIONS} from './suggestions.js';
const link=(...p)=>'#'+p.map(encodeURIComponent).join('/');
// Rezept als "Lebensmittel": So funktionieren Tagebuch und Summen unverändert.
export function asFood(r){
 const parts=r.ingredients.map(i=>scale(i.snap,i.amount,i.unit)),nutrients={};
 for(const k of new Set(parts.flatMap(p=>Object.keys(p??{})))){
  const known=parts.map(p=>p?.[k]).filter(Boolean),partial=known.length<parts.length||known.some(v=>v.partial);
  nutrients[k]={value:known.reduce((a,v)=>a+v.value,0),...(known.some(v=>v.estimated)?{estimated:true}:{}),...(partial?{partial:true}:{})};
 }
 const w=r.weight>0?r.weight:0,unit=w?'g':'portion';
 return{id:r.id,name:r.name,brand:'Rezept',source:'recipe',referenceUnit:unit,referenceAmount:w||r.portions,units:{portion:{amount:w?w/r.portions:1,base:unit}},nutrients};
}
const perPortion=r=>scale(asFood(r),1,'portion')??{};
let custom={}; // eigene Bilder für Vorschläge
const picture=r=>r.image||custom[r.suggestionId]||(r.suggestionId?r.suggestionId+'.jpg':'');
function preview([sid,type,name,portions,items,steps],byId){
 const ingredients=items.flatMap(([c,amount])=>{const f=byId.get('bls-'+c);return f?[{foodId:f.id,name:f.name,amount,unit:'g',snap:{referenceAmount:f.referenceAmount,referenceUnit:f.referenceUnit,nutrients:f.nutrients}}]:[]});
 if(ingredients.length<items.length)throw new Error('BLS-Daten nicht geladen. Bitte mit Internetverbindung erneut versuchen.');
 return{id:sid,suggestionId:sid,preview:true,name,category:type,description:'',portions,ingredients,steps};
}
const macros=n=>n.kcal?`<b class="kcal">${fmt(Math.round(n.kcal.value))} kcal pro Portion</b><span class="macroline">${[['carbs','Kohlenhydrate'],['protein','Protein'],['fat','Fett']].map(([k,t])=>`<span><small>${t}</small>${n[k]?(n[k].partial?'≥ ':'')+fmt(n[k].value)+' g':'–'}</span>`).join('')}</span>`:'';
const SYMBOL={s1:['bowl',0],s2:['pasta',1],s3:['fish',2],s4:['apple',3],s5:['plate',1],s6:['leaf',2],s7:['bowl',1],s8:['leaf',0],s9:['beans',3]};
const frame=(src,title,sid)=>{const [i,c]=SYMBOL[sid]??['bowl',0];return`<span class="ph t${c}">${icon(i)}${src?`<img src="${esc(src)}" alt="${esc(title)}" loading="lazy">`:''}</span>`};
const clean=el=>el.querySelectorAll('.ph img').forEach(i=>i.onerror=()=>i.remove());
const get=async id=>(await db.readAll()).recipes.find(r=>r.id===id);
let query='',onlyFav=false,diet='Alles';
async function adopt([sid,type,name,portions,items,steps]){
 const have=(await db.readAll()).recipes.find(r=>r.suggestionId===sid);
 if(have)return have.id;
 const {ingredients}=preview([sid,type,name,portions,items,steps],new Map((await all()).map(f=>[f.id,f]))),now=new Date().toISOString();
 const id='recipe-'+crypto.randomUUID();
 await db.put('recipes',{id,suggestionId:sid,name,category:type,description:'',portions,weight:null,ingredients,steps,createdAt:now,updatedAt:now});
 return id;
}
async function list(el){
 const {recipes}=await db.readAll();
 el.innerHTML=`<div class="title"><h1>Rezepte</h1><a class="btn" href="${link('redit','new')}">+ Erstellen</a></div><div class="searchrow"><input type="search" id="q" placeholder="Rezept oder Kategorie" aria-label="Rezepte suchen"><button class="round" id="fav" aria-pressed="${onlyFav}" aria-label="Nur Favoriten">★</button></div><div id="hits"></div><h2>Vorschläge</h2><p>${['Alles','Vegetarisch','Vegan'].map(d=>`<button class="chip" data-d="${d}" aria-pressed="${d===diet}">${d==='Alles'?'Alle':d}</button>`).join(' ')}</p><div id="sugg"></div><p id="err" role="alert"></p>`;
 const byId=new Map((await all()).map(f=>[f.id,f]));
 const sugg=()=>{
  // "Alle" zeigt alles; Vegetarisch schließt vegane Rezepte ein.
  const l=SUGGESTIONS.filter(s=>diet==='Alles'||s[1]==='Vegan'||s[1]===diet);
  el.querySelector('#sugg').innerHTML=l.map(s=>{const p=byId.size?perPortion({id:s[0],name:s[2],portions:s[3],ingredients:s[4].flatMap(([c,a])=>{const f=byId.get('bls-'+c);return f?[{amount:a,unit:'g',snap:f}]:[]})}):{};
   return`<div class="card recipe"><a href="${link('recipe',s[0])}">${frame(picture({suggestionId:s[0]}),s[2],s[0])}<span><b>${esc(s[2])}</b><span class="muted">${s[1]==='Alles'?'mit Fleisch oder Fisch':s[1]}</span>${macros(p)}</span></a><button data-s="${s[0]}">Übernehmen</button></div>`}).join('');
  clean(el.querySelector('#sugg'));
  el.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{location.hash=link('recipe',await adopt(SUGGESTIONS.find(s=>s[0]===b.dataset.s)))}catch(x){b.disabled=false;el.querySelector('#err').textContent=x.message}});
 };
 el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{diet=b.dataset.d;el.querySelectorAll('[data-d]').forEach(x=>x.setAttribute('aria-pressed',x===b));sugg()});sugg();
 const q=el.querySelector('#q'),hits=el.querySelector('#hits');q.value=query;
 const show=()=>{
  query=q.value;
  const t=query.trim().toLowerCase(),l=recipes.filter(r=>(!onlyFav||r.favorite)&&(r.name+' '+r.category).toLowerCase().includes(t));
  hits.innerHTML=l.map(r=>`<div class="card recipe"><a href="${link('recipe',r.id)}">${frame(picture(r),r.name,r.suggestionId)}<span><b>${r.favorite?'★ ':''}${esc(r.name)}</b><span class="muted">${esc(r.category)}</span>${macros(perPortion(r))}</span></a></div>`).join('')||'<p class="muted">Keine Rezepte.</p>';
  clean(hits);
 };
 q.oninput=show;el.querySelector('#fav').onclick=e=>{onlyFav=!onlyFav;e.currentTarget.setAttribute('aria-pressed',onlyFav);show()};show();
}
async function detail(el,id){
 const s=SUGGESTIONS.find(s=>s[0]===id);
 const r=s?preview(s,new Map((await all()).map(f=>[f.id,f]))):await get(id);if(!r){el.innerHTML='<p>Rezept nicht gefunden.</p>';return}
 const h=new Date().getHours(),cat=diary.target?.cat??(h<11?'Frühstück':h<15?'Mittagessen':h<21?'Abendessen':'Snacks');
 el.innerHTML=`<p><a class="back" href="#rezepte">‹ Rezepte</a></p><button type="button" class="photo" id="photo" aria-label="Bild ändern" aria-expanded="false">${frame(picture(r),r.name,r.suggestionId)}<span class="badge">📷 Bild</span></button>
 <div id="sheet" class="sheet" hidden><button id="choose">${picture(r)?'Bild ändern':'Bild hinzufügen'}</button>${r.image||(r.preview&&custom[id])?'<button id="nopic">Eigenes Bild entfernen</button>':''}<button id="cancel" class="chip">Abbrechen</button></div>
 <input type="file" accept="image/*" id="pic" hidden><h1>${esc(r.name)}</h1><p class="muted">${esc(r.category)}</p><p>${esc(r.description)}</p>
 <p>${r.preview?'<button id="take">In meine Rezepte übernehmen</button>':`<a class="btn" href="${link('entry',diary.target?.date??new Date().toLocaleDateString('sv'),cat,'new:'+r.id)}">Ins Tagebuch</a> <button id="fav">${r.favorite?'★ Favorit':'☆ Als Favorit'}</button> <a class="btn" href="${link('redit',r.id)}">Bearbeiten</a>`}</p>
 <p id="err" role="alert"></p>
 <h2>Zutaten</h2><label class="row"><span>Für Portionen</span><input id="n" inputmode="decimal" value="${r.portions}"></label><div id="ing"></div>
 ${r.steps?`<h2>Zubereitung</h2><ol>${r.steps.split('\n').filter(s=>s.trim()).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:''}
 <h2>Nährwerte pro Portion</h2>${nutrientRows(perPortion(r))}<p class="muted">≥ bedeutet: Bei mindestens einer Zutat fehlt die Angabe.</p>${r.preview?'':'<p><button id="del">Rezept löschen</button></p>'}`;
 const setImage=async image=>{
  try{
   if(r.preview){const next={...custom};if(image)next[id]=image;else delete next[id];await db.put('settings',{id:'suggestionImages',images:next});custom=next}
   else await db.put('recipes',{...r,image,updatedAt:new Date().toISOString()});
   detail(el,id);
  }catch(x){el.querySelector('#err').textContent=x.name==='QuotaExceededError'?'Nicht genug Speicherplatz.':'Speichern fehlgeschlagen: '+x.message}
 };
 const photo=el.querySelector('#photo'),sheet=el.querySelector('#sheet'),toggle=open=>{sheet.hidden=!open;photo.setAttribute('aria-expanded',open)};
 photo.onclick=()=>toggle(sheet.hidden);el.querySelector('#cancel').onclick=()=>toggle(false);
 el.querySelector('#choose').onclick=()=>{toggle(false);el.querySelector('#pic').click()};
 el.querySelector('#pic').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{await setImage(await shrink(file))}catch(x){el.querySelector('#err').textContent=x.message}};
 if(el.querySelector('#nopic'))el.querySelector('#nopic').onclick=()=>setImage(undefined);
 clean(el);
 const n=el.querySelector('#n'),ing=()=>{const f=Number(n.value.replace(',','.'))/r.portions;el.querySelector('#ing').innerHTML=r.ingredients.map(i=>`<div class="row"><span>${esc(i.name)}</span><span>${f>0?fmt(i.amount*f):'–'} ${UNITS[i.unit]}</span></div>`).join('')};
 n.oninput=ing;ing();
 if(r.preview){el.querySelector('#take').onclick=async e=>{e.target.disabled=true;try{location.replace(link('recipe',await adopt(s)))}catch(x){e.target.disabled=false;el.querySelector('#err').textContent=x.message}};return}
 el.querySelector('#fav').onclick=async()=>{await db.put('recipes',{...r,favorite:!r.favorite});detail(el,id)};
 let sure=false;
 el.querySelector('#del').onclick=async e=>{
  if(!sure){sure=true;e.target.textContent='Wirklich löschen? Tagebucheinträge bleiben erhalten.';return}
  await db.remove('recipes',id);location.replace('#rezepte');
 };
}
const shrink=file=>new Promise((ok,no)=>{
 const img=new Image(),url=URL.createObjectURL(file);
 img.onload=()=>{const s=Math.min(1,800/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',.8))};
 img.onerror=()=>no(new Error('Bild konnte nicht gelesen werden.'));img.src=url;
});
async function edit(el,id,kind){
 const meal=kind==='mahlzeit';
 const old=id==='new'?null:await get(id),foods=await all().then(l=>l.filter(f=>f.source!=='recipe'));
 const r=structuredClone(old??{name:'',description:'',category:meal?'Mahlzeit':'',portions:meal?1:2,ingredients:[],steps:''});
 const inp=(n,t,mode='text')=>`<label class="row"><span>${t}</span><input name="${n}" inputmode="${mode}" value="${esc(r[n])}"></label>`;
 el.innerHTML=`<p><a class="back" href="${old?link('recipe',id):'#rezepte'}">‹ Abbrechen</a></p><h1>${old?'Rezept bearbeiten':meal?'Neue Mahlzeit':'Neues Rezept'}</h1><form novalidate>
 ${inp('name','Name')}${inp('category','Kategorie')}${inp('description','Beschreibung')}${inp('portions','Portionen','decimal')}${inp('weight','Fertiggewicht in g (optional)','decimal')}
 <label class="row"><span>Bild</span><input type="file" accept="image/*" id="img"></label>
 <h2>Zutaten</h2><div id="ing"></div><input type="search" id="q" placeholder="Zutat suchen" aria-label="Zutat suchen"><div id="hits"></div><p id="sum" class="muted"></p>
 <h2><label for="steps">Zubereitung (ein Schritt je Zeile)</label></h2><textarea id="steps" rows="5">${esc(r.steps)}</textarea><p id="err" role="alert"></p><button>Speichern</button></form>`;
 const q=s=>el.querySelector(s),fm=q('form'),err=t=>q('#err').textContent=t,num=v=>Number(String(v).trim().replace(',','.'));
 const total=()=>{const t=asFood({...r,portions:num(fm.elements.portions.value)||1,weight:0}).nutrients.kcal;q('#sum').textContent=t?`${t.partial?'≥ ':''}${fmt(t.value)} kcal insgesamt`:''};
 const rows=()=>{
  q('#ing').innerHTML=r.ingredients.map((i,n)=>`<div class="row"><span>${esc(i.name)}</span><span class="ing"><input data-n="${n}" inputmode="decimal" value="${String(i.amount).replace('.',',')}" aria-label="Menge"><select data-u="${n}" aria-label="Einheit">${Object.keys(UNITS).filter(u=>toBase(1,u,i.snap)!==null).map(u=>`<option value="${u}"${u===i.unit?' selected':''}>${UNITS[u]}</option>`).join('')}</select><button type="button" data-x="${n}" aria-label="Zutat entfernen">×</button></span></div>`).join('');
  el.querySelectorAll('[data-n]').forEach(x=>x.oninput=()=>{r.ingredients[x.dataset.n].amount=num(x.value);total()});
  el.querySelectorAll('[data-u]').forEach(x=>x.onchange=()=>{r.ingredients[x.dataset.u].unit=x.value;total()});
  el.querySelectorAll('[data-x]').forEach(x=>x.onclick=()=>{r.ingredients.splice(x.dataset.x,1);rows()});
  total();
 };
 q('#q').oninput=()=>{
  const found=q('#q').value.trim()?search(foods,q('#q').value).slice(0,8):[];
  q('#hits').innerHTML=found.map((f,n)=>`<button type="button" class="chip hit" data-h="${n}">+ ${esc(f.name)} ${esc(f.brand)}</button>`).join('');
  el.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{const f=found[b.dataset.h];r.ingredients.push({foodId:f.id,name:f.name,amount:100,unit:f.referenceUnit,snap:{referenceAmount:f.referenceAmount,referenceUnit:f.referenceUnit,nutrients:f.nutrients,units:f.units,density:f.density}});q('#q').value='';q('#hits').innerHTML='';rows()});
 };
 q('#q').onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
 q('#img').onchange=async e=>{try{if(e.target.files[0])r.image=await shrink(e.target.files[0])}catch(x){err(x.message)}};
 fm.onsubmit=async e=>{
  e.preventDefault();const x=fm.elements,now=new Date().toISOString();
  const rec={...r,id:old?.id??'recipe-'+crypto.randomUUID(),name:x.name.value.trim(),category:x.category.value.trim(),description:x.description.value.trim(),portions:num(x.portions.value),weight:num(x.weight.value)||null,steps:q('#steps').value,createdAt:old?.createdAt??now,updatedAt:now};
  if(!rec.name)return err('Bitte einen Namen eingeben.');
  if(!(rec.portions>0&&rec.portions<=100))return err('Portionen: bitte eine Zahl zwischen 0 und 100.');
  if(!rec.ingredients.length||rec.ingredients.some(i=>!(i.amount>0&&i.amount<1e6)))return err('Jedes Rezept braucht Zutaten mit einer Menge über 0.');
  try{await db.put('recipes',rec);location.replace(link('recipe',rec.id))}catch(x){err(x.name==='QuotaExceededError'?'Nicht genug Speicherplatz. Versuche es ohne Bild.':'Speichern fehlgeschlagen: '+x.message)}
 };
 rows();
}
export async function show(el,page,id,kind){
 custom=(await db.readAll()).settings.find(s=>s.id==='suggestionImages')?.images??{};
 (page==='recipe'?detail(el,id):page==='redit'?edit(el,id,kind):list(el)).catch(e=>el.innerHTML=`<p>Fehler: ${esc(e.message)}</p>`);
}
