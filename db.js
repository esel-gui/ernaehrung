export const STORES=['foods','recipes','meals','dayNotes','settings'];
// Schemaänderungen: Funktion anhängen, bestehende nie ändern.
const MIGRATIONS=[db=>STORES.forEach(s=>db.createObjectStore(s,{keyPath:'id'}))];
export const SCHEMA=MIGRATIONS.length;
let dbp;
function open(){
 return dbp??=new Promise((ok,no)=>{
  const r=indexedDB.open('ernaehrung-db',SCHEMA);
  r.onupgradeneeded=e=>MIGRATIONS.slice(e.oldVersion).forEach(m=>m(r.result,r.transaction));
  r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbp=null};ok(r.result)};
  r.onerror=()=>{dbp=null;no(r.error)};
 });
}
async function run(mode,fn){
 const db=await open();
 return new Promise((ok,no)=>{
  const t=db.transaction(STORES,mode);let out;
  t.oncomplete=()=>ok(out?.());t.onabort=()=>no(t.error??new Error('Vorgang abgebrochen'));
  try{out=fn(t)}catch(e){t.abort();no(e)}
 });
}
export const put=(s,v)=>run('readwrite',t=>{t.objectStore(s).put(v)});
export const remove=(s,id)=>run('readwrite',t=>{t.objectStore(s).delete(id)});
export const readAll=()=>run('readonly',t=>{
 const q=STORES.map(s=>[s,t.objectStore(s).getAll()]);
 return()=>Object.fromEntries(q.map(([s,r])=>[s,r.result]));
});
// Alles in einer Transaktion: bei einem Fehler bleibt der alte Stand erhalten.
export const replaceAll=data=>run('readwrite',t=>STORES.forEach(s=>{
 const o=t.objectStore(s);o.clear();data[s].forEach(v=>o.put(v));
}));
