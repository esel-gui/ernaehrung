// Gezeichnete Symbole (24×24) und Ranglisten-Abzeichen
const bowl='M3 11h18a9 8 0 01-18 0zM9 7q-2-2 0-4M14 7q-2-2 0-4';
const apple='M12 8c6-4 10 2 7 8s-5 5-7 4c-2 1-4 2-7-4S6 4 12 8zM12 8q0-4 3-5';
const fish='M3 12q7-9 15 0q-8 9-15 0zM18 12l4-4v8zM7 11h.01';
const leaf='M5 19C5 9 11 5 19 5c0 8-4 14-14 14zM5 19l8-8';
export const ICONS={bowl,apple,fish,leaf,
 diary:'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 14h6',book:'M12 6q-4-3-8-1v13q4-2 8 1q4-3 8-1V5q-4-2-8 1zM12 6v13',trend:'M4 20h16M7 16v-4M12 16V7M17 16v-7',
 gear:'M12 15a3 3 0 100-6a3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
 copy:'M9 9h11v11H9zM5 15H4V4h11v1',trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',check:'M5 13l4 4 10-10',
 clock:'M12 21a9 9 0 100-18a9 9 0 000 18zM12 7v5l3 2',star:'M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z',
 bolt:'M13 2L4 14h7l-1 8 9-12h-7z',plus:'M12 5v14M5 12h14',globe:'M12 21a9 9 0 100-18a9 9 0 000 18zM3 12h18M12 3q-8 9 0 18q8-9 0-18',
 pen:'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',dots:'M5 12h.01M12 12h.01M19 12h.01',phone:'M7 3h10v18H7zM11 18h2',
 sunrise:'M3 18h18M7 18a5 5 0 0110 0M12 7V4M5 10l2 2M19 10l-2 2',sun:'M12 16a4 4 0 100-8a4 4 0 000 8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',moon:'M20 15A9 9 0 019 4a8 8 0 1011 11z',
 walk:'M13 4h.01M12 8l-3 3v3M12 8l2 4 3 1M12 8v7l3 5M11 15l-3 5',hike:'M11 4h.01M10 8l-2 3v3M10 8l3 4 3 1M10 8v7l3 5M9 15l-3 5M19 9v12',
 run:'M15 4h.01M13 7l-4 3 3 3-2 6M13 7l3 4h4M12 13l4 2 1 5M10 16H5',bike:'M6 20a4 4 0 100-8a4 4 0 000 8zM18 20a4 4 0 100-8a4 4 0 000 8zM6 16l4-7h6l2 7M10 9l3 7M9 6h3',
 swim:'M2 17q3-3 5 0t5 0t5 0t5 0M17 7h.01M5 13l5-5 3 5',gym:'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',yoga:'M12 4h.01M12 7v7M4 10l8 1 8-1M5 20l7-6 7 6z',
 bread:'M4 11a4 4 0 014-6h8a4 4 0 014 6v8H4zM9 9v3M14 9v3',
 wheat:'M12 21V8M12 12q-5 0-5-5q5 0 5 5q5 0 5-5q-5 0-5 5M12 17q-5 0-5-5q5 0 5 5q5 0 5-5q-5 0-5 5',
 cake:'M4 20v-8h16v8zM4 15q4 3 8 0t8 0M12 12V8M12 5h.01',
 pasta:'M3 13h18a9 7 0 01-18 0zM5 13q1-7 7-6t7 6M9 13q0-4 4-3t3 3',
 beans:'M9 4c6 0 3 7 0 8s-5-1-5-4s2-4 5-4zM15 12c6 0 3 7 0 8s-5-1-5-4s2-4 5-4z',
 potato:'M8 5c6-3 13 2 12 8s-8 9-13 6S2 8 8 5zM9 10h.01M14 9h.01M13 15h.01',
 milk:'M8 3h8l1 6v12H7V9zM7 13h10',cup:'M6 8h12l-2 13H8zM9 8l3-6h3',
 wine:'M7 3h10q0 9-5 9T7 3zM12 12v9M8 21h8',oil:'M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z',
 spice:'M8 9h8l1 12H7zM9 9V4h6v5M11 6h.01M13 6h.01',candy:'M8 8h8v8H8zM8 10L3 7v10l5-3M16 10l5-3v10l-5-3',
 meat:'M14 4a6 6 0 010 12c-3 0-3 4-6 4s-5-3-4-6s4-3 4-6s3-4 6-4zM14 10h.01',
 poultry:'M15 4a5 5 0 011 10l-5 1-3 3a2 2 0 11-3-3l3-3 1-5a5 5 0 016-3z',
 sausage:'M5 15q9 2 12-10a2 2 0 014 1q-3 16-17 13a2 2 0 011-4z',
 plate:'M12 21a9 9 0 100-18a9 9 0 000 18zM12 16a4 4 0 100-8a4 4 0 000 8z',
 more:'M5 12h.01M12 12h.01M19 12h.01',scan:'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M17 9v6',
 user:'M12 12a4 4 0 100-8a4 4 0 000 8zM4 21q1-7 8-7t8 7',save:'M12 3v12M8 11l4 4 4-4M5 20h14',
 shield:'M12 3l8 3v6q-1 7-8 9q-7-2-8-9V6z',info:'M12 21a9 9 0 100-18a9 9 0 000 18zM12 11v5M12 8h.01'};
export const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const C=[['#f2c24b','#8f6200','#4a3200'],['#dfe2e6','#6d737c','#2c3036'],['#dd9a6a','#8a4a22','#3d1d08'],['#efe4d6','#8a7a6a','#3a302a']];
const num=(r,y,c)=>`<text x="24" y="${y}" dominant-baseline="central" text-anchor="middle" font-size="14" font-weight="700" fill="${c}">${r}</text>`;
const wrap=(r,k,b)=>`<svg class="medal" viewBox="0 0 48 48" role="img" aria-label="${k} für Platz ${r}">${b}</svg>`;
export function medal(r){
 const [f,e,t]=C[Math.min(r,4)-1],st=`fill="${f}" stroke="${e}" stroke-width="2.5" stroke-linejoin="round"`;
 const shape=r===1?`<path d="M24 13l5 4 6-1 2 6 6 4-3 5 1 7-6 2-4 6-7-2-7 2-4-6-6-2 1-7-3-5 6-4 2-6 6 1z" ${st}/>`:r===2?`<circle cx="24" cy="30" r="16" ${st}/><circle cx="24" cy="30" r="11" fill="none" stroke="${e}" stroke-dasharray="2 3"/>`:r===3?`<path d="M24 13l15 8.5v17L24 47 9 38.500v-17z" ${st}/>`:`<circle cx="24" cy="30" r="13" ${st}/>`;
 return wrap(r,'Medaille',(r<4?'<path d="M11 2h9l6 15h-9zM37 2h-9l-6 15h9z" fill="var(--accent)"/>':'')+shape+num(r,30,t));
}
export function trophy(r){
 const [f,e,t]=C[Math.min(r,4)-1],st=`fill="${f}" stroke="${e}" stroke-width="2.5" stroke-linejoin="round"`,h=d=>`<path d="${d}" fill="none" stroke="${e}" stroke-width="2.5"/>`;
 const body=r===1?h('M12 13H5q0 12 11 13M36 13h7q0 12-11 13')+`<path d="M12 9h24v11a12 12 0 01-24 0z" ${st}/><path d="M24 1l2 3.500 4 .500-3 2.500h-6l-3-2.500 4-.500z" fill="${f}" stroke="${e}" stroke-width="1.500"/>`:r===2?h('M13 12H7v4q0 7 8 8M35 12h6v4q0 7-8 8')+`<path d="M13 8h22l-2 14q-2 9-9 9t-9-9z" ${st}/>`:r===3?`<path d="M10 10h28q0 21-14 21T10 10z" ${st}/>`:`<path d="M15 12h18v11q0 8-9 8t-9-8z" ${st}/>`;
 return wrap(r,'Pokal',body+`<path d="M21 31h6v7h-6zM14 38h20v7H14z" ${st}/>`+num(r,[20,18.5,19,21,21][r-1],t));
}
