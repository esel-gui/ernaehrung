import {STORES,SCHEMA} from './db.js';
import {UNITS} from './units.js';
export const create=(data,appVersion)=>({app:'ernaehrung',format:1,schema:SCHEMA,appVersion,exportedAt:new Date().toISOString(),data});
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string',num=v=>Number.isFinite(v)&&v>=0;
const opt=(v,test)=>v===undefined||v===null||test(v);
const arr=(v,test)=>Array.isArray(v)&&v.every(test);
const unit=u=>Object.hasOwn(UNITS,u);
const dayNote=r=>opt(r.weight,num)&&opt(r.water,num)&&opt(r.text,str)&&opt(r.activities,v=>arr(v,a=>obj(a)&&str(a.id)&&str(a.name)&&num(a.kcal)&&opt(a.minutes,num)));
const setting=r=>{
 if(r.id==='prefs')return opt(r.name,str)&&opt(r.accent,v=>/^#[0-9a-f]{6}$/i.test(v))&&opt(r.motion,v=>typeof v==='boolean')&&opt(r.theme,v=>['auto','light','dark'].includes(v));
 if(r.id==='profile')return['age','height','weight','pal'].every(k=>num(r[k]))&&Number.isFinite(r.rate)&&opt(r.goalWeight,num)&&opt(r.manual,num)&&opt(r.macros,v=>v.length===3&&arr(v,num));
 if(r.id==='meals')return arr(r.list,str)&&r.list.length>0;
 if(r.id==='favorites'||r.id==='trends')return arr(r.ids,str);
 if(r.id==='suggestionImages')return obj(r.images)&&Object.values(r.images).every(str);
 return true;
};
export function parse(text){
 let b;try{b=JSON.parse(text)}catch{throw new Error('Die Datei ist kein gültiges JSON.')}
 if(!obj(b)||b.app!=='ernaehrung'||b.format!==1||!obj(b.data))throw new Error('Das ist keine Backup-Datei dieser App.');
 if(!(b.schema<=SCHEMA))throw new Error('Das Backup stammt aus einer neueren Version. Bitte zuerst die App aktualisieren.');
 for(const s of STORES){
  const list=b.data[s],ids=new Set();
  if(!Array.isArray(list))throw new Error(`Bereich „${s}“ fehlt.`);
  for(const r of list){
   if(!obj(r)||typeof r.id!=='string'||!r.id||ids.has(r.id))throw new Error(`Ungültiger oder doppelter Eintrag in „${s}“.`);
   ids.add(r.id);
   if(s==='foods'&&!(typeof r.name==='string'&&['g','ml'].includes(r.referenceUnit)&&r.referenceAmount>0&&obj(r.nutrients)&&Object.values(r.nutrients).every(n=>obj(n)&&Number.isFinite(n.value)&&n.value>=0)))
    throw new Error('Ein Lebensmittel hat ungültige Angaben.');
   if(s==='recipes'&&!(typeof r.name==='string'&&r.portions>0&&(!r.image||/^data:image\/jpeg;base64,/.test(r.image))&&Array.isArray(r.ingredients)&&r.ingredients.every(i=>obj(i)&&i.amount>0&&unit(i.unit)&&obj(i.snap)&&obj(i.snap.nutrients))))
    throw new Error('Ein Rezept hat ungültige Angaben.');
   if(s==='meals'&&!(typeof r.date==='string'&&typeof r.category==='string'&&Array.isArray(r.items)&&r.items.every(i=>obj(i)&&typeof i.nameSnapshot==='string'&&typeof i.createdAt==='string'&&i.amount>0&&unit(i.unit)&&obj(i.snap)&&obj(i.snap.nutrients))))
    throw new Error('Eine Mahlzeit hat ungültige Angaben.');
   if(s==='dayNotes'&&!dayNote(r))throw new Error('Ein Tageseintrag hat ungültige Angaben.');
   if(s==='settings'&&!setting(r))throw new Error('Eine Einstellung hat ungültige Angaben.');
  }
 }
 return b;
}
