import {STORES,SCHEMA} from './db.js';
export const create=(data,appVersion)=>({app:'ernaehrung',format:1,schema:SCHEMA,appVersion,exportedAt:new Date().toISOString(),data});
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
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
   if(s==='recipes'&&!(typeof r.name==='string'&&r.portions>0&&(!r.image||/^data:image\/jpeg;base64,/.test(r.image))&&Array.isArray(r.ingredients)&&r.ingredients.every(i=>obj(i)&&i.amount>0&&obj(i.snap)&&obj(i.snap.nutrients))))
    throw new Error('Ein Rezept hat ungültige Angaben.');
   if(s==='meals'&&!(typeof r.date==='string'&&typeof r.category==='string'&&Array.isArray(r.items)&&r.items.every(i=>obj(i)&&typeof i.nameSnapshot==='string'&&typeof i.createdAt==='string'&&i.amount>0&&obj(i.snap)&&obj(i.snap.nutrients))))
    throw new Error('Eine Mahlzeit hat ungültige Angaben.');
  }
 }
 return b;
}
