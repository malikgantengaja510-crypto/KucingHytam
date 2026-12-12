const MAXIN=50*1024*1024,LIMIT=3.9*1024*1024,VIDMAX=4.3*1024*1024,VIDBIG=100*1024*1024,SCMAX=100*1024*1024;
// Foto Story Clean: dikirim apa adanya bila sudah muat (<= LIMIT) dan formatnya JPG/PNG/WebP. Kalau lebih besar atau formatnya lain
// (mis. HEIC dari iPhone), dikecilkan jadi JPEG: sisi panjang maks 4096 px, kualitas turun bertahap sampai muat.
async function prepare(file){
 if(/^image\/(jpeg|png|webp)$/.test(file.type)&&file.size<=LIMIT)return file;
 let bm;
 try{bm=await createImageBitmap(file,{imageOrientation:'from-image'})}
 catch(e){try{bm=await createImageBitmap(file)}catch(e2){throw new Error('Foto tidak bisa dibaca di browser ini. Simpan sebagai JPG atau PNG lalu coba lagi.')}}
 let k=Math.min(1,4096/Math.max(bm.width,bm.height));
 try{
  for(let t=0;t<8;t++){
   const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));
   const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.drawImage(bm,0,0,c.width,c.height);
   for(const q of [.95,.9,.85,.78,.7]){const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',q));if(b&&b.size<=LIMIT)return b}
   k*=.85}
 }finally{if(bm.close)bm.close()}
 throw new Error('Foto terlalu besar untuk diperkecil. Coba foto lain.')}
async function upload(blob,code){
 // Diulang sampai 3x bila koneksi putus atau server error sesaat (5xx). Kesalahan lain (413, 415, 429, 401) langsung dikembalikan.
 let last={ok:false,error:'Tidak bisa terhubung ke server. Periksa sinyal lalu coba lagi.'};
 for(let i=0;i<3;i++){
  if(i)await new Promise(r=>setTimeout(r,900*i));
  try{const r=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-access-code':code||''},body:blob});
   const j=await r.json().catch(()=>({ok:false,error:'Respons server tidak valid.'}));j.code=r.status;
   if(j.ok||r.status<500)return j;last=j}
  catch(e){}}
 return last}

// Video besar (> 4 MB, sampai 100 MB): token dari server, lalu unggah langsung ke penyimpanan tanpa lewat fungsi.
// Setiap langkah punya batas waktu dan pengawas "macet", jadi tidak bisa diam di 0% tanpa akhir. ost(teks) opsional untuk status.
const tmo=(p,ms,msg)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error(msg||'timeout')),ms)})]).finally(()=>clearTimeout(t))};
async function tokenFetch(type,size,code){
 let last=null;
 for(let i=0;i<2;i++){
  const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),20000);
  try{const r=await fetch('/api/upload?a=token',{method:'POST',signal:ac.signal,headers:{'Content-Type':'application/json','x-access-code':code||''},body:JSON.stringify({type,size})});
   const t=await r.json().catch(()=>({ok:false,error:'Respons server tidak valid.'}));t.code=r.status;
   if(t.ok||r.status<500)return t;last=t}
  catch(e){last={ok:false,error:'Server tidak merespons. Periksa sinyal lalu coba lagi.'}}
  finally{clearTimeout(tm)}}
 return last||{ok:false,error:'Tidak bisa terhubung ke server.'}}
// PUT dengan XHR: progres nyata + dibatalkan bila 45 detik tanpa kemajuan.
function xhrPut(url,blob,heads,onp,parse){
 return new Promise(ok=>{const x=new XMLHttpRequest();x.open('PUT',url);for(const k in heads)x.setRequestHeader(k,heads[k]);
  let last=Date.now(),dead=false;const wd=setInterval(()=>{if(Date.now()-last>45000){dead=true;x.abort()}},3000);
  const end=v=>{clearInterval(wd);ok(v)};
  x.upload.onprogress=e=>{last=Date.now();if(e.lengthComputable&&onp)onp(Math.min(99,Math.round(e.loaded/e.total*100)))};
  x.onload=()=>{let j=null;if(parse){try{j=JSON.parse(x.responseText)}catch(e){}}end({ok:x.status>=200&&x.status<300&&(!parse||!!(j&&j.url)),status:x.status,j,t:x.responseText})};
  x.onerror=()=>end({ok:false,status:0});x.onabort=()=>end({ok:false,status:0,stall:dead});x.ontimeout=()=>end({ok:false,status:0});x.timeout=30*60e3;x.send(blob)})}
async function uploadVideoBig(blob,code,onp,ost){
 const type=blob.type||'video/mp4',say=t=>{try{ost&&ost(t)}catch(e){}};
 say('Menghubungi server...');
 const t=await tokenFetch(type,blob.size,code);
 if(!t.ok)return t;
 say('Mengunggah. Tetap di halaman ini sampai selesai.');
 if(t.provider==='supabase'){
  const r=await xhrPut(t.uploadUrl,blob,{'Content-Type':type,'x-upsert':'false'},onp,false);
  if(!r.ok){const why=r.status===413?'Supabase menolak ukuran file ini (batas ukuran file di Supabase lebih kecil dari file kamu). Naikkan "file size limit" di pengaturan Storage Supabase.':r.stall?'Koneksi macet, tidak ada kemajuan selama 45 detik. Coba lagi dengan Wi-Fi.':'Unggahan video gagal ('+(r.status||'jaringan')+'). Coba lagi.';return{ok:false,error:why}}
  return{ok:true,url:t.publicUrl}}
 // Jalur utama: PUT langsung dengan XHR (progres per byte, tanpa SDK dari CDN). Header suffix harus sama dengan token (tanpa suffix acak).
 const put=(ver,ow)=>xhrPut('https://vercel.com/api/blob/?pathname='+encodeURIComponent(t.pathname),blob,Object.assign({'authorization':'Bearer '+t.clientToken,'x-api-version':ver,'x-content-type':type,'x-add-random-suffix':'0'},ow?{'x-allow-overwrite':'1'}:{}),onp,true);
 let r=await put('7',false);
 if(!r.ok&&!r.stall&&r.status===400){if(onp)onp(0);r=await put('12',true)}
 if(r.ok)return{ok:true,url:r.j.url};
 if(r.stall)return{ok:false,error:'Koneksi macet, tidak ada kemajuan selama 45 detik. Coba lagi dengan Wi-Fi atau sinyal yang lebih kuat.'};
 let err='http '+(r.status||'jaringan')+(r.t?' '+String(r.t).replace(/\s+/g,' ').slice(0,90):'');
 // Cadangan: SDK Vercel Blob (multipart). Progres baru muncul per potongan, jadi batas macetnya longgar (3 menit).
 try{
  say('Mencoba jalur cadangan...');if(onp)onp(0);
  const sdk=await tmo(window.__mtBlob||(window.__mtBlob=import('https://cdn.jsdelivr.net/npm/@vercel/blob@1/+esm')),12000,'sdk lambat');
  const ac=new AbortController();let seen=Date.now();const wd=setInterval(()=>{if(Date.now()-seen>180000)ac.abort()},3000);
  try{const up=await new Promise((ok,no)=>{
    ac.signal.addEventListener('abort',()=>no(new Error('macet 3 menit')));
    sdk.put(t.pathname,blob,{access:'public',token:t.clientToken,contentType:type,addRandomSuffix:false,allowOverwrite:true,multipart:true,abortSignal:ac.signal,onUploadProgress:e=>{seen=Date.now();if(onp&&e&&typeof e.percentage==='number')onp(Math.min(99,Math.round(e.percentage)))}}).then(ok,no)});
   if(up&&up.url)return{ok:true,url:up.url}}
  finally{clearInterval(wd)}
 }catch(e){err+=' | '+String((e&&e.message)||e||'').slice(0,60);window.__mtBlob=null}
 return{ok:false,error:'Unggahan video gagal ('+err+'). Coba lagi.'}}
// Video besar per bagian 4 MB lewat server kita sendiri (satu domain, tanpa SDK atau CDN luar). Tiap bagian diulang otomatis bila koneksi putus,
// jadi sinyal yang naik-turun tidak membuat seluruh unggahan gagal. Dipakai Story Clean; bot menyambung bagian-bagiannya.
function xhrPart(url,body,heads,onb,ctl){
 return new Promise(ok=>{
  if(ctl&&ctl.stop)return ok({ok:false,status:0,error:'Dibatalkan.',cancelled:true,fatal:true});
  const x=new XMLHttpRequest();x.open('POST',url);for(const k in heads)x.setRequestHeader(k,heads[k]);
  if(ctl&&ctl.xhrs)ctl.xhrs.add(x);
  let last=Date.now(),dead=false;const wd=setInterval(()=>{if(Date.now()-last>40000){dead=true;x.abort()}},3000);
  const end=v=>{clearInterval(wd);if(ctl&&ctl.xhrs)ctl.xhrs.delete(x);ok(v)};
  x.upload.onprogress=e=>{last=Date.now();if(onb)onb(e.loaded)};
  x.onload=()=>{let j=null;try{j=JSON.parse(x.responseText)}catch(e){}
   if(x.status>=200&&x.status<300&&j&&j.ok&&j.url)return end({ok:true,url:j.url});
   end({ok:false,status:x.status,error:(j&&j.error)||'Respons server tidak valid ('+x.status+').',fatal:[400,401,403,413,415].includes(x.status)})};
  x.onerror=()=>end({ok:false,status:0,error:'Koneksi terputus.'});
  x.onabort=()=>{const c=!!(ctl&&ctl.stop);end({ok:false,status:0,cancelled:c,fatal:c,error:c?'Dibatalkan.':dead?'Koneksi macet 40 detik.':'Dibatalkan.'})};
  x.ontimeout=x.onerror;x.timeout=5*60e3;x.send(body)})}
// opt.have: alamat bagian yang sudah terunggah sebelumnya (melanjutkan, tidak mengulang dari awal). opt.ctl={stop,xhrs}: tombol Batal.
// Kegagalan mengembalikan urls (sebagian), supaya pemanggil bisa menyimpannya dan menyambung lagi.
async function uploadParts(blob,code,onp,ost,opt){
 opt=opt||{};const ctl=opt.ctl,CH=4*1024*1024,total=blob.size,n=Math.ceil(total/CH),urls=new Array(n),got=new Array(n).fill(0),say=t=>{try{ost&&ost(t)}catch(e){}};
 if(n<1||n>60)return{ok:false,error:'Ukuran video tidak valid.'};
 const sz=i=>Math.min(total,(i+1)*CH)-i*CH,have=Array.isArray(opt.have)&&opt.have.length===n?opt.have:null;
 if(have)for(let i=0;i<n;i++)if(have[i]){urls[i]=have[i];got[i]=sz(i)}
 const rep=()=>{if(onp)onp(Math.min(99,Math.round(got.reduce((a,b)=>a+b,0)/total*100)))};
 let next=0,fail=null;
 const one=async i=>{
  if(urls[i])return;
  const part=blob.slice(i*CH,Math.min(total,(i+1)*CH));let why='',st=0,cx=false;
  for(let a=0;a<6&&!fail;a++){
   if(a){say('Sinyal tidak stabil, mengulang bagian '+(i+1)+' dari '+n+'...');await new Promise(r=>setTimeout(r,Math.min(10000,1000*2**(a-1))))}
   got[i]=0;
   const r=await xhrPart('/api/upload?part=1&i='+i+'&n='+n,part,{'Content-Type':'application/octet-stream','x-access-code':code||''},b=>{got[i]=Math.min(part.size,b);rep()},ctl);
   if(r.ok){urls[i]=r.url;got[i]=part.size;rep();say('Mengunggah. Tetap di halaman ini sampai selesai.');return}
   why=r.error;st=r.status||0;cx=!!r.cancelled;if(r.fatal||r.status===429&&a>=2)break}
  if(!fail)fail={status:st,error:why||'Unggahan gagal.',cancelled:cx}};
 const worker=async()=>{while(!fail&&next<n){const i=next++;await one(i)}};
 say(have?'Melanjutkan unggahan sebelumnya...':'Mengunggah. Tetap di halaman ini sampai selesai.');rep();
 await Promise.all([worker(),worker(),worker()]);
 if(fail)return{ok:false,error:fail.cancelled?fail.error:fail.error+' Coba lagi.',code:fail.status,cancelled:fail.cancelled,urls};
 return{ok:true,urls}}
// POST JSON dengan ulang otomatis (maks 3x) untuk koneksi putus atau 5xx. Hasil punya .status (kode HTTP); .code tetap milik respons server (mis. kode stiker).
async function postJson(url,body,code,tries){
 let last={ok:false,error:'Tidak bisa terhubung ke server. Periksa sinyal lalu coba lagi.',status:0};
 for(let i=0;i<(tries||3);i++){
  if(i)await new Promise(r=>setTimeout(r,800*i));
  try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-access-code':code||''},body:JSON.stringify(body)});
   const j=await r.json().catch(()=>({ok:false,error:'Respons server tidak valid.'}));j.status=r.status;
   if(j.ok||r.status<500)return j;last=j}
  catch(e){}}
 return last}
