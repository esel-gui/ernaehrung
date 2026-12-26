import * as db from './db.js';
import * as backup from './backup.js';
import * as foods from './foods.js';
import * as scanner from './scanner.js';
const VERSION='0.4';
const $=id=>document.getElementById(id);
const icons={
 home:'M3 11l9-7 9 7v9h-6v-6H9v6H3z',
 diary:'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
 food:'M12 8c-4-3-8 0-7 5s4 9 7 6c3 3 6-1 7-6s-3-8-7-5zM12 8c0-3 1-4 3-5',
 recipe:'M5 4h14v16H7a2 2 0 01-2-2zM9 8h6M9 12h6',
 history:'M4 20V10M10 20V4M16 20v-7M2 20h20',
 settings:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
 more:'M5 12h.01M12 12h.01M19 12h.01'};
const pages={
 uebersicht:['Übersicht','home'],tagebuch:['Tagebuch','diary'],lebensmittel:['Lebensmittel','food'],
 rezepte:['Rezepte','recipe'],verlauf:['Verlauf','history','wide'],einstellungen:['Einstellungen','settings','wide'],
 mehr:['Mehr','more','narrow']};
$('nav').innerHTML=Object.entries(pages).map(([k,[t,i,c='']])=>`<a href="#${k}" class="${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg><span>${t}</span></a>`).join('');

const empty=t=>`<p class="muted">${t}</p>`;
const views={
 uebersicht:()=>['Frühstück','Mittagessen','Abendessen','Snacks'].map(m=>`<div class="row"><span>${m}</span><span class="muted">noch leer</span></div>`).join('')+'<h2>Favoriten</h2><div id="favs"></div>',
 tagebuch:()=>empty('Das Tagebuch folgt in Phase 5.'),
 lebensmittel:()=>'',
 rezepte:()=>empty('Rezepte folgen in Phase 6.'),
 verlauf:()=>empty('Der Verlauf folgt in Phase 7.'),
 mehr:()=>'<a class="row" href="#verlauf">Verlauf</a><a class="row" href="#einstellungen">Einstellungen</a>',
 einstellungen:()=>`<h2>Datensicherung</h2><p class="muted" id="counts">prüfe …</p>
 <p><button id="export">Backup exportieren</button> <button id="import">Backup importieren</button></p>
 <input type="file" id="file" accept=".json,application/json" hidden><div id="msg" role="status"></div>
 <p class="muted">Grundlebensmittel: Max Rubner-Institut (2025), Bundeslebensmittelschlüssel 4.0, CC BY 4.0.</p>`+'<h2>Diagnose</h2>'+[['Version',VERSION],['Start','d-start'],['Offline bereit','d-sw'],['Speicher dauerhaft','d-store']].map(([a,b])=>`<div class="row"><span>${a}</span><span ${b.startsWith('d-')?`id="${b}">prüfe …`:'>'+b}</span></div>`).join('')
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
 const [page,arg]=location.hash.slice(1).split('/');
 const isFood=['lebensmittel','food','new','edit','scan','off'].includes(page);
 const key=isFood?'lebensmittel':views[page]?page:'uebersicht';
 const date=key==='uebersicht'?`<p class="muted">${new Date().toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'})}</p>`:'';
 $('main').innerHTML=`<h1>${key==='uebersicht'?'Heute':pages[key][0]}</h1>${date}${views[key]()}`;
 const tab=['verlauf','einstellungen'].includes(key)&&matchMedia('(max-width:699px)').matches?'mehr':key;
 document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 scrollTo(0,0);
 if(isFood){const box=document.createElement('div');$('main').replaceChildren(box);foods.show(box,page,arg&&decodeURIComponent(arg))}
 if(key==='uebersicht')foods.load().then(async({own,fav})=>{const el=$('favs');if(!el)return;const mine=own.filter(f=>fav.has(f.id)&&!f.archived);el.innerHTML=mine.map(foods.row).join('')+(fav.size>mine.length?'<a class="row" href="#lebensmittel">Weitere unter Lebensmittel › Favoriten</a>':'')||'<p class="muted">Noch keine Favoriten.</p>'});
 if(key==='einstellungen'){diagnose();setup()}
}
addEventListener('hashchange',render);
matchMedia('(max-width:699px)').addEventListener('change',render);
document.addEventListener('visibilitychange',()=>{if(document.hidden)scanner.stop();else if(location.hash==='#scan')render();if(!document.hidden&&['','#uebersicht'].includes(location.hash))render()});
function setup(){
 const say=t=>{if($('msg'))$('msg').textContent=t};
 const guard=fn=>async e=>{try{await fn(e)}catch(x){say(x.name==='QuotaExceededError'?'Nicht genug Speicherplatz. Bitte Platz schaffen und erneut versuchen.':'Fehler: '+x.message)}};
 const counts=async()=>{const d=await db.readAll();if($('counts'))$('counts').textContent=`Gespeichert: ${d.foods.length} Lebensmittel, ${d.recipes.length} Rezepte, ${d.meals.length} Mahlzeiten`};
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
  $('yes').onclick=guard(async()=>{await db.replaceAll(b.data);await counts();say('Import abgeschlossen.')});
 });
}
render();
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
