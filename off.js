const BASE='https://world.openfoodfacts.org',APP='app_name=ernaehrung-privat&app_version=0.5';
const KEYS={'energy-kcal':'kcal','energy-kj':'kj',energy:'kj',proteins:'protein',carbohydrates:'carbs',sugars:'sugar',fat:'fat','saturated-fat':'satFat','monounsaturated-fat':'monoFat','polyunsaturated-fat':'polyFat',fiber:'fiber',salt:'salt',sodium:'sodium','vitamin-a':'vitA','vitamin-b1':'vitB1','vitamin-b2':'vitB2','vitamin-pp':'vitB3','pantothenic-acid':'vitB5','vitamin-b6':'vitB6',biotin:'vitB7',folates:'vitB9','vitamin-b9':'vitB9','vitamin-b12':'vitB12','vitamin-c':'vitC','vitamin-d':'vitD','vitamin-e':'vitE','vitamin-k':'vitK',calcium:'calcium',magnesium:'magnesium',potassium:'potassium',iron:'iron',zinc:'zinc',phosphorus:'phosphorus',selenium:'selenium',iodine:'iodine'};
const FACTOR={g:1,mg:1e-3,'µg':1e-6,'μg':1e-6,mcg:1e-6,kj:1,kcal:1};
export function toFood(p,code){
 const set=p.nutrition?.aggregated_set??{},nutrients={};
 for(const [from,to] of Object.entries(KEYS)){
  const n=set.nutrients?.[from],f=FACTOR[String(n?.unit).toLowerCase()],v=Number(n?.value);
  if(!n||n.value===''||n.value==null||!f||!(v>=0&&v<Infinity)||(to==='kj'&&String(n.unit).toLowerCase()!=='kj'))continue;
  nutrients[to]={value:v*f,...(n.source==='estimate'?{estimated:true}:{})};
 }
 const per=set.per??Object.values(set.nutrients??{})[0]?.source_per;
 const unit=String(per).includes('ml')?'ml':'g';
 const serving=Number(p.serving_quantity),sameUnit=(p.serving_quantity_unit??unit)===unit;
 return{name:(p.product_name_de||p.product_name||p.generic_name_de||'').trim(),brand:p.brands??'',barcode:code,category:'',
  referenceAmount:100,referenceUnit:unit,nutrients,units:serving>0&&sameUnit?{portion:{amount:serving,base:unit}}:{},
  ingredients:p.ingredients_text_de||p.ingredients_text||'',allergens:(p.allergens_tags??[]).map(a=>a.replace(/^\w+:/,'')),source:'off'};
}
async function get(url,retry=true){
 let r;
 try{r=await fetch(url,{signal:AbortSignal.timeout?.(20000)})}catch{throw new Error('Open Food Facts ist nicht erreichbar. Prüfe die Verbindung und versuche es in einer Minute erneut.')}
 if(r.status>=500&&retry){await new Promise(f=>setTimeout(f,2000));return get(url,false)}
 if(r.status===429)throw new Error('Zu viele Anfragen. Bitte eine Minute warten.');
 if(!r.ok&&r.status!==404)throw new Error(`Open Food Facts meldet Fehler ${r.status}. Bitte später erneut versuchen. Der Barcode-Scanner kann trotzdem funktionieren.`);
 return r.json();
}
export async function product(code){
 const d=await get(`${BASE}/api/v3.6/product/${code}.json?fields=product_name,product_name_de,generic_name_de,brands,nutrition,serving_quantity,serving_quantity_unit,ingredients_text,ingredients_text_de,allergens_tags&${APP}`);
 return d.product?toFood(d.product,code):null;
}
export async function search(q){
 const d=await get(`${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,product_name_de,brands&${APP}`);
 return(d.products??[]).filter(p=>/^\d{8,14}$/.test(p.code));
}
