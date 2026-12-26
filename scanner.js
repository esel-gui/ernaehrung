let lib;
function load(){
 return lib??=new Promise((ok,no)=>{
  const s=document.createElement('script');s.src='zxing-reader.js';
  s.onload=()=>{ZXingWASM.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?p:pre+p}});ok()};
  s.onerror=()=>{lib=null;s.remove();no(new Error('Scanner konnte nicht geladen werden.'))};
  document.head.append(s);
 });
}
let stream,run=0;
export function stop(){run++;stream?.getTracks().forEach(t=>t.stop());stream=null}
export async function start(video,found){
 stop();const me=run;
 await load();
 const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}}});
 if(me!==run){s.getTracks().forEach(t=>t.stop());return}
 stream=s;video.srcObject=s;await video.play();
 const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
 while(me===run){
  const w=video.videoWidth,h=video.videoHeight;
  if(w){ // nur der Zielrahmen wird ausgewertet
   c.width=Math.round(w*.8);c.height=Math.round(h*.4);x.drawImage(video,w*.1,h*.3,c.width,c.height,0,0,c.width,c.height);
   const [r]=await ZXingWASM.readBarcodes(x.getImageData(0,0,c.width,c.height),{formats:['EAN13','EAN8','UPCA','UPCE'],tryHarder:true});
   if(me!==run)return;
   if(r){stop();found(r.text);return}
  }
  await new Promise(f=>setTimeout(f,100));
 }
}
