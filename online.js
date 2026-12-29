import * as db from './db.js';
import * as off from './off.js';
import * as scanner from './scanner.js';
import {load,esc,nutrientRows} from './foods.js';
const validCode=c=>/^\d{8,14}$/.test(c)&&(c.length<12||[...c].reverse().reduce((s,d,i)=>s+d*(i%2?3:1),0)%10===0);
export function scan(el){
 el.innerHTML=`<p><a class="back" href="#lebensmittel">‹ Lebensmittel</a></p><h1>Barcode scannen</h1>
 <div class="cam"><video playsinline muted></video><div></div></div><p id="state" role="status">Barcode in den Rahmen halten.</p><p><button id="again" hidden>Kamera erneut starten</button></p>
 <form><label>Oder Nummer eingeben <input inputmode="numeric" name="code"></label> <button>Suchen</button></form>`;
 const state=el.querySelector('#state'),again=el.querySelector('#again');
 const open=c=>location.hash='off/'+c;
 const begin=()=>{again.hidden=true;scanner.start(el.querySelector('video'),open).catch(e=>{
  state.textContent=e.name==='NotAllowedError'?'Kamerazugriff abgelehnt. Erlaube ihn in den Einstellungen oder gib die Nummer ein.':'Kamera nicht verfügbar. Gib die Nummer ein.';again.hidden=false;scanner.stop()})};
 again.onclick=begin;
 el.querySelector('form').onsubmit=e=>{e.preventDefault();const c=e.target.code.value.trim();validCode(c)?open(c):state.textContent='Ungültiger Barcode. Bitte die Ziffern prüfen.'};
 begin();
}
export async function preview(el,code){
 el.innerHTML='<p>Produkt wird gesucht …</p>';
 const {own}=await load(),have=own.find(f=>f.barcode===code&&!f.archived);
 if(!el.isConnected)return;
 if(have){location.replace('#food/'+have.id);return}
 const back='<p><a class="back" href="#scan">‹ Erneut scannen</a></p>',create=`<p><a class="btn" href="#new/${esc(code)}">Manuell anlegen</a></p>`;
 let f;
 try{f=await off.product(code)}catch(e){if(el.isConnected)el.innerHTML=`${back}<p>${esc(e.message)}</p>${create}`;return}
 if(!el.isConnected)return;
 if(!f){el.innerHTML=`${back}<p>Kein Produkt zu ${esc(code)} gefunden.</p>${create}`;return}
 el.innerHTML=`${back}<h1>${esc(f.name||'Produkt ohne Namen')}</h1><p class="muted">${esc(f.brand)}</p>
 <label>Name <input id="name" value="${esc(f.name)}"></label> <button id="take">Übernehmen</button><p id="err" role="alert"></p>
 <p class="muted">Werte je 100 ${f.referenceUnit}. ≈ geschätzt, – keine Angabe. Bitte mit der Verpackung vergleichen.</p>${nutrientRows(f.nutrients)}
 <p class="muted">Quelle: Open Food Facts (ODbL)</p>`;
 el.querySelector('#take').onclick=async()=>{
  const name=el.querySelector('#name').value.trim(),err=el.querySelector('#err');
  if(!name){err.textContent='Bitte einen Namen eingeben.';return}
  const id='food-'+crypto.randomUUID();
  try{await db.put('foods',{...f,name,id,lastUpdated:new Date().toISOString()});location.replace('#food/'+id)}
  catch(e){err.textContent='Speichern fehlgeschlagen: '+e.message}
 };
}
let pause=0;
export async function results(box,q){
 if(Date.now()<pause){box.textContent='Bitte kurz warten und erneut tippen.';return}
 pause=Date.now()+6000;box.textContent='Online-Suche läuft …';
 try{
  const list=await off.search(q);
  box.innerHTML='<h2>Open Food Facts</h2>'+(list.map(p=>`<a class="row" href="#off/${p.code}"><span>${esc(p.product_name_de||p.product_name||'Ohne Namen')} <span class="muted">${esc(p.brands)}</span></span></a>`).join('')||'<p class="muted">Keine Treffer.</p>');
 }catch(e){box.textContent=e.message}
}
