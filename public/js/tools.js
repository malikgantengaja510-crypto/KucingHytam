/* Dua tool KucingHytam: Story Clean dan Stiker Suara. Memakai pembantu dari core.js dan upload.js. */
KH.tools=[
{id:'story-clean',name:'Story Clean',desc:'Unggah video atau foto, ambil kodenya, lalu kirim ke bot. Hasilnya jernih dan siap jadi status, ukuran asli atau pas layar 9:16.',
 html:()=>`<div class="sc"><div id="s1"><div class="sc-act" id="scact" hidden></div><h3>Pilih file</h3><p>Video atau foto yang ingin kamu jadikan status.</p><label class="sc-box" for="scf">${svg(IC.up)}<b id="scn">Ketuk untuk memilih</b><p id="sch">Video maks 100 MB, tanpa batas durasi. Foto maks 50 MB. Bisa juga seret file ke sini.</p></label><div class="sc-pv" id="scpv" hidden><div class="sc-ph" id="scph" data-f="none"></div><p class="sc-cap">Pratinjau layar status (9:16). Berubah mengikuti pilihan tampilan di bawah.</p></div><div class="seg sc-q" id="scq" role="group" aria-label="Kualitas hasil"><button type="button" data-q="asli" aria-pressed="true">Asli</button><button type="button" data-q="hd" aria-pressed="false">HD</button></div><p class="sc-note" id="scqn">Tanpa kompres: kualitas dan ukuran file video dijaga sama seperti aslinya.</p><div class="seg sc-q sc-fit" id="scfit" role="group" aria-label="Tampilan layar"><button type="button" data-f="none" aria-pressed="true">Ukuran asli</button><button type="button" data-f="blur" aria-pressed="false">Penuh 9:16 (blur)</button><button type="button" data-f="crop" aria-pressed="false">Penuh 9:16 (potong)</button></div><p class="sc-note" id="scfn"></p><input id="scf" type="file" accept="image/*,video/mp4,video/quicktime,video/webm" hidden>
<div class="sc-info"><div><b id="scz">-</b><span>Ukuran file</span></div><div><b id="scr">-</b><span id="scrl">Frame rate</span></div><div><b id="scdu">-</b><span>Durasi</span></div></div><button type="button" class="sc-btn" id="go" disabled>Lanjutkan</button></div>
<div id="s2" hidden><div class="sc-sk"></div><h3 id="sct">Mengunggah</h3><p id="scd">Tetap di halaman ini sampai selesai.</p><div class="sc-bar" id="scb"><i></i></div><div class="sc-num" id="scnum"><b id="scpc">0%</b><span id="scmb"></span></div><p id="scsp" class="sc-sp" aria-live="off"></p><button type="button" class="sc-btn sc-cancel" id="sccx">Batal</button></div>
<div id="s3" hidden><div class="sc-ok">✓</div><h3>Selesai</h3><button type="button" class="sc-code" id="sck"><span></span><small>Ketuk untuk menyalin</small></button><ol><li>Salin kode di atas.</li>${CFG.groupUrl?'<li>Ketuk tombol di bawah untuk masuk ke grup WhatsApp.</li><li>Tempel kodenya di grup lalu kirim. Bot membalas dengan videonya.</li>':'<li>Ketuk tombol di bawah. WhatsApp terbuka ke bot dengan kode sudah terisi.</li><li>Kirim pesannya. Bot membalas dengan videonya.</li>'}</ol><p id="sce"></p><div class="live" id="scl" hidden></div><a class="sc-btn" id="scwa" target="_blank" rel="noopener noreferrer" href="#">Kirim kode ke ${CFG.groupUrl?'grup':'bot'} WhatsApp</a><button type="button" class="sc-btn sc-ghost" id="scagain">Unggah file lain</button></div></div>
<div id="ac"><label for="k">Kode akses</label><input id="k" type="password" autocomplete="off"></div><p class="msg" id="m" role="status"></p>`,
 init:r=>{const f=$(r,'#scf'),go=$(r,'#go'),m=$(r,'#m'),q=s=>$(r,s);let file=null,vid=false,dur=0,qual='asli';
  const QN={asli:'Tanpa kompres: kualitas dan ukuran file video dijaga sama seperti aslinya.',hd:'HD: diproses ulang supaya lebih tajam dan bersih (video dan foto). Ukuran file bisa lebih besar dan prosesnya lebih lama.'};
  const FN={none:'',blur:'Layar status itu tegak (9:16). Video atau foto mendatar diisi penuh, sisi kosongnya dilatari versi blur dari gambarnya. Tidak ada bagian yang terpotong.',crop:'Diisi penuh layar status (9:16) dengan memotong sisi kiri dan kanan. Cocok bila bagian tengah gambar yang penting.'};
  let fit='none';
  let pvu=null;
  const fmtDur=s=>{s=Math.round(s);if(!s)return'-';return s>=60?Math.floor(s/60)+' mnt '+(s%60)+' dtk':s+' dtk'};
  const pvDraw=()=>{const box=q('#scpv'),ph=q('#scph');if(!pvu){box.hidden=true;ph.innerHTML='';return}
   const mk=c=>vid?`<video class="${c}" src="${pvu}" muted loop playsinline autoplay></video>`:`<img class="${c}" src="${pvu}" alt="">`;
   ph.dataset.f=fit;ph.innerHTML=(fit==='blur'?mk('bg'):'')+mk('fg');box.hidden=false;
   ph.querySelectorAll('video').forEach(v=>{v.muted=true;v.play().catch(()=>{})})};
  const setPv=x=>{if(pvu){URL.revokeObjectURL(pvu);pvu=null}if(x)pvu=URL.createObjectURL(x);pvDraw()};
  const saveP=()=>{try{localStorage.setItem('kh.sc',JSON.stringify({q:qual,f:fit}))}catch(e){}};
  const noteUp=()=>{const re=fit!=='none'&&qual==='asli';q('#scqn').textContent=re?'Diproses ulang supaya pas layar 9:16 dengan bitrate disamakan dengan aslinya, jadi ukuran file bisa sedikit berbeda.':QN[qual];q('#scfn').textContent=FN[fit];pvDraw()};
  const mark=(box,fn)=>[...box.children].forEach(x=>x.setAttribute('aria-pressed',fn(x)?'true':'false'));
  q('#scq').onclick=e=>{const b=e.target.closest('button');if(!b)return;qual=b.dataset.q;mark(q('#scq'),x=>x===b);noteUp();saveP()};
  q('#scfit').onclick=e=>{const b=e.target.closest('button');if(!b)return;fit=b.dataset.f;mark(q('#scfit'),x=>x===b);noteUp();saveP()};
  try{const sv=JSON.parse(localStorage.getItem('kh.sc')||'null');if(sv){if(sv.q==='hd'||sv.q==='asli')qual=sv.q;if(['none','blur','crop'].includes(sv.f))fit=sv.f;mark(q('#scq'),x=>x.dataset.q===qual);mark(q('#scfit'),x=>x.dataset.f===fit)}}catch(e){}
  noteUp();
  const step=n=>{clearInterval(KH._rt);[1,2,3].forEach(i=>q('#s'+i).hidden=i!==n)};
  const say=(t,bad)=>{m.className=bad?'msg bad':'msg';m.textContent=t};
  f.onchange=()=>{const x=f.files[0];if(!x)return;vid=/^video\//.test(x.type)||/\.(mp4|mov|webm)$/i.test(x.name);file=null;go.disabled=true;dur=0;setPv(null);q('#scdu').textContent='-';
   if(x.size>(vid?SCMAX:MAXIN))return say(vid?'Video maksimal 100 MB.':'Foto maksimal 50 MB.',1);
   file=x;go.disabled=false;say('');q('#scn').textContent=x.name;q('#scz').textContent=mb(x.size);q('#scr').textContent='-';q('#scrl').textContent=vid?'Frame rate':'Resolusi';
   const u=URL.createObjectURL(x);setPv(x);
   if(!vid){const i=new Image();i.onload=()=>{q('#scr').textContent=i.naturalWidth+' x '+i.naturalHeight;URL.revokeObjectURL(u)};i.src=u;return}
   const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=u;v.onloadedmetadata=()=>{dur=isFinite(v.duration)?v.duration:0;q('#scdu').textContent=fmtDur(dur)};
   if(v.requestVideoFrameCallback){let a=null;const tick=(_,d)=>{if(!a)a=d;else if(d.mediaTime-a.mediaTime>=.5){q('#scr').textContent=Math.round((d.presentedFrames-a.presentedFrames)/(d.mediaTime-a.mediaTime))+' fps';v.pause();URL.revokeObjectURL(u);return}v.requestVideoFrameCallback(tick)};v.requestVideoFrameCallback(tick);v.play().catch(()=>{})}};
  const box=r.querySelector('.sc-box');
  ['dragenter','dragover'].forEach(n=>box.addEventListener(n,e=>{e.preventDefault();box.classList.add('drag')}));
  ['dragleave','dragend'].forEach(n=>box.addEventListener(n,()=>box.classList.remove('drag')));
  box.addEventListener('drop',e=>{e.preventDefault();box.classList.remove('drag');const x=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!x)return;
   if(!/^(video|image)\//.test(x.type)&&!/\.(mp4|mov|webm|heic|heif|jpe?g|png|webp)$/i.test(x.name))return say('Pilih video atau foto.',1);
   try{const dt=new DataTransfer();dt.items.add(x);f.files=dt.files}catch(err){return say('Browser ini belum mendukung seret file. Ketuk kotak untuk memilih.',1)}f.onchange()});
  let held=null,ctl=null,sm=[]; // held: hasil unggahan yang tersimpan supaya "Lanjutkan" setelah gagal tidak mengulang dari nol
  const prog=p=>{const b=file.size*p/100,now=Date.now();sm.push([now,b]);while(sm.length>2&&now-sm[0][0]>8000)sm.shift();
   let tx='';const a0=sm[0];if(sm.length>1&&now-a0[0]>1500&&b>a0[1]){const sp=(b-a0[1])/((now-a0[0])/1000),eta=Math.max(1,Math.round((file.size-b)/sp));tx=(sp/1048576).toFixed(1).replace('.',',')+' MB/dtk · sisa '+(eta>=60?Math.floor(eta/60)+' mnt ':'')+(eta%60)+' dtk'}
   q('#scpc').textContent=p+'%';q('#scb i').style.width=p+'%';q('#scmb').textContent=(b/1048576).toFixed(2)+' / '+mb(file.size);q('#scsp').textContent=tx};
  const fail=(t,c)=>{step(1);say(t||'Gagal memproses. Coba lagi.',1);try{m.scrollIntoView({block:'center',behavior:'smooth'})}catch(e){}if(c===401&&!/Masuk dulu/.test(t||''))q('#ac').style.display='block'};
  q('#sccx').onclick=()=>{if(!ctl)return;ctl.stop=true;ctl.xhrs.forEach(x=>{try{x.abort()}catch(e){}})};
  go.onclick=async()=>{if(!file)return;if(navigator.onLine===false)return say('Kamu sedang offline. Sambungkan internet lalu coba lagi.',1);
   const code=q('#k').value,key=[file.name,file.size,file.lastModified].join('|');
   if(held&&(held.key!==key||Date.now()-held.t>40*60e3))held=null;
   const resume=!!(held&&(held.u||(held.urls&&held.urls.some(Boolean))));
   ctl={stop:false,xhrs:new Set()};sm=[];say('');step(2);guardUp();
   q('#sct').textContent='Mengunggah';q('#scd').textContent=resume?'Melanjutkan unggahan sebelumnya...':'Tetap di halaman ini sampai selesai.';q('#scb').classList.remove('run');q('#scnum').hidden=!vid;q('#sccx').hidden=!vid;q('#scsp').textContent='';prog(0);
   try{let u=held&&held.u;
    if(!u){
     if(vid){const type=file.type||(/\.mov$/i.test(file.name)?'video/quicktime':/\.webm$/i.test(file.name)?'video/webm':'video/mp4');
      u=await uploadParts(new Blob([file],{type}),code,prog,s=>{q('#scd').textContent=s},{have:held&&held.urls,ctl});
      if(!u.ok){const kept=!!(u.urls&&u.urls.some(Boolean));if(kept)held={key,t:(held&&held.t)||Date.now(),urls:u.urls};
       if(u.cancelled){step(1);return say(kept?'Unggahan dibatalkan. Bagian yang sudah masuk tersimpan, ketuk Lanjutkan untuk menyambung.':'Unggahan dibatalkan.')}
       return fail(kept?u.error+' Bagian yang sudah terunggah tersimpan, ketuk Lanjutkan untuk menyambung.':u.error,u.code)}}
     else{q('#scb').classList.add('run');u=await upload(await prepare(file),code);if(!u.ok)return fail(u.error,u.code)}
     held={key,t:(held&&held.t)||Date.now(),u}}
    q('#sct').textContent='Mengoptimalkan';KH.rot(q('#scd'),'Sedang menyiapkan file kamu.',KH.WAIT);q('#scnum').hidden=true;q('#sccx').hidden=true;q('#scsp').textContent='';q('#scb i').style.width='';q('#scb').classList.add('run');
    const j=await postJson('/api/upload?sty=new',{...(u.urls?{parts:u.urls}:{url:u.url}),kind:vid?'video':'image',format:qual==='hd'?'hd':'asli',fit,level:'ringan',start:0,dur:dur>0?Math.ceil(dur):86400,part:60},code);
    if(!j.ok){if(j.status===400)held=null;return fail(j.error,j.status)}
    held=null;
    q('#sck span').textContent=j.code;saveAct(j.code,j.ttl);ttlTick(q('#sce'),j.ttl,' · sekali pakai');watchCode(q('#scl'),j.code,q('#sce'));q('#scwa').href=waLink(j.code);step(3);q('#sck').onclick=()=>copy(j.code,q('#sck small'))}
   catch(e){fail(e&&e.message&&!/^(Failed|Load failed|NetworkError)/.test(e.message)?e.message:'')}
   finally{relUp()}};
  const AK='kh.sty';
  const readAct=()=>{try{return(JSON.parse(localStorage.getItem(AK)||'[]')||[]).filter(a=>a&&a.c&&a.e>Date.now())}catch(e){return[]}};
  const writeAct=l=>{try{localStorage.setItem(AK,JSON.stringify(l.slice(0,3)))}catch(e){}};
  const saveAct=(c,ttl)=>writeAct([{c,e:Date.now()+(ttl||600)*1000},...readAct().filter(a=>a.c!==c)]);
  const actBox=q('#scact');
  actBox.onclick=e=>{const b=e.target.closest('button[data-c]');if(b)copy(b.dataset.c,b)};
  async function showAct(){const live=[];
   for(const a of readAct()){try{const rs=await fetch('/api/upload?a=progress&code='+encodeURIComponent(a.c),{cache:'no-store'}),j=await rs.json();if(j&&j.ok&&j.s&&j.s!=='waiting')continue}catch(e){}live.push(a)}
   writeAct(live);
   if(!live.length){actBox.hidden=true;actBox.innerHTML='';return}
   actBox.innerHTML='<b>Kode yang masih berlaku</b>'+live.map(a=>`<div class="sc-ac"><code>${esc(a.c)}</code><span>sisa ${Math.max(1,Math.ceil((a.e-Date.now())/60000))} mnt</span><button type="button" data-c="${esc(a.c)}">Salin</button><a href="${esc(waLink(a.c))}" target="_blank" rel="noopener noreferrer">WhatsApp</a></div>`).join('');
   actBox.hidden=false}
  showAct();
  q('#scagain').onclick=()=>{file=null;f.value='';go.disabled=true;setPv(null);q('#scn').textContent='Ketuk untuk memilih';q('#scz').textContent=q('#scr').textContent=q('#scdu').textContent='-';step(1);showAct()}}},
{id:'stiker-suara',name:'Stiker Suara',desc:'Ubah video, GIF, atau foto jadi stiker WhatsApp yang ada suaranya. Atur bentuk dan potongan, ambil kodenya, lalu kirim ke bot.',
 html:()=>`<div class="ss">
<section class="ss-st"><h3 class="ss-h"><span class="ss-n">1</span>Pilih media</h3>
<label class="drop" id="ssd" for="ssf">${svg(IC.up)}<span><b>Pilih video, GIF, atau foto</b><span id="ssi">Maksimal 50 MB. MP4, MOV, WebM, GIF, JPG, PNG, atau WebP.</span></span></label><input id="ssf" type="file" accept="video/*,image/*"></section>
<div id="ssw" hidden>
<section class="ss-st"><h3 class="ss-h"><span class="ss-n">2</span>Atur tampilan</h3>
<div class="ss-stage"><div id="sst" class="ss-pv"></div></div>
<p class="ss-tip">Seret gambar untuk menggeser posisinya.</p>
<div class="ss-fl"><label for="ssz">Zoom</label><b id="sszv">1,0x</b></div><input id="ssz" type="range" min="1" max="4" step="0.05" value="1">
<div class="ss-fl"><label id="ssbl">Bentuk</label></div>
<div class="seg ss-shape" id="ssbb" role="group" aria-labelledby="ssbl"><button type="button" data-s="persegi" aria-pressed="true"><i class="ss-sq"></i>Persegi</button><button type="button" data-s="rounded" aria-pressed="false"><i class="ss-rd"></i>Membulat</button><button type="button" data-s="bulat" aria-pressed="false"><i class="ss-ci"></i>Bulat</button></div>
<select id="ssb" hidden><option value="persegi">Persegi 1:1</option><option value="rounded">Sudut membulat</option><option value="bulat">Bulat</option></select>
<div id="sstr"><div class="ss-fl"><label for="sss">Mulai potong video</label><b><span id="sssv">0,0</span> dtk</b></div><input id="sss" type="range" min="0" max="0" step="0.1" value="0">
<div class="ss-fl"><label for="ssl">Durasi (maks 25 dtk)</label><b><span id="sslv">5,0</span> dtk</b></div><input id="ssl" type="range" min="0.5" max="25" step="0.1" value="5"></div>
</section>
<section class="ss-st"><h3 class="ss-h"><span class="ss-n">3</span>Suara stiker</h3>
<div class="seg ss-snd" id="ssmb" role="group" aria-label="Pilih sumber suara"><button type="button" data-m="video">Pakai suara video</button><button type="button" data-m="mp3">＋ Tambah audio</button></div>
<p class="ss-tip" id="ssmh"></p>
<select id="ssm" hidden><option value="video">Suara asli video</option><option value="mp3">Lagu / suara dari file audio</option></select>
<div id="ssaw" hidden><label class="drop" id="ssad" for="ssaf">${svg(IC.up)}<span><b>Pilih file audio</b><span id="ssai">MP3, M4A, atau WAV. Maksimal 50 MB (dan 5 menit).</span></span></label><input id="ssaf" type="file" accept="audio/*">
<div class="ss-wv"><canvas id="ssc" width="600" height="72" aria-label="Gelombang audio"></canvas></div>
<div class="ss-fl"><label for="ssas">Mulai audio</label><b><span id="ssasv">0,0</span> dtk</b></div><input id="ssas" type="range" min="0" max="0" step="0.1" value="0">
<div class="ss-fl"><label for="ssal">Durasi audio (maks 25 dtk)</label><b><span id="ssalv">5,0</span> dtk</b></div><input id="ssal" type="range" min="0.5" max="25" step="0.1" value="5">
<button type="button" class="ss-play" id="ssp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><span>Putar potongan audio</span></button></div>
<div class="ss-fl"><label for="ssv">Volume</label></div><select id="ssv"><option value="1">Normal</option><option value="1.5">Keras (1,5x)</option><option value="2">Lebih keras (2x)</option><option value="0.6">Pelan</option></select>
</section>
<section class="ss-st"><h3 class="ss-h"><span class="ss-n">4</span>Buat stiker</h3>
<div class="ss-fl"><label for="ssn">Nama pack stiker (opsional)</label></div><input id="ssn" maxlength="30" autocomplete="off" placeholder="KucingHytam">
<div id="ac" style="display:none"><label for="k">Kode akses</label><input id="k" autocomplete="off"></div>
<div class="row"><button class="primary ss-go" id="go">Buat stiker suara</button></div></section></div>
<p class="msg" id="m" role="status"></p><div id="res"></div></div>`,
 init:r=>{const f=$(r,'#ssf'),dz=$(r,'#ssd'),fi=$(r,'#ssi'),h0=fi.textContent,w=$(r,'#ssw'),st=$(r,'#sst'),zr=$(r,'#ssz'),sh=$(r,'#ssb'),tr=$(r,'#sstr'),sr=$(r,'#sss'),lr=$(r,'#ssl'),md=$(r,'#ssm'),aw=$(r,'#ssaw'),af=$(r,'#ssaf'),ai=$(r,'#ssai'),ah0=ai.textContent,cv=$(r,'#ssc'),asr=$(r,'#ssas'),alr=$(r,'#ssal'),go=$(r,'#go'),m=$(r,'#m'),res=$(r,'#res'),mb2=$(r,'#ssmb'),mh=$(r,'#ssmh'),sbb=$(r,'#ssbb'),zv=$(r,'#sszv');
  const SSMAX=50*1024*1024;
  const S={file:null,kind:'video',gif:false,url:'',el:null,nw:0,nh:0,dur:0,px:.5,py:.5,zoom:1,aud:null,audFile:null,peaks:null,src:null};
  const fmt=n=>(Math.round(n*10)/10).toFixed(1).replace('.',',');
  const bad=t=>mkBad(m,t);
  const fail=(t,c)=>{go.disabled=false;m.className='msg bad';m.textContent=t||'Gagal.';if(c===401&&!/Masuk dulu/.test(t||''))$(r,'#ac').style.display='block'};
  function layout(){const el=S.el;if(!el||!S.nw)return;const Z=st.clientWidth,s0=Z/Math.min(S.nw,S.nh),s=s0*S.zoom,W=S.nw*s,H=S.nh*s;
   const hx=Z/2/W,hy=Z/2/H;S.px=Math.min(1-hx,Math.max(hx,S.px));S.py=Math.min(1-hy,Math.max(hy,S.py));
   el.style.cssText='position:absolute;max-width:none;user-select:none;pointer-events:none;width:'+W+'px;height:'+H+'px;left:'+(Z/2-S.px*W)+'px;top:'+(Z/2-S.py*H)+'px';
   const sp=sh.value;st.style.borderRadius=sp==='bulat'?'50%':sp==='rounded'?'18%':'0';sbb.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===sp?'true':'false'))}
  function setMedia(){st.innerHTML='';const u=S.url;let el;
   if(S.kind==='image'||S.gif){el=new Image();el.onload=()=>{S.nw=el.naturalWidth;S.nh=el.naturalHeight;layout()};el.src=u}
   else{el=document.createElement('video');el.muted=true;el.loop=true;el.playsInline=true;el.setAttribute('playsinline','');el.onloadedmetadata=()=>{S.nw=el.videoWidth;S.nh=el.videoHeight;S.dur=el.duration||0;
     const mx=Math.max(0,S.dur-.5);sr.max=String(Math.floor(mx*10)/10);sr.value='0';lr.max=String(Math.min(25,Math.max(.5,Math.floor(S.dur*10)/10)));lr.value=String(Math.min(+lr.max,25));trimUp();layout();el.play().catch(()=>{})};
     el.ontimeupdate=()=>{const a=+sr.value,b=a+ +lr.value;if(el.currentTime>=b||el.currentTime<a-.2)el.currentTime=a};el.src=u}
   S.el=el;st.appendChild(el);layout()}
  function trimUp(){const lim=Math.max(.5,Math.min(25,S.dur-(+sr.value)));if(+lr.value>lim)lr.value=String(Math.floor(lim*10)/10);$(r,'#sssv').textContent=fmt(+sr.value);$(r,'#sslv').textContent=fmt(+lr.value);if(S.el&&S.el.tagName==='VIDEO'){const a=+sr.value;if(S.el.currentTime<a||S.el.currentTime>a+ +lr.value)S.el.currentTime=a}
   if(md.value==='mp3'&&!S.audFile)return;}
  sr.oninput=trimUp;lr.oninput=trimUp;zr.oninput=()=>{S.zoom=+zr.value;zv.textContent=fmt(S.zoom)+'x';layout()};sbb.onclick=e=>{const b=e.target.closest&&e.target.closest('button[data-s]');if(!b)return;sh.value=b.dataset.s;layout()};sh.onchange=layout;addEventListener('resize',layout);
  let drag=null;st.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,px:S.px,py:S.py};st.setPointerCapture(e.pointerId);st.style.cursor='grabbing'};
  st.onpointermove=e=>{if(!drag)return;const Z=st.clientWidth,s=Z/Math.min(S.nw,S.nh)*S.zoom;S.px=drag.px-(e.clientX-drag.x)/(S.nw*s);S.py=drag.py-(e.clientY-drag.y)/(S.nh*s);layout()};
  st.onpointerup=st.onpointercancel=()=>{drag=null;st.style.cursor='grab'};
  function paintMode(){const noSnd=S.kind==='image'||S.gif;
   mb2.querySelectorAll('button').forEach(b=>{const on=b.dataset.m===md.value;b.classList.toggle('primary',on);b.setAttribute('aria-pressed',on?'true':'false');if(b.dataset.m==='video')b.disabled=noSnd});
   mh.textContent=!S.file?'Pilih video, GIF, atau foto dulu.':noSnd?'Foto dan GIF tidak punya suara, jadi tambahkan audio (MP3, M4A, atau WAV). Durasi stiker mengikuti durasi audio yang kamu pilih.':md.value==='mp3'?'Suara asli video diganti dengan audio yang kamu tambahkan. Durasi stiker mengikuti durasi audio.':'Stiker memakai suara asli dari video. Mau ganti dengan lagu atau suara lain? Ketuk "＋ Tambah audio".'}
  function modeUp(){const v=md.value==='mp3';aw.hidden=!v;if(S.kind==='image'||S.gif){md.value='mp3';aw.hidden=false}tr.hidden=S.kind==='image'||S.gif;paintMode()}
  md.onchange=modeUp;
  mb2.onclick=e=>{const b=e.target.closest&&e.target.closest('button[data-m]');if(!b||b.disabled)return;md.value=b.dataset.m;modeUp();if(md.value==='mp3'&&!S.audFile&&S.file){try{af.click()}catch(x){}}};
  paintMode();
  f.onchange=()=>{const x=f.files[0];if(!x)return;
   const isG=/gif/i.test(x.type)||/\.gif$/i.test(x.name),isV=/^video\//.test(x.type)||/\.(mp4|mov|webm|m4v)$/i.test(x.name),isI=/^image\//.test(x.type);
   if(!isV&&!isI&&!isG)return bad('Pilih video, GIF, atau foto.');
   if(x.size>SSMAX)return bad('Ukuran file maksimal 50 MB.');
   if(S.url)URL.revokeObjectURL(S.url);S.file=x;S.gif=isG;S.kind=(isV||isG)?'video':'image';S.url=URL.createObjectURL(x);S.px=.5;S.py=.5;S.zoom=1;zr.value='1';zv.textContent='1,0x';
   dz.classList.add('on');fi.textContent=x.name+' · '+mb(x.size);m.className='msg';m.textContent='';res.innerHTML='';w.hidden=false;
   md.querySelector('option[value=video]').disabled=S.kind==='image'||isG;md.value=(S.kind==='image'||isG)?'mp3':'video';modeUp();setMedia()};
  function drawWave(){const c=cv.getContext('2d'),W=cv.width,H=cv.height;c.clearRect(0,0,W,H);if(!S.peaks||!S.aud)return;const n=S.peaks.length,tot=S.aud.duration,a=+asr.value/tot*W,b=(+asr.value+ +alr.value)/tot*W;
   c.fillStyle='rgba(150,150,158,.55)';for(let i=0;i<n;i++){const x=i/n*W,h=Math.max(2,S.peaks[i]*H*.9);c.fillRect(x,(H-h)/2,Math.max(1,W/n-1),h)}
   c.fillStyle='rgba(239,68,68,.3)';c.fillRect(a,0,Math.max(2,b-a),H);c.fillStyle='#ef4444';c.fillRect(a,0,2,H);c.fillRect(Math.min(W-2,b),0,2,H)}
  function audUp(){if(!S.aud)return;const tot=S.aud.duration;const lim=Math.max(.5,Math.min(25,tot-(+asr.value)));if(+alr.value>lim)alr.value=String(Math.floor(lim*10)/10);$(r,'#ssasv').textContent=fmt(+asr.value);$(r,'#ssalv').textContent=fmt(+alr.value);drawWave()}
  asr.oninput=audUp;alr.oninput=audUp;
  af.onchange=async()=>{const x=af.files[0];if(!x)return;
   if(x.size>SSMAX){af.value='';return bad('File audio maksimal 50 MB.')}
   m.className='msg';m.textContent='Membaca audio...';
   try{const AC=window.AudioContext||window.webkitAudioContext;const ctx=new AC();const buf=await ctx.decodeAudioData(await x.arrayBuffer());if(ctx.close)ctx.close();
    if(buf.duration>300){return bad('Audio maksimal 5 menit.')}
    S.aud=buf;S.audFile=x;const d=buf.getChannelData(0),n=300,bs=Math.floor(d.length/n),pk=new Float32Array(n);let mx=0;
    for(let i=0;i<n;i++){let s=0;for(let j=0;j<bs;j+=Math.max(1,bs>>6))s=Math.max(s,Math.abs(d[i*bs+j]||0));pk[i]=s;if(s>mx)mx=s}
    for(let i=0;i<n;i++)pk[i]=mx?pk[i]/mx:0;S.peaks=pk;
    asr.max=String(Math.max(0,Math.floor((buf.duration-.5)*10)/10));asr.value='0';alr.max=String(Math.min(25,Math.floor(buf.duration*10)/10));
    alr.value=String(Math.min(+alr.max,S.kind==='video'&&!S.gif&&S.dur?Math.min(25,Math.max(.5,+lr.value)):5));
    $(r,'#ssad').classList.add('on');ai.textContent=x.name+' · '+fmt(buf.duration)+' dtk';m.textContent='';audUp()}
   catch(e){S.aud=null;S.audFile=null;af.value='';ai.textContent=ah0;bad('Audio tidak bisa dibaca. Coba file MP3 lain.')}};
  $(r,'#ssp').onclick=()=>{if(!S.aud)return bad('Pilih file audio dulu.');try{if(S.src){S.src.stop();S.src=null;return}const AC=window.AudioContext||window.webkitAudioContext;const ctx=new AC(),src=ctx.createBufferSource();src.buffer=S.aud;src.connect(ctx.destination);src.start(0,+asr.value,+alr.value);src.onended=()=>{S.src=null;if(ctx.close)ctx.close()};S.src=src}catch(e){}};
  const mime=(x,kind)=>{if(x.type&&/^(video|audio|image)\//.test(x.type))return x.type;const n=x.name||'';return /\.mp3$/i.test(n)?'audio/mpeg':/\.m4a$/i.test(n)?'audio/mp4':/\.wav$/i.test(n)?'audio/wav':/\.ogg$/i.test(n)?'audio/ogg':/\.aac$/i.test(n)?'audio/aac':/\.mov$/i.test(n)?'video/quicktime':/\.webm$/i.test(n)?'video/webm':/\.gif$/i.test(n)?'image/gif':kind==='audio'?'audio/mpeg':'video/mp4'};
  async function shrink(file){const bm=await createImageBitmap(file);const k=Math.min(1,1600/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);if(bm.close)bm.close();const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.9));if(!b)throw 0;return b}
  go.onclick=async()=>{const x=S.file;if(!x)return bad('Pilih video, GIF, atau foto dulu.');
   const useAud=md.value==='mp3';if(useAud&&!S.audFile)return bad('Pilih file audio dulu.');
   const code=$(r,'#k').value;go.disabled=true;res.innerHTML='';m.className='msg';
   try{let vurl,aud=null,vkind=S.kind==='image'?'image':'video';guardUp();
    // Unggahan dipakai ulang (40 menit) bila langkah akhir gagal, jadi "Buat stiker suara" lagi tidak mengunggah dari nol.
    const key=[x.name,x.size,x.lastModified].join('|'),akey=useAud?[S.audFile.name,S.audFile.size,S.audFile.lastModified].join('|'):'';
    const U=S.up&&Date.now()-S.up.t<40*60e3?S.up:(S.up={t:Date.now()});
    const wrap=p=>p.catch(e=>({ok:false,error:'Gagal memproses. Coba file lain.'}));
    const upV=async()=>{if(U.vk===key&&U.vurl)return{ok:true,url:U.vurl};
     if(S.kind==='image'){m.textContent='Menyiapkan foto...';const b=await shrink(x);m.textContent='Mengunggah foto...';return await upload(b,code)}
     const b=new Blob([x],{type:mime(x,'video')});m.textContent='Mengunggah '+mb(b.size)+'...';
     return (!S.gif&&b.size<=VIDMAX&&/^video\/(mp4|quicktime|webm)$/.test(b.type))?await upload(b,code):await uploadVideoBig(b,code,p=>{m.textContent='Mengunggah video ('+p+'%)...'})};
    const upA=async()=>{if(!useAud)return null;if(U.ak===akey&&U.aurl)return{ok:true,url:U.aurl};
     const b=new Blob([S.audFile],{type:mime(S.audFile,'audio')});
     return b.size<=VIDMAX?await upload(b,code):await uploadVideoBig(b,code,p=>{m.textContent='Mengunggah audio ('+p+'%)...'})};
    // Video dan audio diunggah bersamaan, bukan bergantian.
    const [uv,ua]=await Promise.all([wrap(upV()),wrap(upA())]);
    if(uv.ok){U.vk=key;U.vurl=uv.url}
    if(ua&&ua.ok){U.ak=akey;U.aurl=ua.url}
    if(!uv.ok)return fail(uv.error,uv.code);
    if(ua&&!ua.ok)return fail(ua.error,ua.code);
    vurl=uv.url;if(ua)aud={url:ua.url,start:+asr.value,dur:+alr.value};
    m.textContent='Membuat kode...';
    const body={visual:{url:vurl,kind:vkind,start:vkind==='video'&&!S.gif?+sr.value:0,dur:vkind==='video'&&!S.gif?+lr.value:(aud?aud.dur:5)},audio:aud,params:{shape:sh.value,zoom:S.zoom,px:S.px,py:S.py,volume:+$(r,'#ssv').value},pack:$(r,'#ssn').value.trim()};
    const j=await postJson('/api/upload?stc=new',body,code);if(!j.ok){if(j.status===400)S.up=null;return fail(j.error,j.status)}
    S.up=null;
    go.disabled=false;m.className='msg';m.textContent='';
    const wa=waLink(j.code);
    res.innerHTML=`<div class="out ss-ok"><div class="ss-ok-t">Kode siap dikirim</div><div class="ss-code" id="ssk">${esc(j.code)}</div><div class="ss-ok-s" id="ssttl"></div><div class="live" id="ssl" hidden></div>
<div class="row"><button type="button" class="primary" id="ssy">Salin kode</button><a class="btn" href="${wa}" target="_blank" rel="noopener noreferrer">Kirim kode ke ${CFG.groupUrl?'grup':'bot'} WhatsApp</a></div>
<p class="ss-ok-n">${CFG.groupUrl?'Salin kodenya, ketuk tombol di atas untuk masuk ke grup, lalu tempel kodenya di sana. Bot membalas dengan stiker, lalu suaranya.':'Salin kodenya, atau ketuk tombol di atas supaya WhatsApp terbuka dengan kode sudah terisi. Bot membalas dengan stiker, lalu suaranya.'}</p></div>`;
    ttlTick($(r,'#ssttl'),j.ttl||600,' · sekali pakai');watchCode($(r,'#ssl'),j.code,$(r,'#ssttl'));
    $(r,'#ssy').onclick=async()=>{try{await navigator.clipboard.writeText(j.code);$(r,'#ssy').textContent='Tersalin'}catch(e){$(r,'#ssy').textContent=j.code}}}
   catch(e){fail('Gagal memproses. Coba file lain.')}finally{relUp()}}}},
];
