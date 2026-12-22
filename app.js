'use strict';
const $=id=>document.getElementById(id), video=document.querySelector('video'), canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
let stream=null, generation=0, output='', detector=null, loading=null;
const lib='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
function status(s){$('status').textContent=s;}
async function engine(){if(typeof BarcodeDetector!=='undefined'){try{if((await BarcodeDetector.getSupportedFormats()).includes('qr_code')){detector=new BarcodeDetector({formats:['qr_code']});return;}}catch{}}if(window.jsQR)return;if(!loading)loading=new Promise((resolve,reject)=>{let s=document.createElement('script');s.src=lib;s.onload=()=>window.jsQR?resolve():reject(Error('QR okuyucu yüklenemedi'));s.onerror=()=>reject(Error('QR okuyucu ilk yüklemede internet gerektiriyor.'));document.head.append(s);}).catch(e=>{loading=null;throw e;});await loading;}
async function scan(source){if(detector){const codes=await detector.detect(source);return codes[0]?.rawValue||'';}const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height;if(!w||!h)return '';const scale=Math.min(1,1600/Math.max(w,h));canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);ctx.drawImage(source,0,0,canvas.width,canvas.height);const data=ctx.getImageData(0,0,canvas.width,canvas.height);return window.jsQR(data.data,data.width,data.height,{inversionAttempts:'attemptBoth'})?.data||'';}
function stop(){generation++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;$('preview').hidden=true;$('stop').hidden=true;$('camera').hidden=false;}
function row(parent,label,value){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value||'—';div.append(dt,dd);parent.append(div);}
function tile(label,value){const div=document.createElement('div'),s=document.createElement('small'),b=document.createElement('strong');div.className='tile';s.textContent=label;b.textContent=value||'—';div.append(s,b);$('hero').append(div);}
function formatDate(v){return /^\d{12}$/.test(v)?`${v.slice(6,8)}.${v.slice(4,6)}.${v.slice(0,4)} ${v.slice(8,10)}:${v.slice(10,12)}`:v;}
function show(raw){
 stop(); raw=String(raw).trim(); const a=raw.split(/\x1d|␝|<GS>|\[GS\]/i);
 for(const id of ['hero','details','extra'])$(id).replaceChildren();
 $('raw').textContent=raw.replace(/\x1d/g,'\n'); output='AG QR — Dijital üretim fişi\n';
 const valid=a[0]==='E1'&&a.length===17;
 $('technical').hidden=!valid;
 if(valid){
 const [amount,total]=a[4].split('/');
 const unit=v=>v?v+' m³':'—';
 const density=a[8]==='N'?'Normal beton (N)':a[8];
 tile('Araç miktarı',unit(amount)); tile('Beton sınıfı',a[5]);
 output+=`Araç miktarı: ${unit(amount)}\nBeton sınıfı: ${a[5]}\n`;
 const fields=[['İrsaliye numarası',a[1]],['Vergi numarası',a[2]],['Sevk tarihi ve saati',formatDate(a[3])],['Araç plakası',a[12]],['Aracın günlük toplamı',unit(total)]];
 const tech=[['7/28 gün dayanım oranı',a[6]],['Kıvam sınıfı',a[7]],['Yoğunluk sınıfı',density],['Klorür sınıfı',a[9]],['DMax',a[10]?a[10]+' mm':''],['Su/çimento oranı',a[11]],['Çimento tipi',a[13]],['Kimyasal katkı',a[14]],['Mineral katkı',a[15]],['Lif',a[16]]];
 for(const [parent,items] of [['details',fields],['extra',tech]])for(const [l,v] of items){row($(parent),l,v);output+=`${l}: ${v||'—'}\n`;}
 output+='Format: E1\n'; status('E1 karekod okundu.');
 }else{row($('details'),'Karekod içeriği',raw);output=raw;status('Karekod okundu; beton veri formatı tanınmadı.');}
 $('result').hidden=false;$('result').scrollIntoView({behavior:'smooth'});
}
$('camera').onclick=async()=>{stop();const token=generation;try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Kamera için HTTPS veya localhost gerekir.');status('Kamera hazırlanıyor…');await engine();if(token!==generation)return;const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(token!==generation){s.getTracks().forEach(t=>t.stop());return;}stream=s;video.srcObject=s;$('preview').hidden=false;$('stop').hidden=false;$('camera').hidden=true;await video.play();status('Karekod bekleniyor…');while(token===generation){const text=await scan(video);if(token!==generation)return;if(text){show(text);return;}await new Promise(r=>setTimeout(r,180));}}catch(e){if(token===generation){stop();status(e.message||'Kamera açılamadı.');}}};
$('stop').onclick=()=>{stop();status('Kamera kapatıldı.');};$('photo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;stop();const token=generation;const url=URL.createObjectURL(f);try{await engine();const im=new Image();im.src=url;await im.decode();const t=await scan(im);if(token!==generation)return;if(t)show(t);else status('Karekod bulunamadı. Daha net bir resim deneyin.');}catch(e){if(token===generation)status(e.message);}finally{URL.revokeObjectURL(url);}};
$('parse').onclick=()=>{if($('manual').value.trim())show($('manual').value);};$('demo').onclick=()=>show(['E1','ORNEK20260001','0000000000','202612221040','4/4','C30','0,69','S3','N','0,4','22,4','1,6000','00ABC000','CEM I 42.5 R','AKIŞKANLAŞTIRICI','Yok','Yok'].join('\x1d'));$('reset').onclick=()=>{stop();$('result').hidden=true;status('Yeni karekod okutabilirsiniz.');window.scrollTo({top:0,behavior:'smooth'});};$('share').onclick=async()=>{try{if(navigator.share)await navigator.share({title:'AG QR',text:output});else if(navigator.clipboard)await navigator.clipboard.writeText(output);else throw Error('Paylaşma desteklenmiyor.');status('İşlem tamamlandı.');}catch(e){if(e.name!=='AbortError')status(e.message);}};window.addEventListener('pagehide',stop);
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>engine()).catch(()=>{});
