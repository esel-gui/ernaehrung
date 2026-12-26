const FIXED={g:['g',1],kg:['g',1000],ml:['ml',1],l:['ml',1000]};
export const UNITS={g:'g',kg:'kg',ml:'ml',l:'l',piece:'Stück',portion:'Portion',tbsp:'EL',tsp:'TL'};
// Ergebnis in der Bezugseinheit des Lebensmittels (g oder ml), sonst null.
export function toBase(amount,unit,food){
 if(!Number.isFinite(amount)||amount<0)return null;
 let base,value;
 if(FIXED[unit]){[base]=FIXED[unit];value=amount*FIXED[unit][1]}
 else{const u=food.units?.[unit];if(!u||!(u.amount>0))return null;base=u.base;value=amount*u.amount}
 if(base===food.referenceUnit)return value;
 if(!(food.density>0))return null; // g je ml
 if(base==='ml'&&food.referenceUnit==='g')return value*food.density;
 if(base==='g'&&food.referenceUnit==='ml')return value/food.density;
 return null;
}
