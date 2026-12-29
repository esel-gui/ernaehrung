// Eigene Auswahlmenüs und eigener Kalender statt der System-Menüs.
import {icon} from './icons.js';
const SPORT={Gehen:'walk',Wandern:'hike',Joggen:'run',Radfahren:'bike',Schwimmen:'swim',Krafttraining:'gym',Yoga:'yoga',Sonstiges:'dots'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const iso=d=>d.toLocaleDateString('sv');
export function sheet(title,html,wire){
 const d=document.createElement('dialog');d.className='sheetbox';
 d.innerHTML=`<div class="sheethead"><h2>${esc(title)}</h2><button type="button" class="round" data-close aria-label="Schließen">×</button></div><div class="sheetbody">${html}</div>`;
 document.body.append(d);d.onclose=()=>d.remove();
 d.onclick=e=>{if(e.target===d||e.target.closest('[data-close]'))d.close()};
 wire?.(d);d.showModal();return d;
}
const fire=el=>{for(const t of['input','change'])el.dispatchEvent(new Event(t,{bubbles:true}))};
function select(s){
 const b=document.createElement('button');b.type='button';b.className='dd-btn';
 const label=()=>{b.textContent=s.selectedOptions[0]?.textContent??'–'};
 const proto=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
 Object.defineProperty(s,'value',{get:()=>proto.get.call(s),set:v=>{proto.set.call(s,v);label()}});
 const name=s.getAttribute('aria-label')||s.closest('label')?.querySelector('span')?.textContent||'Auswahl';
 b.setAttribute('aria-haspopup','dialog');s.hidden=true;s.after(b);label();s.addEventListener('change',label);
 b.onclick=e=>{e.preventDefault();sheet(name,[...s.options].map((o,i)=>`<button type="button" class="opt" data-i="${i}" aria-pressed="${i===s.selectedIndex}">${SPORT[o.textContent]?icon(SPORT[o.textContent]):''}<span>${esc(o.textContent)}</span></button>`).join(''),d=>
  (SPORT[s.options[0]?.textContent]&&d.classList.add('sports'),d.querySelectorAll('.opt')).forEach(x=>x.onclick=()=>{s.selectedIndex=x.dataset.i;d.close();fire(s)}))};
}
export function calendar(value,pick){
 let month=new Date((value||iso(new Date()))+'T12:00');month.setDate(1);
 const d=sheet('Datum wählen','',null),body=d.querySelector('.sheetbody');
 const draw=()=>{
  const y=month.getFullYear(),m=month.getMonth(),pad=(month.getDay()+6)%7,len=new Date(y,m+1,0).getDate();
  body.innerHTML=`<div class="daynav"><button type="button" class="round" data-m="-1" aria-label="Voriger Monat">‹</button><b>${month.toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</b><button type="button" class="round" data-m="1" aria-label="Nächster Monat">›</button></div><div class="cal">${['Mo','Di','Mi','Do','Fr','Sa','So'].map(x=>`<small>${x}</small>`).join('')}${'<span></span>'.repeat(pad)}${Array.from({length:len},(_,i)=>{const day=iso(new Date(y,m,i+1,12));return`<button type="button" data-d="${day}" aria-pressed="${day===value}">${i+1}</button>`}).join('')}</div><p><button type="button" data-d="${iso(new Date())}">Heute</button></p>`;
  body.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{month.setMonth(month.getMonth()+Number(b.dataset.m));draw()});
  body.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{d.close();pick(b.dataset.d)});
 };
 draw();
}
function date(i){
 i.type='hidden';
 const own=i.closest('.datepick'),b=own??document.createElement('button');
 if(!own){b.type='button';b.className='dd-btn';i.after(b)}
 const label=()=>{if(!own)b.textContent=i.value?new Date(i.value+'T12:00').toLocaleDateString('de-DE'):'Datum wählen'};
 label();
 if(own){b.tabIndex=0;b.setAttribute('role','button');b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click()}}}
 b.onclick=e=>{e.preventDefault();calendar(i.value,v=>{i.value=v;label();fire(i)})};
}
export function enhance(root){
 const run=()=>{
  root.querySelectorAll('select:not([data-ui])').forEach(s=>{s.dataset.ui=1;select(s)});
  root.querySelectorAll('input[type=date]:not([data-ui])').forEach(i=>{i.dataset.ui=1;date(i)});
 };
 new MutationObserver(run).observe(root,{childList:true,subtree:true});run();
}
