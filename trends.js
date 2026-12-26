import * as db from './db.js';
import {scale,sum} from './nutrition.js';
import {goalFrom} from './goals.js';
let days=7;
const f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1});
function chart(vals,label,line){
 const known=vals.filter(v=>v!=null);if(!known.length)return'<p class="muted">Noch keine Daten.</p>';
 const min=line?Math.min(...known)-1:0,max=Math.max(...known,1)+(line?1:0),w=300/vals.length,y=v=>100-(v-min)/(max-min)*96;
 const body=line?`<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${vals.map((v,i)=>v==null?'':`${(i+.5)*w},${y(v)}`).join(' ')}"/>`+vals.map((v,i)=>v==null?'':`<circle cx="${(i+.5)*w}" cy="${y(v)}" r="2.5" fill="var(--accent)"/>`).join('')
  :vals.map((v,i)=>v==null?'':`<rect x="${i*w+w*.15}" y="${y(v)}" width="${w*.7}" height="${100-y(v)}" rx="1.5" fill="var(--accent)"/>`).join('');
 return`<svg class="chart" viewBox="0 0 300 100" role="img" aria-label="${label}">${body}</svg>`;
}
export async function show(el){
 const data=await db.readAll(),goal=goalFrom(data);
 const dates=[...Array(days)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-(days-1-i));return d.toLocaleDateString('sv')});
 const notes=new Map(data.dayNotes.map(n=>[n.id,n]));
 const totals=dates.map(d=>{const items=data.meals.filter(m=>m.date===d).flatMap(m=>m.items);return items.length?sum(items.map(i=>scale(i.snap,i.amount,i.unit))):null});
 const avg=l=>{const k=l.filter(v=>v!=null);return k.length?k.reduce((a,b)=>a+b,0)/k.length:null};
 const series=k=>totals.map(t=>t?.[k]?.value??null);
 const card=(t,v,u,c)=>`<section class="card"><h2>${t}</h2><p class="muted">${v==null?'–':'Ø '+f(v)+' '+u}</p>${c}</section>`;
 const all=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id));
 // 7-Tage-Mittel aus allen vorhandenen Messungen
 const mean=dates.map(d=>{if(!notes.get(d)?.weight)return null;const from=new Date(d+'T12:00');from.setDate(from.getDate()-6);const s=from.toLocaleDateString('sv');return avg(all.filter(n=>n.id>=s&&n.id<=d).map(n=>n.weight))});
 el.innerHTML=`<h1>Trends</h1><p>${[7,30,90].map(n=>`<button class="chip" data-n="${n}" aria-pressed="${n===days}">${n} Tage</button>`).join(' ')}</p>
 <section class="card"><h2>Gewicht</h2><p class="muted">${all.length?'Zuletzt '+f(all.at(-1).weight)+' kg':'Trage dein Gewicht im Tagebuch ein.'}</p>${chart(mean,'Gewicht, 7-Tage-Mittel',true)}</section>
 ${card('Kalorien',avg(series('kcal')),'kcal'+(goal?.show?`, Ziel ${goal.kcal}`:''),chart(series('kcal'),'Kalorien je Tag'))}
 ${card('Protein',avg(series('protein')),'g',chart(series('protein'),'Protein je Tag'))}
 ${card('Wasser',avg(dates.map(d=>notes.get(d)?.water||null)),'ml',chart(dates.map(d=>notes.get(d)?.water||null),'Wasser je Tag'))}
 <p class="muted">Mittelwerte nur aus Tagen mit Einträgen. Fehlende Nährwertangaben können sie senken.</p>`;
 el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{days=Number(b.dataset.n);show(el)});
}
