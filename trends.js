import * as db from './db.js';
import {scale,sum} from './nutrition.js';
import {goalFrom} from './goals.js';
import {medal,trophy,icon} from './icons.js';
import {sheet} from './ui.js';
let days=7,month=new Date().toLocaleDateString('sv').slice(0,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
function calendar(data){
 const [y,m]=month.split('-').map(Number),pad=(new Date(y,m-1,1).getDay()+6)%7,len=new Date(y,m,0).getDate();
 const logged=new Set(data.meals.filter(x=>x.items.length).map(x=>x.date));
 const cells=['Mo','Di','Mi','Do','Fr','Sa','So'].map(d=>`<small>${d}</small>`).join('')+'<span></span>'.repeat(pad)+Array.from({length:len},(_,i)=>{const d=month+'-'+String(i+1).padStart(2,'0');return`<a href="#tagebuch/${d}" class="${logged.has(d)?'on':''}${d===new Date().toLocaleDateString('sv')?' today':''}"${logged.has(d)?' aria-label="'+(i+1)+', Einträge vorhanden"':''}>${i+1}</a>`}).join('');
 return`<section class="card"><div class="daynav"><button class="round" data-mo="-1" aria-label="Voriger Monat">‹</button><b>${new Date(y,m-1,1).toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</b><button class="round" data-mo="1" aria-label="Nächster Monat">›</button></div><div class="cal">${cells}</div></section>`;
}
function frequent(data,recipe){
 const n=new Map();
 for(const i of data.meals.flatMap(m=>m.items))if(String(i.foodId).startsWith('recipe-')===recipe){const e=n.get(i.foodId)??{name:i.nameSnapshot,c:0};e.c++;n.set(i.foodId,e)}
 const top=[...n.values()].sort((a,b)=>b.c-a.c).slice(0,5);
 return`<section class="card"><h2>Häufige ${recipe?'Rezepte':'Lebensmittel'}</h2>${top.map((e,i)=>`<div class="rank">${(recipe?trophy:medal)(i+1)}<div class="grow"><div><span>${esc(e.name)}</span><span class="muted">${e.c}×</span></div><progress max="${top[0].c}" value="${e.c}" aria-label="${e.c} Einträge"></progress></div></div>`).join('')||'<p class="muted">Noch keine Daten.</p>'}</section>`;
}
const f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1});
function chart(vals,label,line,mark){
 const known=vals.filter(v=>v!=null);if(!known.length)return'<p class="muted">Noch keine Daten.</p>';
 const min=line?Math.min(...known,mark??Infinity)-1:0,max=Math.max(...known,mark??1,1)+(line?1:0),w=300/vals.length,y=v=>100-(v-min)/(max-min)*96;
 const body=line?`<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${vals.map((v,i)=>v==null?'':`${(i+.5)*w},${y(v)}`).join(' ')}"/>`+vals.map((v,i)=>v==null?'':`<circle cx="${(i+.5)*w}" cy="${y(v)}" r="2.5" fill="var(--accent)"/>`).join('')
  :vals.map((v,i)=>v==null?'':`<rect x="${i*w+w*.15}" y="${y(v)}" width="${w*.7}" height="${100-y(v)}" rx="1.5" fill="var(--accent)"/>`).join('');
 return`<svg class="chart" viewBox="0 0 300 100" role="img" aria-label="${label}">${body}${mark?`<line x1="0" x2="300" y1="${y(mark)}" y2="${y(mark)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".6"/>`:''}</svg>`;
}
export async function show(el){
 const data=await db.readAll(),goal=goalFrom(data);
 const dates=[...Array(days)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-(days-1-i));return d.toLocaleDateString('sv')});
 const notes=new Map(data.dayNotes.map(n=>[n.id,n]));
 const totals=dates.map(d=>{const items=data.meals.filter(m=>m.date===d).flatMap(m=>m.items);return items.length?sum(items.map(i=>scale(i.snap,i.amount,i.unit))):null});
 const avg=l=>{const k=l.filter(v=>v!=null);return k.length?k.reduce((a,b)=>a+b,0)/k.length:null};
 const series=k=>totals.map(t=>t?.[k]?.value??null);
 const all=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id));
 // 7-Tage-Mittel aus allen vorhandenen Messungen
 const mean=dates.map(d=>{if(!notes.get(d)?.weight)return null;const from=new Date(d+'T12:00');from.setDate(from.getDate()-6);const s=from.toLocaleDateString('sv');return avg(all.filter(n=>n.id>=s&&n.id<=d).map(n=>n.weight))});
 const day=k=>dates.map(d=>notes.get(d));
 const M={kcal:['Kalorien','kcal',series('kcal')],protein:['Protein','g',series('protein')],carbs:['Kohlenhydrate','g',series('carbs')],fat:['Fett','g',series('fat')],fiber:['Ballaststoffe','g',series('fiber')],sugar:['Zucker','g',series('sugar')],satFat:['Gesättigte Fettsäuren','g',series('satFat')],salt:['Salz','g',series('salt')],
  water:['Wasser','ml',day().map(n=>n?.water||null)],activity:['Aktivität','kcal',day().map(n=>n?.activities?.length?n.activities.reduce((a,x)=>a+x.kcal,0):null)],weight:['Gewicht (7-Tage-Mittel)','kg',mean]};
 const sel=data.settings.find(s=>s.id==='trends')?.ids??['weight','kcal','protein'];
 const profile=data.settings.find(s=>s.id==='profile'),target=profile?.goalWeight??null;
 const value=([,u,v])=>avg(v)==null?'–':f(avg(v))+' '+u;
 const week=days===7?`<div class="weekdays">${dates.map(d=>`<span>${new Date(d+'T12:00').toLocaleDateString('de-DE',{weekday:'short'})}</span>`).join('')}</div>`:'';
 el.innerHTML=`<h1>Trends</h1><p class="chips">${[7,30,90].map(n=>`<button class="chip" data-n="${n}" aria-pressed="${n===days}">${n} Tage</button>`).join('')}</p>
 <div class="tiles">${['kcal','protein','carbs','fat'].map(k=>`<section class="card"><small>Ø ${M[k][0]}</small><b>${value(M[k])}</b></section>`).join('')}</div><p class="muted">Nur Tage mit Einträgen.${goal?.show?` Basisziel: ${goal.kcal} kcal.`:''}</p>
 <button type="button" id="pickCharts" class="soft">${icon('plus')}Diagramme auswählen</button>
 ${sel.filter(k=>M[k]).map(k=>`<section class="card"><h2>${M[k][0]}</h2><p class="muted">Ø ${value(M[k])}</p>${chart(M[k][2],M[k][0],k==='weight',k==='weight'?target:null)}${week}${k==='weight'&&target?`<p class="muted">Gestrichelt: Zielgewicht ${f(target)} kg</p>`:''}</section>`).join('')}
 ${calendar(data)}${frequent(data,false)}${frequent(data,true)}
 <p class="muted">Fehlende Nährwertangaben können Mittelwerte senken.</p>`;
 el.querySelectorAll('[data-mo]').forEach(b=>b.onclick=()=>{const [y,m]=month.split('-').map(Number);month=new Date(y,m-1+Number(b.dataset.mo),1).toLocaleDateString('sv').slice(0,7);show(el)});
 el.querySelector('#pickCharts').onclick=()=>{
  const now=new Set(sel);
  const d=sheet('Diagramme',`<div class="toggles">${Object.entries(M).map(([k,[t]])=>`<button type="button" class="chip" data-m="${k}" aria-pressed="${now.has(k)}">${t}</button>`).join('')}</div><button type="button" class="primary" data-ok>Übernehmen</button>`,d=>{
   d.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const k=b.dataset.m;now.has(k)?now.delete(k):now.add(k);b.setAttribute('aria-pressed',now.has(k))});
   d.querySelector('[data-ok]').onclick=async()=>{await db.put('settings',{id:'trends',ids:Object.keys(M).filter(k=>now.has(k))});d.close();show(el)};
  });
 };
 el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{days=Number(b.dataset.n);show(el)});
}
