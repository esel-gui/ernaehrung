import * as db from './db.js';
export const PAL=[[1.2,'Kaum Bewegung, sitzend'],[1.375,'Leicht aktiv'],[1.55,'Mäßig aktiv'],[1.725,'Sehr aktiv'],[1.9,'Extrem aktiv']];
const MODES={halten:['Gewicht halten',[[0,'']]],abnehmen:['Abnehmen',[[-0.25,'0,25 kg pro Woche'],[-0.5,'0,5 kg pro Woche']]],muskel:['Muskeln aufbauen',[[0.2,'etwa 0,2 kg pro Woche']]],zunehmen:['Zunehmen',[[0.25,'0,25 kg pro Woche'],[0.4,'0,4 kg pro Woche']]]};
// Mifflin-St Jeor; 7700 kcal je kg ist eine Faustregel.
export function calc(p){
 const bmr=10*p.weight+6.25*p.height-5*p.age+(p.sex==='m'?5:-161);
 const raw=bmr*p.pal+p.rate*7700/7,kcal=p.manual||Math.round(Math.max(raw,bmr)/10)*10;
 return{bmr:Math.round(bmr),tdee:Math.round(bmr*p.pal),kcal,limited:!p.manual&&raw<bmr,protein:kcal*.2/4,carbs:kcal*.5/4,fat:kcal*.3/9};
}
export function goalFrom(data){
 const p=data.settings.find(s=>s.id==='profile');if(!p)return null;
 const last=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1);
 return{...calc({...p,weight:last?.weight??p.weight}),show:p.show};
}
const num=v=>Number(String(v).replace(',','.'));
export async function form(el){
 const p=(await db.readAll()).settings.find(s=>s.id==='profile')??{sex:'w',pal:1.375,mode:'halten',rate:0,show:true};
 const opt=(v,t,c)=>`<option value="${v}"${String(v)===String(c)?' selected':''}>${t}</option>`;
 const inp=(n,t)=>`<label class="row"><span>${t}</span><input name="${n}" inputmode="decimal" value="${String(p[n]??'').replace('.',',')}"></label>`;
 const sel=(n,t,o)=>`<label class="row"><span>${t}</span><select name="${n}">${o}</select></label>`;
 el.innerHTML=`<p><a href="#einstellungen">‹ Einstellungen</a></p><h1>Profil und Ziel</h1><form novalidate>
 ${sel('sex','Geschlecht (für die Formel)',opt('w','weiblich',p.sex)+opt('m','männlich',p.sex))}${inp('age','Alter')}${inp('height','Größe in cm')}${inp('weight','Gewicht in kg')}
 ${sel('pal','Aktivität',PAL.map(([v,t])=>opt(v,t,p.pal)).join(''))}${sel('mode','Ziel',Object.entries(MODES).map(([k,[t]])=>opt(k,t,p.mode)).join(''))}${sel('rate','Tempo','')}${inp('goalWeight','Zielgewicht in kg (optional)')}${inp('manual','Eigenes kcal-Ziel (optional)')}
 <label class="row"><span>Ziel im Tagebuch anzeigen</span><input type="checkbox" name="show"${p.show?' checked':''}></label>
 <p class="muted">Schätzung, die um einige hundert kcal abweichen kann. Nicht geeignet unter 18 Jahren, in Schwangerschaft oder Stillzeit und bei (früherer) Essstörung: Dann bitte ärztlich beraten lassen.</p>
 <label class="row"><span>Nichts davon trifft auf mich zu</span><input type="checkbox" name="ok"${p.id?' checked':''}></label><p id="out" role="status"></p><button>Speichern</button></form>`;
 const f=el.querySelector('form'),x=f.elements,out=t=>el.querySelector('#out').textContent=t;
 const rates=()=>{x.rate.innerHTML=MODES[x.mode.value][1].map(([v,t])=>opt(v,t||'–',p.rate)).join('')};
 rates();x.mode.onchange=rates;
 f.onsubmit=async e=>{
  e.preventDefault();
  const r={id:'profile',sex:x.sex.value,age:num(x.age.value),height:num(x.height.value),weight:num(x.weight.value),pal:num(x.pal.value),mode:x.mode.value,rate:num(x.rate.value),goalWeight:num(x.goalWeight.value)||null,manual:num(x.manual.value)||null,show:x.show.checked};
  if(!x.ok.checked)return out('Der Rechner steht nur zur Verfügung, wenn keiner der genannten Punkte zutrifft.');
  if(!(r.age>=18&&r.age<=100&&r.height>=120&&r.height<=230&&r.weight>=35&&r.weight<=300))return out('Bitte Alter (ab 18), Größe und Gewicht prüfen.');
  if(r.goalWeight&&r.goalWeight/(r.height/100)**2<18.5)return out('Dieses Zielgewicht läge im Untergewicht. Bitte höher wählen.');
  if(r.mode==='abnehmen'&&r.weight/(r.height/100)**2<18.5)return out('Bei Untergewicht schlägt die App kein Abnehmen vor.');
  const c=calc(r);
  if(r.manual&&r.manual<Math.max(1200,c.bmr))return out(`Das eigene Ziel sollte nicht unter deinem Grundumsatz (${c.bmr} kcal) und 1200 kcal liegen.`);
  try{await db.put('settings',r)}catch(e){return out('Speichern fehlgeschlagen: '+e.message)}
  out(`Gespeichert. Grundumsatz ${c.bmr}, Verbrauch ${c.tdee}, Tagesziel ${c.kcal} kcal.`+(c.limited?' Auf den Grundumsatz begrenzt, das Tempo wird langsamer sein.':''));
 };
}
