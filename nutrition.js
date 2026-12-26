import {toBase} from './units.js';
export const KJ_PER_KCAL=4.184;
// food.nutrients: {schlüssel:{value,estimated?}}, je referenceAmount. Fehlt ein Schlüssel, ist der Wert unbekannt.
export function withEnergy(n){
 const out={...n};
 if(out.kcal&&!out.kj)out.kj={...out.kcal,value:out.kcal.value*KJ_PER_KCAL,calculated:true};
 if(out.kj&&!out.kcal)out.kcal={...out.kj,value:out.kj.value/KJ_PER_KCAL,calculated:true};
 return out;
}
export function scale(food,amount,unit){
 const base=toBase(amount,unit,food);
 if(base===null||!(food.referenceAmount>0))return null;
 return Object.fromEntries(Object.entries(withEnergy(food.nutrients)).map(([k,v])=>[k,{...v,value:v.value*base/food.referenceAmount}]));
}
// Jeder Eintrag ist ein Ergebnis von scale() oder null (nicht berechenbar).
export function sum(items){
 const keys=new Set(items.flatMap(i=>Object.keys(i??{})));
 return Object.fromEntries([...keys].map(k=>{
  const known=items.filter(i=>i?.[k]).map(i=>i[k]);
  return[k,{value:known.reduce((a,v)=>a+v.value,0),estimated:known.filter(v=>v.estimated).length,missing:items.length-known.length+known.filter(v=>v.partial).length}];
 }));
}
