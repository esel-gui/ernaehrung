// Persönliche Einstellungen: Name, Akzentfarbe, Animationen
import * as db from './db.js';
import {sheet} from './ui.js';
import {icon} from './icons.js';
import {goalFrom} from './goals.js';
const DEFAULT='#46684a';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const de=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
export let prefs={id:'prefs',name:'',accent:DEFAULT,motion:true};

const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>hex(rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*t));
const lum=h=>{const [r,g,b]=rgb(h).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
// Farbe so weit abdunkeln bzw. aufhellen, dass Schrift lesbar bleibt
const readable=(c,bg,to)=>{for(let t=0;t<=1;t+=.04){const x=mix(c,to,t);if(contrast(x,bg)>=4.6)return x}return to};
export const fromSlider=(h,s)=>{const l=.42,a=s/100*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))};return hex([f(0),f(8),f(4)])};
const toSlider=c=>{const [r,g,b]=rgb(c).map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2;
 const h=!d?0:M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[Math.round(h*60),d?Math.round(d/(1-Math.abs(2*l-1))*100):0]};
export function apply(){
 const c=/^#[0-9a-f]{6}$/i.test(prefs.accent)?prefs.accent:DEFAULT;
 const light=readable(c,'#f2e5d6','#000000'),dark=readable(c,'#38281f','#ffffff');
 let s=document.getElementById('accent');if(!s){s=document.createElement('style');s.id='accent';document.head.append(s)}
 s.textContent=`:root{--accent:${light};--on:#fff;--tint:${mix(c,'#fffaf3',.82)};--tint-text:${mix(light,'#000000',.3)}}@media(prefers-color-scheme:dark){:root{--accent:${dark};--on:#111010;--tint:${mix(c,'#1f1d1b',.72)};--tint-text:${mix(c,'#ffffff',.75)}}}`;
 document.documentElement.classList.toggle('still',prefs.motion===false);
}
export async function init(){
 try{const p=(await db.readAll()).settings.find(s=>s.id==='prefs');if(p)prefs={...prefs,...p}}catch{}
 apply();
}
const store=async patch=>{prefs={...prefs,...patch};apply();await db.put('settings',prefs)};
export const greeting=()=>{if(!prefs.name)return'';const h=new Date().getHours();return`${h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend'}, ${esc(prefs.name)}`};

function editMe(data,done){
 const p=data.settings.find(s=>s.id==='profile'),today=new Date().toLocaleDateString('sv');
 const last=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id)).at(-1)?.weight??p?.weight;
 const field=(n,t,v,mode)=>`<label class="field"><span>${t}</span><input name="${n}" value="${esc(v??'')}" inputmode="${mode}"></label>`;
 sheet('Mein Profil',`<form novalidate>${field('name','Name',prefs.name,'text')}${p?field('age','Alter',p.age,'numeric')+field('weight','Gewicht in kg',last?String(last).replace('.',','):'','decimal'):'<p class="muted">Alter und Gewicht kannst du eintragen, sobald das Kalorienziel eingerichtet ist.</p><p><a class="btn" href="#ziel" data-close>Kalorienziel einrichten</a></p>'}<p role="alert"></p><button class="primary">Speichern</button></form>`,d=>{
  d.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const x=e.target.elements,say=t=>d.querySelector('[role=alert]').textContent=t;
   try{
    if(p){
     const age=Number(x.age.value),weight=Number(x.weight.value.trim().replace(',','.'));
     if(!(Number.isInteger(age)&&age>=18&&age<=100))return say('Alter bitte zwischen 18 und 100.');
     if(!(weight>=35&&weight<=300))return say('Gewicht bitte zwischen 35 und 300 kg.');
     await db.put('settings',{...p,age,...(weight!==last?{weight}:{})});
     if(weight!==last)await db.put('dayNotes',{...data.dayNotes.find(n=>n.id===today),id:today,weight});
    }
    await store({name:x.name.value.trim().slice(0,40)});d.close();done();
   }catch(x){say('Speichern fehlgeschlagen: '+x.message)}
  };
 });
}
export async function mount(el){
 const data=await db.readAll(),p=data.settings.find(s=>s.id==='profile'),g=goalFrom(data);
 const weights=data.dayNotes.filter(n=>n.weight).sort((a,b)=>a.id.localeCompare(b.id));
 const now=weights.at(-1)?.weight??p?.weight,start=weights[0]?.weight??p?.weight,goal=p?.goalWeight;
 const done=goal&&now?(start===goal?(now===goal?1:0):Math.min(1,Math.max(0,(start-now)/(start-goal)))):0;
 const [h,s]=toSlider(prefs.accent);
 el.innerHTML=`<section class="card me"><div class="head"><span class="avatar">${prefs.name?esc([...prefs.name][0].toUpperCase()):icon('user')}</span><div class="grow"><h2>${esc(prefs.name)||'Mein Profil'}</h2><small>${g?g.kcal+' kcal Tagesziel':'Noch kein Kalorienziel'}</small></div><button type="button" class="round" id="editMe" aria-label="Profil bearbeiten">${icon('pen')}</button></div>
 ${now?`<div class="weightbar"><small>Mein Gewicht</small><b>${de(now)} kg</b>${goal?`<progress max="1" value="${done}" aria-label="Fortschritt zum Zielgewicht"></progress><small>Ziel ${de(goal)} kg</small>`:''}</div>`:''}</section>
 <section class="card"><div class="head"><span class="tile">${icon('star')}</span><div class="grow"><h2>Farbe</h2><small>Regler ziehen, gilt sofort</small></div><span class="swatch"></span></div>
 <label class="slide"><span>Farbton</span><input type="range" id="hue" min="0" max="359" value="${h}"></label><label class="slide"><span>Kräftigkeit</span><input type="range" id="sat" min="10" max="90" value="${s}"></label><button type="button" class="soft" id="reset">Standardfarbe</button></section>
 <section class="card"><label class="switchrow"><span><b>Animationen</b><small>Bewegungen in der App</small></span><input type="checkbox" class="switch" id="motion"${prefs.motion===false?'':' checked'}></label></section>`;
 const q=x=>el.querySelector(x),track=()=>q('#sat').style.setProperty('--to',fromSlider(+q('#hue').value,90));
 track();
 q('#editMe').onclick=()=>editMe(data,()=>mount(el));
 const live=()=>{prefs={...prefs,accent:fromSlider(+q('#hue').value,+q('#sat').value)};apply();track()};
 for(const id of['#hue','#sat']){q(id).oninput=live;q(id).onchange=()=>store({})}
 q('#reset').onclick=async()=>{await store({accent:DEFAULT});mount(el)};
 q('#motion').onchange=e=>store({motion:e.target.checked});
}
