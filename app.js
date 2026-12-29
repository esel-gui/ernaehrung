import * as prefs from './prefs.js';
import {enhance} from './ui.js';
import {icon} from './icons.js';
import * as db from './db.js';
import * as backup from './backup.js';
import * as foods from './foods.js';
import * as goals from './goals.js';
import * as trends from './trends.js';
import * as recipes from './recipes.js';
import * as diary from './diary.js';
import * as scanner from './scanner.js';
const VERSION='0.20';
const $=id=>document.getElementById(id);
const pages={
 tagebuch:['Tagebuch'],lebensmittel:['Lebensmittel','Essen'],rezepte:['Rezepte'],trends:['Trends'],einstellungen:['Einstellungen','Mehr']};
$('nav').innerHTML=Object.entries(pages).map(([k,[t,s=t]])=>`<a href="#${k}" aria-label="${t}">${s}</a>`).join('');

const empty=t=>`<p class="muted">${t}</p>`;
const views={
 lebensmittel:()=>'',
 rezepte:()=>empty('Rezepte folgen in Phase 6.'),
 trends:()=>empty('Nährstoff-, Wasser- und Gewichtsverlauf folgen.'),
 einstellungen:()=>{
  const head=(i,t,sub)=>`<div class="head"><span class="tile">${icon(i)}</span><div class="grow"><h2>${t}</h2><small>${sub}</small></div><span aria-hidden="true">›</span></div>`;
  const cols=id=>`<div class="cols" id="${id}"></div>`;
  return`<div id="me"></div><a class="card setting" href="#ziel">${head('user','Profil und Kalorienziel','Angaben und Ziel bearbeiten')}${cols('c-profile')}</a>
  <details class="card setting"><summary>${head('save','Datensicherung','Backup exportieren und importieren')}${cols('c-data')}</summary><p class="muted">Backups sind unverschlüsselt und enthalten auch Gewicht und Profil.</p><p><button id="export">Backup exportieren</button> <button id="import">Backup importieren</button></p><input type="file" id="file" accept=".json,application/json" hidden><div id="msg" role="status"></div></details>
  <details class="card setting"><summary>${head('shield','Datenschutz','Kein Konto, Daten auf diesem Gerät')}</summary>${[['phone','Dein Gerät','Alle Einträge bleiben hier. Es gibt kein Konto.'],['globe','Open Food Facts','Erhält nur Suchbegriffe und Barcodes, dazu wie jede Website deine IP-Adresse.'],['info','GitHub Pages','Liefert die App aus und kann Zugriffe protokollieren.'],['save','Backups','Unverschlüsselt, mit Gewicht und Profil.']].map(([i,t,x])=>`<div class="fact"><span class="tile">${icon(i)}</span><div><b>${t}</b><small>${x}</small></div></div>`).join('')}</details>
  <details class="card setting"><summary>${head('info','Über die App','Version, Diagnose, Quellen')}</summary><div class="facts">${[['Version',VERSION],['Start','d-start'],['Offline bereit','d-sw'],['Speicher dauerhaft','d-store']].map(([a,b])=>`<div><small>${a}</small><b ${b.startsWith('d-')?`id="${b}">prüfe …`:'>'+b}</b></div>`).join('')}</div><p class="muted">Grundlebensmittel: Max Rubner-Institut (2025), Bundeslebensmittelschlüssel 4.0, CC BY 4.0.</p></details>`;
 }
};
async function diagnose(){
 const set=(id,t)=>{if($(id))$(id).textContent=t};
 set('d-start',navigator.standalone||matchMedia('(display-mode: standalone)').matches?'Home-Bildschirm':'Browser');
 set('d-sw',(await window.caches?.has('ernaehrung-'+VERSION))&&navigator.serviceWorker?.controller?'ja':'noch nicht');
 const p=await navigator.storage?.persisted?.();
 set('d-store',p===undefined?'unbekannt':p?'ja':'nein');
}
function render(){
 scanner.stop();
 const [page,...args]=location.hash.slice(1).split('/').map(decodeURIComponent);
 const isFood=['lebensmittel','food','new','edit','scan','off'].includes(page);
 const isRecipe=['rezepte','recipe','redit'].includes(page);
 const isDiary=['add','entry','tagebuch','meals'].includes(page);
 const key=isRecipe?'rezepte':isFood?'lebensmittel':isDiary?'tagebuch':page==='ziel'?'einstellungen':views[page]?page:'tagebuch';
 $('main').innerHTML=isFood||['rezepte','tagebuch','trends'].includes(key)||page==='ziel'?'':`<h1>${pages[key][0]}</h1>${views[key]()}`;
 document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+key?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(!isFood&&!['add','entry','recipe','redit'].includes(page))diary.clearTarget();
 scrollTo(0,0);
 if(isFood||['rezepte','tagebuch','trends'].includes(key)||page==='ziel'){
  const box=document.createElement('div');$('main').replaceChildren(box);
  if(isRecipe)recipes.show(box,page,...args);else if(isFood)foods.show(box,page,args[0]);else if(key==='trends')trends.show(box);else if(page==='ziel')goals.form(box);else diary.show(box,page,...args);
 }
 if(key==='einstellungen'&&page!=='ziel'){prefs.mount($('me'));diagnose();setup()}
}
addEventListener('hashchange',render);
document.addEventListener('visibilitychange',()=>{if(document.hidden)scanner.stop();else if(location.hash==='#scan')render();if(!document.hidden&&['','#tagebuch'].includes(location.hash))render()});
function setup(){
 const say=t=>{if($('msg'))$('msg').textContent=t};
 const guard=fn=>async e=>{try{await fn(e)}catch(x){say(x.name==='QuotaExceededError'?'Nicht genug Speicherplatz. Bitte Platz schaffen und erneut versuchen.':'Fehler: '+x.message)}};
 const counts=async()=>{const d=await db.readAll();const cols=(id,l)=>{if($(id))$(id).innerHTML=l.map(([v,n])=>`<div><small>${n}</small><b>${v}</b></div>`).join('')};
  cols('c-data',[[d.meals.length,'Mahlzeiten'],[d.recipes.length,'Rezepte'],[d.foods.length,'Eigene']]);
  const p=d.settings.find(s=>s.id==='profile'),w=d.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1)?.weight??p?.weight,kg=v=>v?v.toLocaleString('de-DE')+' kg':'–';
  cols('c-profile',[[p?({abnehmen:'Abnehmen',halten:'Halten',zunehmen:'Zunehmen',muskel:'Muskeln'}[p.mode]??p.mode):'–','Modus'],[kg(w),'Gewicht'],[kg(p?.goalWeight),'Ziel']])};
 guard(counts)();
 $('export').onclick=guard(async()=>{
  const name=`ernaehrung-backup-${new Date().toLocaleDateString('sv')}.json`;
  const file=new File([JSON.stringify(backup.create(await db.readAll(),VERSION))],name,{type:'application/json'});
  if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});say('Backup übergeben.')}
   catch(x){if(x.name==='AbortError')say('Export abgebrochen.');else throw x}
  }else{
   const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),10000);say('Download gestartet.');
  }
 });
 $('import').onclick=()=>$('file').click();
 $('file').onchange=guard(async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const b=backup.parse(await f.text());
  $('msg').innerHTML='<p></p><button id="yes">Alles ersetzen</button> <button id="no">Abbrechen</button>';
  $('msg').firstChild.textContent=`Backup vom ${new Date(b.exportedAt).toLocaleString('de-DE')} mit ${b.data.foods.length} Lebensmitteln. Der jetzige Datenbestand wird vollständig ersetzt.`;
  $('no').onclick=()=>say('Import abgebrochen.');
  $('yes').onclick=guard(async()=>{await db.replaceAll(b.data);await prefs.init();await prefs.mount($('me'));await counts();say('Import abgeschlossen.')});
 });
}
enhance($('main'));
prefs.init().then(render);
navigator.storage?.persist?.().then(diagnose);

if('serviceWorker' in navigator){
 let waiting=null,asked=false;
 const offer=w=>{waiting=w;$('update').hidden=false};
 navigator.serviceWorker.register('sw.js').then(r=>{
  if(r.waiting)offer(r.waiting);
  r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
 }).catch(e=>console.error(e));
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked)location.reload();else diagnose()});
 $('reload').onclick=()=>{asked=true;waiting.postMessage('update')};
}
