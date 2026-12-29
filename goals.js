import * as db from './db.js';
import {prefs,saveName} from './prefs.js';
import {icon} from './icons.js';
export const PAL=[[1.2,'Kaum Bewegung, sitzend'],[1.375,'Leicht aktiv'],[1.55,'Mäßig aktiv'],[1.725,'Sehr aktiv'],[1.9,'Extrem aktiv']];
const MODES={halten:['Gewicht halten',[[0,'']]],abnehmen:['Abnehmen',[[-0.25,'0,25 kg pro Woche'],[-0.5,'0,5 kg pro Woche']]],muskel:['Muskeln aufbauen',[[0.2,'etwa 0,2 kg pro Woche']]],zunehmen:['Zunehmen',[[0.25,'0,25 kg pro Woche'],[0.4,'0,4 kg pro Woche']]]};
export const PRESETS={'Ausgewogen':[50,20,30],'High Protein':[40,30,30],'Low Carb':[25,30,45],'High Fat':[20,20,60]};
// MET-Richtwerte; gezählt wird nur der Verbrauch über Ruhe (MET − 1).
export const SPORTS={'Gehen':3.5,'Wandern':6,'Joggen':8,'Radfahren':7,'Schwimmen':6,'Krafttraining':5,'Yoga':2.5};
export const burn=(met,kg,min)=>Math.round((met-1)*kg*min/60);
// Zusatzkalorien gehen nur auf Kohlenhydrate und Fett, Protein bleibt gleich.
export function withActivity(g,extra){
 const c=g.split[0],f=g.split[2],t=c+f;
 return{...g,extra,kcal:g.kcal+extra,carbs:g.carbs+(t?extra*c/t/4:extra/8),fat:g.fat+(t?extra*f/t/9:extra/18)};
}
// Mifflin-St Jeor; 7700 kcal je kg ist eine Faustregel.
export function calc(p){
 const bmr=10*p.weight+6.25*p.height-5*p.age+(p.sex==='m'?5:-161);
 const raw=bmr*p.pal+p.rate*7700/7,kcal=p.manual||Math.round(Math.max(raw,bmr)/10)*10;
 return{bmr:Math.round(bmr),tdee:Math.round(bmr*p.pal),kcal,limited:!p.manual&&raw<bmr,split:p.macros??[50,20,30],carbs:kcal*(p.macros?.[0]??50)/400,protein:kcal*(p.macros?.[1]??20)/400,fat:kcal*(p.macros?.[2]??30)/900};
}
export function goalFrom(data,date){
 const p=data.settings.find(s=>s.id==='profile');if(!p)return null;
 const last=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1);
 const weight=last?.weight??p.weight;
 // Kein Defizit bei Untergewicht; beim Abnehmen auch nicht mehr, wenn das Zielgewicht erreicht ist.
 const under=weight/(p.height/100)**2<18.5,reached=p.mode==='abnehmen'&&p.goalWeight>0&&weight<=p.goalWeight;
 let q={...p,weight},note='';
 if(under||reached){
  const tdee=calc({...q,manual:null,rate:0}).tdee;
  if((!q.manual&&q.rate<0)||(q.manual&&q.manual<tdee)){
   q={...q,rate:Math.max(q.rate,0),manual:null};
   note=(under?'Dein Gewicht liegt im Untergewicht.':'Zielgewicht erreicht.')+' Das Tagesziel enthält kein Defizit mehr.';
  }
 }
 const g={...calc(q),show:p.show,note};
 const extra=p.addActivity===false?0:(data.dayNotes.find(n=>n.id===date)?.activities??[]).reduce((a,x)=>a+x.kcal,0);
 return withActivity(g,extra);
}
const num=v=>Number(String(v).replace(',','.'));
export async function form(el){
 const data=await db.readAll(),saved=data.settings.find(s=>s.id==='profile'),today=new Date().toLocaleDateString('sv');
 let latest=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1)?.weight;
 const p={...(saved??{sex:'w',pal:1.375,mode:'halten',rate:0,show:true}),...(saved&&latest?{weight:latest}:{})};
 const opt=(v,t,c)=>`<option value="${v}"${String(v)===String(c)?' selected':''}>${t}</option>`;
 const inp=(n,t)=>`<label class="row"><span>${t}</span><input name="${n}" inputmode="decimal" value="${String(p[n]??'').replace('.',',')}"></label>`;
 const sel=(n,t,o)=>`<label class="row"><span>${t}</span><select name="${n}">${o}</select></label>`;
 el.innerHTML=`<p><a class="back" href="#einstellungen">‹ Einstellungen</a></p><div class="hero-meal"><span class="tile">${icon('user')}</span><div><h1>Profil und Ziel</h1><small>Alles an einem Ort</small></div></div><form novalidate class="profile">
 <label class="row"><span>Name</span><input name="nick" maxlength="40" autocomplete="off" value="${prefs.name.replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`)}"></label>
 ${sel('sex','Geschlecht (für die Formel)',opt('w','weiblich',p.sex)+opt('m','männlich',p.sex))}${inp('age','Alter')}${inp('height','Größe in cm')}${inp('weight','Gewicht in kg')}
 ${sel('pal','Aktivität',PAL.map(([v,t])=>opt(v,t,p.pal)).join(''))}${sel('mode','Ziel',Object.entries(MODES).map(([k,[t]])=>opt(k,t,p.mode)).join(''))}${sel('rate','Tempo','')}${inp('goalWeight','Zielgewicht in kg (optional)')}${inp('manual','Eigenes kcal-Ziel (optional)')}
 <h2>Nährstoffverteilung</h2><p>${Object.keys(PRESETS).map(n=>`<button type="button" class="chip" data-p="${n}">${n}</button>`).join(' ')}</p>
 ${['Kohlenhydrate','Protein','Fett'].map((t,i)=>inp('m'+i,t+' in %')).join('')}<p id="total" class="muted"></p>
 <p class="muted">Bei „Aktivität“ oben nur den Alltag ohne Sport wählen, wenn du Sport im Tagebuch einträgst. Sonst zählt er doppelt.</p>
 <label class="row"><span>Aktivitäten zum Tagesziel addieren</span><input type="checkbox" name="addActivity"${p.addActivity!==false?' checked':''}></label>
 <label class="row"><span>Ziel im Tagebuch anzeigen</span><input type="checkbox" name="show"${p.show?' checked':''}></label>
 <p class="muted">Schätzung, die um einige hundert kcal abweichen kann. Nicht geeignet unter 18 Jahren, in Schwangerschaft oder Stillzeit und bei (früherer) Essstörung: Dann bitte ärztlich beraten lassen.</p>
 <label class="row"><span>Nichts davon trifft auf mich zu</span><input type="checkbox" name="ok"${p.id?' checked':''}></label><p id="out" role="status"></p><button class="primary">${icon('check')}Speichern</button></form>`;
 const f=el.querySelector('form'),x=f.elements,out=t=>el.querySelector('#out').textContent=t;
 const rates=()=>{x.rate.innerHTML=MODES[x.mode.value][1].map(([v,t])=>opt(v,t||'–',p.rate)).join('')};
 rates();x.mode.onchange=rates;
 const m=[x.m0,x.m1,x.m2],split=()=>m.map(i=>num(i.value)),total=()=>el.querySelector('#total').textContent=`Summe: ${split().reduce((a,b)=>a+b,0)} % (muss 100 sein)`;
 const fill=v=>{m.forEach((i,n)=>i.value=v[n]);total()};
 fill(p.macros??PRESETS.Ausgewogen);m.forEach(i=>i.oninput=total);
 el.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>fill(PRESETS[b.dataset.p]));
 f.onsubmit=async e=>{
  e.preventDefault();
  await saveName(x.nick.value);
  const r={id:'profile',sex:x.sex.value,age:num(x.age.value),height:num(x.height.value),weight:num(x.weight.value),pal:num(x.pal.value),mode:x.mode.value,rate:num(x.rate.value),goalWeight:num(x.goalWeight.value)||null,manual:num(x.manual.value)||null,show:x.show.checked,macros:split(),addActivity:x.addActivity.checked};
  if(!(r.macros.every(v=>v>=0&&v<=100)&&r.macros.reduce((a,b)=>a+b,0)===100))return out('Die Nährstoffverteilung muss zusammen genau 100 % ergeben.');
  if(!x.ok.checked)return out('Der Rechner steht nur zur Verfügung, wenn keiner der genannten Punkte zutrifft.');
  if(!(r.age>=18&&r.age<=100&&r.height>=120&&r.height<=230&&r.weight>=35&&r.weight<=300))return out('Bitte Alter (ab 18), Größe und Gewicht prüfen.');
  if(r.goalWeight&&r.goalWeight/(r.height/100)**2<18.5)return out('Dieses Zielgewicht läge im Untergewicht. Bitte höher wählen.');
  if(r.mode==='abnehmen'&&r.weight/(r.height/100)**2<18.5)return out('Bei Untergewicht schlägt die App kein Abnehmen vor.');
  const c=calc(r);
  if(r.manual&&r.manual<Math.max(1200,c.bmr))return out(`Das eigene Ziel sollte nicht unter deinem Grundumsatz (${c.bmr} kcal) und 1200 kcal liegen.`);
  try{await db.put('settings',r);if(r.weight!==(latest??saved?.weight)){await db.put('dayNotes',{...(await db.readAll()).dayNotes.find(n=>n.id===today),id:today,weight:r.weight});latest=r.weight}}catch(e){return out('Speichern fehlgeschlagen: '+e.message)}
  out(`Gespeichert. Grundumsatz ${c.bmr}, Verbrauch ${c.tdee}, Tagesziel ${c.kcal} kcal.`+(c.limited?' Auf den Grundumsatz begrenzt, das Tempo wird langsamer sein.':''));
 };
}
