// server.js — LifeOS v0.36.1 + Gumate Lab
import express from 'express';
import { registrarRotasRetrospectiva } from './annual-celebration.js';
import { registerFamilyAlbum } from './family-album.js';
import { Script } from 'node:vm';
import { config } from './config.js';
import { testarConexao } from './supabase.js';
import { registrarRotasAtalhos } from './atalhos.js';
import { registrarRotasFinanceiroEmail } from './financeiro-email.js';
import { registrarRotasGumate } from './gumate/index.js';
import { registrarRotasAcertos } from './acertos.js';
import { registrarRotasIntegracaoNordestrip } from './integracao-nordestrip.js';
import { registrarRotasOpenFinance } from './open-finance.js';
import { registrarRotasRitmo } from './ritmo.js';
import { registrarRotasExerciciosMidia } from './exercicios-midia.js';
import { registrarRotasNfce } from './nfce.js';
import { registrarRotasNfcePdf } from './nfce-pdf.js';
import { buscarClima } from './clima.js';

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// A importação financeira pode receber até 50 e-mails com trechos do corpo.
// 2 MB mantém o limite controlado e comporta o máximo já aceito pela rota.
app.use(express.json({ limit: '2mb' }));
// Keep both applications available from the shared entry screen.
const familyAlbumEnabled = () => Boolean(process.env.HENZO_PREVIEW_HTML && process.env.HENZO_ACCESS_CODE && process.env.HENZO_SESSION_TOKEN);
const henzoAccess = process.env.HENZO_ACCESS_CODE;
const henzoToken = process.env.HENZO_SESSION_TOKEN;
const henzoAttempts = new Map();
function henzoHeaders(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
}
function henzoAuthorized(req) {
  return (req.headers.cookie || '').split(';').some(c => c.trim() === 'henzo_family=' + henzoToken);
}
function henzoGate(res, error = false, dest = '/') {
  henzoHeaders(res);
  res.status(error ? 401 : 200).type('html').send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="theme-color" content="#17384b"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4"><link rel="icon" href="/favicon.ico?v=4"><title>LifeOS</title><style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(ellipse at 85% 10%,#317d86,#17384b 55%,#102c40);color:#fff;font:16px/1.5 system-ui,sans-serif;padding:20px}.card{max-width:440px;width:100%;padding:34px;background:#fff9ec;color:#17384b;border-radius:28px;box-shadow:0 20px 80px #071b2a66}.eyebrow{font-size:11px;letter-spacing:.16em;font-weight:800;color:#45736e}h1{font-size:clamp(50px,12vw,76px);letter-spacing:-.07em;line-height:.95;margin:16px 0}h1 em{font-style:normal;color:#ad7023}input,button{font:inherit;width:100%;padding:15px;border-radius:13px}input{border:1px solid #aab8b2;letter-spacing:.2em;text-align:center}button{border:0;background:#f5c665;color:#17384b;font-weight:850;margin-top:10px;cursor:pointer}small{display:block;color:#52686e;margin-top:15px}label{font-weight:700;display:block;margin:20px 0 6px}.error{color:#ab322e}</style></head><body><main class="card"><span class="eyebrow">✦ PASSAPORTE DE AVENTURAS</span><h1>Henzo<br><em>no Rio!</em></h1><p>Uma surpresa cheia de descobertas espera por você. Vamos abrir seu passaporte?</p><form method="post" action="/henzo/entrar"><input type="hidden" name="dest" value="${dest}"><label for="code">Código da família</label><input id="code" name="code" inputmode="numeric" autocomplete="off" maxlength="8" required placeholder="••••••••">${error?'<p class="error">Código incorreto. Confira com o Mat ou o Ghustavo.</p>':''}<button>Começar aventura →</button></form><small>Uma página especial e temporária, preparada com carinho.</small></main></body></html>`);
}
app.post('/henzo/entrar', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
  if (!familyAlbumEnabled()) return res.redirect(303, '/');
  henzoHeaders(res);
  const now = Date.now();
  for (const [key, value] of henzoAttempts) if (now - value.at > 600000) henzoAttempts.delete(key);
  const key = req.ip;
  const attempts = henzoAttempts.get(key) || { at: now, count: 0 };
  if (attempts.count >= 12) return res.status(429).send('Muitas tentativas. Tente novamente em alguns minutos.');
  const dest = '/henzo';
  if (req.body.code !== henzoAccess) {
    attempts.count++; henzoAttempts.set(key, attempts);
    return henzoGate(res, true, dest);
  }
  henzoAttempts.delete(key);
  res.cookie('henzo_family', henzoToken, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 30*24*60*60*1000 });
  res.redirect(303, dest);
});

registerFamilyAlbum(app,{authorized:henzoAuthorized,enabled:familyAlbumEnabled,headers:henzoHeaders});
const familyPortraitUI = `<style>
.hero{justify-content:space-between;gap:25px}
.hero .family-portrait{position:relative;flex:0 0 31%;max-width:340px;min-width:0;display:none;transform:rotate(3deg);background:#fff9e9;padding:9px 9px 20px;border-radius:18px;box-shadow:0 14px 35px #081e3666;color:#16334a;text-align:center;z-index:1}
.hero .family-portrait.visible{display:block}.family-portrait img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px}.family-portrait figcaption{font-weight:850;letter-spacing:-.03em;font-size:16px;margin-top:9px}
.family-photo-admin{font-size:12px;color:#61727a;text-align:center;margin:16px auto 0;max-width:500px}.family-photo-admin label{cursor:pointer;text-decoration:underline;text-underline-offset:3px}.family-photo-admin input{position:absolute;opacity:0;width:1px;height:1px}.family-photo-admin label:focus-within{outline:2px solid #b58c43}
@media(max-width:650px){.hero{display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:16px}.hero .family-portrait{order:-1;align-self:center;max-width:200px;width:58%;margin:0 auto;flex:auto;transform:rotate(3deg);padding:6px 6px 12px}.hero h1{margin-top:12px}.hero .family-portrait.visible + .hero-inner{margin-top:0}.family-portrait figcaption{font-size:13px}}
</style><script>
(function(){
 const hero=document.getElementById('hero'); if(!hero)return;
 const frame=document.createElement('figure');frame.className='family-portrait';
 const photo=document.createElement('img');photo.alt='Foto do explorador';const cap=document.createElement('figcaption');cap.textContent='O explorador da vez! ✦';
 frame.append(photo,cap);hero.append(frame);photo.onload=()=>frame.classList.add('visible');photo.onerror=()=>frame.classList.remove('visible');photo.src='/henzo/foto';
 const admin=document.createElement('div');admin.className='family-photo-admin';
 admin.innerHTML='<label>Adicionar ou trocar foto do explorador<input type="file" accept="image/*"></label><p role="status" aria-live="polite"></p>';
 document.querySelector('.footer')?.append(admin);
 const input=admin.querySelector('input'), status=admin.querySelector('p');
 input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;let url;
 try{status.textContent='Preparando a foto…';url=URL.createObjectURL(file);
 const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1000/Math.max(img.width,img.height));
 const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 const encoded=canvas.toDataURL('image/jpeg',.86).split(',')[1];
 const r=await fetch('/henzo/foto',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({photo:encoded})});if(!r.ok)throw Error('upload');
 photo.src='/henzo/foto?t='+Date.now();status.textContent='Foto adicionada! Guardada no álbum privado e disponível nos outros aparelhos.';hero.scrollIntoView({behavior:'smooth'});
 }catch(e){status.textContent='Não consegui enviar. Tente escolher uma foto JPG, PNG ou WebP.'}finally{if(url)URL.revokeObjectURL(url);input.value=''}
 });
})();
</script>`;


const adventureJournalUI = `<style>
.memory-launch{margin:14px 0;display:flex;gap:12px;flex-wrap:wrap}.memory-launch button{background:#237d6d;color:white;border-radius:15px;padding:14px 20px;font-weight:800;cursor:pointer}
.mem-panel{display:none;position:fixed;inset:0;z-index:100;background:#f8f3e8;overflow:auto;color:#16334a;padding:20px max(16px,calc((100vw - 1040px)/2));overscroll-behavior:contain}.mem-panel.active{display:block}.mem-panel h2{font-size:clamp(32px,6vw,60px);letter-spacing:-.06em;line-height:1;margin:22px 0 10px}.mem-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.mem-panel button,.mem-panel label.mem-btn{border:0;display:inline-flex;align-items:center;justify-content:center;border-radius:12px;padding:11px 15px;background:#e5e9df;color:#16334a;font-weight:750;cursor:pointer;font-size:14px}.mem-panel .mem-primary{background:#237d6d;color:#fff}.mem-panel .mem-tabs{display:flex;gap:8px;overflow-x:auto;margin:20px 0;padding:3px}.mem-tabs button{white-space:nowrap}.mem-tabs button[aria-pressed=true]{background:#16334a;color:white}.mem-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:14px}.mem-card{background:#fffdf6;border:1px solid #ded9c9;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:10px}.mem-card h3{font-size:20px;line-height:1.15;margin:0}.mem-card .mem-picture{aspect-ratio:4/3;background:#eee7d6;display:grid;place-items:center;border-radius:13px;overflow:hidden;font-size:44px;position:relative}.mem-picture img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}.mem-card .mem-mark{display:flex;align-items:center;gap:8px;font-weight:800;color:#266d5e}.mem-mark input{width:22px;height:22px;accent-color:#237d6d}.mem-actions{display:flex;flex-wrap:wrap;gap:8px}.mem-actions input[type=file]{position:absolute;width:1px;height:1px;opacity:0}.mem-actions label:focus-within{outline:2px solid #ad7023}.mem-note{font-size:13px;color:#61727a}.mem-status{min-height:20px;color:#266d5e;font-weight:700}.mem-progress{background:#e4dfd0;height:9px;border-radius:20px;overflow:hidden}.mem-progress i{background:#237d6d;height:100%;display:block;transition:width .3s}.mem-export{margin:20px 0;display:flex;gap:10px;flex-wrap:wrap}.mem-panel button:disabled{opacity:.5;cursor:not-allowed}
@media(max-width:480px){.mem-panel{padding:16px 12px 40px}.mem-grid{grid-template-columns:1fr}.mem-card{padding:14px}.mem-panel h2{font-size:38px}}
</style><script>
(function(){
 if(typeof data==='undefined'||!Array.isArray(data))return;
 const selections=[[3,4,6,7,9,10,11],[1,2,5,7,8,9],[2,5,6,9,10,11],[4]];
 const labels=[['Barca','Submarino','CCBB','VLT e Uruguaiana','Planetário','Lagoa Rodrigo de Freitas','Árvore da Lagoa'],['Ponte Rio–Niterói','BioParque','AquaRio','Roda-gigante','Metrô','Play City'],['Fortaleza','Centro EcoCultural','Parque Orla Piratininga','Parque natalino','Campo de São Bento','Surpresa de Natal'],['Museu do Amanhã']];
 const entries=selections.flatMap((arr,d)=>arr.map((j,k)=>({id:String(d+1)+'-'+String(k+1).padStart(2,'0'),day:d,name:data[d].optional&&data[d].journalLabel?data[d].journalLabel:labels[d][k],optional:!!data[d].optional,icon:data[d].stops[data[d].optional?0:j]?.[1]||'✦'})));
 const dbp=new Promise((resolve,reject)=>{const r=indexedDB.open('family-adventure-memories-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('memories',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 const records=new Map(); let tab=0, urls=[], loaded=false, busy=false;
 function el(tag,cls,txt){const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x}
 function button(txt,fn,cls){const b=el('button',cls,txt);b.type='button';b.onclick=fn;return b}
 async function api(path,options){const r=await fetch('/henzo/records'+path,{cache:'no-store',...options});if(!r.ok)throw Error('album '+r.status);return r}
 async function localPut(entry){const db=await dbp;await new Promise((resolve,reject)=>{const t=db.transaction('memories','readwrite');t.objectStore('memories').put(entry);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
 async function localAll(){const db=await dbp;return await new Promise((resolve,reject)=>{const r=db.transaction('memories').objectStore('memories').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
 async function jpeg(file){let url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,2048/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('image')),'image/jpeg',.90))}finally{URL.revokeObjectURL(url)}}
 async function save(entry){const prior=records.get(entry.id);let saved=entry;
 if(entry.photo&&entry.photo!==prior?.photo){const blob=await jpeg(entry.photo);await api('/'+entry.id+'/photo',{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:blob});saved={...entry,photo:blob,originalName:entry.id+'.jpg',done:true}}
 else {await api('/'+entry.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({done:!!entry.done,removePhoto:!entry.photo&&!!prior?.photo})})}
 records.set(saved.id,saved);try{await localPut({...saved,cloud:true})}catch(e){}
 }
 async function removeRecord(id){await api('/'+id,{method:'DELETE'});records.delete(id);try{const db=await dbp;await new Promise((resolve,reject)=>{const t=db.transaction('memories','readwrite');t.objectStore('memories').delete(id);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}catch(e){}}
 async function resetJournal(){if(busy)return;if(!confirm('Apagar TODOS os carimbos e fotos do Modo viagem em todos os aparelhos? Exporte as fotos antes. Esta ação não pode ser desfeita. A foto da capa será mantida.'))return;busy=true;try{await api('',{method:'DELETE'});records.clear();try{const db=await dbp;await new Promise((resolve,reject)=>{const t=db.transaction('memories','readwrite');t.objectStore('memories').clear();t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}catch(e){}render();status('Registros apagados do álbum compartilhado.')}catch(e){status('Não consegui apagar os registros.')}finally{busy=false}}
 let oldLocal=[];
 async function load(){let local=[];try{local=await localAll()}catch(e){}const rows=await (await api('')).json();records.clear();for(let k=0;k<rows.length;k+=4){await Promise.all(rows.slice(k,k+4).map(async r=>{let item={id:r.id,done:r.done,at:r.at,originalName:r.name||r.id+'.jpg',cloud:true};if(r.hasPhoto)item.photo=await (await api('/'+r.id+'/photo')).blob();records.set(r.id,item)}))}oldLocal=local.filter(x=>!x.cloud&&x.photo&&!records.get(x.id)?.photo);loaded=true}
 async function importLocal(){if(busy||!oldLocal.length)return;if(!confirm('Enviar as fotos antigas deste aparelho para o álbum compartilhado?'))return;busy=true;try{for(const x of oldLocal){if(!records.get(x.id)?.photo)await save(x)}oldLocal=[];render();status('Fotos antigas enviadas para o álbum.')}catch(e){status('Não consegui enviar todas as fotos. Tente novamente.')}finally{busy=false}}
 const panel=el('section','mem-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Diário de viagem');document.body.append(panel);
 const home=document.getElementById('home'), passport=home?.querySelector('.passport');if(!passport)return;
 const launch=el('div','memory-launch');launch.append(button('📸 Modo viagem — registrar aventuras',()=>open(0),'mem-primary'));passport.after(launch);
 async function open(d){tab=d;panel.classList.add('active');document.body.style.overflow='hidden';try{await load();render();panel.scrollTop=0}catch(e){panel.replaceChildren(button('← Voltar',close),el('p','','Não foi possível acessar o álbum. Confira a conexão e tente novamente.'))}}
 function close(){panel.classList.remove('active');document.body.style.overflow='';urls.forEach(URL.revokeObjectURL);urls=[]}
 function status(msg){const s=panel.querySelector('.mem-status');if(s)s.textContent=msg}
 function download(blob,name){const u=URL.createObjectURL(blob),a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
 function filename(e,r){const ext=(r.photo.type||'').includes('png')?'png':(r.photo.type||'').includes('webp')?'webp':(r.photo.type||'').includes('heic')?'heic':(r.photo.type||'').includes('heif')?'heif':(r.photo.type||'').includes('jpeg')?'jpg':(r.originalName||'').split('.').pop().replace(/[^a-z0-9]/gi,'').slice(0,8)||'jpg';return e.id+'-'+e.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.'+ext}
 async function register(e,file){if(!file||busy)return;if(file.size>35*1024*1024){status('Foto muito grande. Selecione uma de até 35 MB.');return}busy=true;try{await save({id:e.id,done:true,photo:file,originalName:file.name,at:new Date().toISOString()});render();status('Carimbo conquistado! Foto guardada no álbum compartilhado.');}catch(err){status('Não foi possível guardar. Confira o espaço disponível e tente novamente.')}finally{busy=false}}
 function render(){
 urls.forEach(URL.revokeObjectURL);urls=[];panel.replaceChildren();
 const top=el('div','mem-top');top.append(button('← Voltar ao roteiro',close),el('span','mem-note','PASSAPORTE • MODO VIAGEM'));panel.append(top,el('h2','','Meu diário de aventuras'),el('p','','Marque cada descoberta e registre uma foto para colar no passaporte impresso.'));
 const required=entries.filter(e=>!e.optional),n=required.filter(e=>records.get(e.id)?.done).length,bonus=entries.filter(e=>e.optional&&records.get(e.id)?.done).length,p=el('div','mem-progress'),i=el('i');i.style.width=(100*n/Math.max(1,required.length))+'%';p.append(i);panel.append(el('p','mem-mark',n+' de '+required.length+' carimbos conquistados'+(bonus?' + bônus!':'')),p);
 const tabs=el('div','mem-tabs');data.forEach((d,i)=>{let b=button(d.day+(d.optional?' • Bônus':''),()=>{tab=i;render()});b.setAttribute('aria-pressed',String(tab===i));tabs.append(b)});panel.append(tabs);
 const grid=el('div','mem-grid');entries.filter(e=>e.day===tab).forEach(e=>{
 const rec=records.get(e.id),card=el('article','mem-card'),pic=el('div','mem-picture',e.icon);
 if(rec?.photo){const u=URL.createObjectURL(rec.photo);urls.push(u);const img=el('img');img.alt='Foto de '+e.name;img.src=u;img.onerror=()=>img.remove();pic.append(img)}
 card.append(pic,el('h3','',e.name),el('span','mem-note','Carimbo '+e.id+(rec?.done?' • Conquistado':'')));
 const mark=el('label','mem-mark'),check=el('input');check.type='checkbox';check.checked=!!rec?.done;check.onchange=async()=>{try{await save({...rec,id:e.id,done:check.checked});render()}catch(err){check.checked=!check.checked;status('Não foi possível salvar.')}};mark.append(check,document.createTextNode('Fiz essa aventura!'));card.append(mark);
 const actions=el('div','mem-actions');for(const [label,cam] of [['📷 Tirar foto',true],['Escolher foto',false]]){const l=el('label','mem-btn',label),f=el('input');f.type='file';f.accept='image/*';if(cam)f.setAttribute('capture','environment');f.onchange=()=>register(e,f.files?.[0]);l.append(f);actions.append(l)}
 if(rec?.photo){actions.append(button('Salvar foto',()=>download(rec.photo,filename(e,rec))),button('Remover foto',async()=>{if(!confirm('Remover a foto deste carimbo?'))return;try{await save({id:e.id,done:rec.done});render()}catch{status('Não consegui remover a foto.')}}))}
 if(rec&&(rec.done||rec.photo)){actions.append(button('Apagar registro',async()=>{if(busy||!confirm('Apagar este carimbo e sua foto em todos os aparelhos?'))return;busy=true;try{await removeRecord(e.id);render();status('Registro apagado.')}catch(err){status('Não consegui apagar o registro.')}finally{busy=false}}))}card.append(actions);grid.append(card)});panel.append(grid);
 const msg=el('p','mem-status');msg.setAttribute('role','status');panel.append(msg);
 const exp=el('div','mem-export');const b=button('⬇ Exportar todas as fotos (.zip)',exportZip,'mem-primary');b.disabled=!entries.some(e=>records.get(e.id)?.photo);exp.append(b);const reset=button('Limpar todos os registros',resetJournal);reset.disabled=!records.size;exp.append(reset);exp.append(button('Atualizar álbum',async()=>{try{await load();render();status('Álbum atualizado.')}catch(e){status('Não consegui atualizar.')}}));if(oldLocal.length)exp.append(button('Importar fotos antigas deste aparelho',importLocal));panel.append(exp,el('p','mem-note','Fotos e carimbos ficam no álbum privado compartilhado. Reabra o Modo viagem para atualizar os registros de outros aparelhos. Guarde também os originais na galeria e exporte o ZIP como cópia de segurança.'));
 }
 const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
 function crc(a){let n=0xffffffff;for(const x of a)n=table[(n^x)&255]^(n>>>8);return (n^0xffffffff)>>>0}
 async function exportZip(){if(busy)return;busy=true;status('Preparando arquivo…');try{
 const files=[];for(const e of entries){const rec=records.get(e.id);if(rec?.photo)files.push({name:filename(e,rec),bytes:new Uint8Array(await rec.photo.arrayBuffer())})}
 const enc=new TextEncoder(),manifest=entries.map(e=>({carimbo:e.id,experiencia:e.name,concluida:!!records.get(e.id)?.done,arquivo:records.get(e.id)?.photo?filename(e,records.get(e.id)):null}));files.push({name:'carimbos.json',bytes:enc.encode(JSON.stringify(manifest,null,2))});
 const chunks=[],central=[];let offset=0,csize=0;
 for(const f of files){const name=enc.encode(f.name),sum=crc(f.bytes),len=f.bytes.length,l=new Uint8Array(30+name.length),v=new DataView(l.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,sum,true);v.setUint32(18,len,true);v.setUint32(22,len,true);v.setUint16(26,name.length,true);l.set(name,30);chunks.push(l,f.bytes);
 const c=new Uint8Array(46+name.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,sum,true);w.setUint32(20,len,true);w.setUint32(24,len,true);w.setUint16(28,name.length,true);w.setUint32(42,offset,true);c.set(name,46);central.push(c);csize+=c.length;offset+=l.length+len;}
 const end=new Uint8Array(22),z=new DataView(end.buffer);z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,csize,true);z.setUint32(16,offset,true);download(new Blob([...chunks,...central,end],{type:'application/zip'}),'passaporte-fotos.zip');status('Arquivo preparado. Confira em Downloads/Arquivos antes de sair.')}catch(e){status('Não consegui exportar tudo. Salve as fotos individualmente.')}finally{busy=false}}
})();
</script>`;


const familyResetUI = `<style>
.family-reset{background:transparent;color:#8b5141;font-size:13px;font-weight:700;border:1px solid #d9c5b4;border-radius:12px;padding:9px 14px;cursor:pointer}.family-reset:hover{background:#f4e6d8}
</style><script>
(function(){
 if(typeof done==='undefined'||typeof openDay!=='function'||typeof renderHome!=='function')return;
 function resetButton(label,fn){const b=document.createElement('button');b.type='button';b.className='family-reset';b.textContent=label;b.onclick=fn;return b}
 function persist(next){try{localStorage.setItem('henzo-passaporte-2026',JSON.stringify(next));done=next;return true}catch(e){alert('Não consegui salvar a alteração neste navegador.');return false}}
 const originalRender=renderHome;
 renderHome=function(){originalRender();const b=document.getElementById('reset-preview-chapters');if(b)b.hidden=!done.length;};
 const passport=document.querySelector('#home .passport');
 if(passport){const box=document.createElement('div');box.style.cssText='display:flex;justify-content:flex-end;margin:8px 0';const b=resetButton('Zerar carimbos dos capítulos',()=>{if(!done.length)return;if(!confirm('Zerar os carimbos de visualização dos capítulos neste aparelho? As fotos e registros do Modo viagem serão mantidos.'))return;if(persist([]))renderHome()});b.id='reset-preview-chapters';b.hidden=!done.length;box.append(b);passport.after(box)}
 const originalOpen=openDay;
 openDay=function(i){originalOpen(i);const finish=document.querySelector('#detail .finish'),complete=document.getElementById('complete');if(!finish||!complete)return;const undo=resetButton('Desfazer carimbo deste dia',()=>{if(!done.includes(i))return;if(!confirm('Desfazer o carimbo deste capítulo? As fotos do Modo viagem não serão alteradas.'))return;if(persist(done.filter(x=>x!==i))){complete.textContent=data[i]?.optional?'Carimbar aventura bônus ✦':'Carimbar meu passaporte ✦';undo.hidden=true}});undo.hidden=!done.includes(i);finish.append(undo);complete.addEventListener('click',()=>{undo.hidden=!done.includes(i)})};
 renderHome();
})();
</script>`;

const familyMotionUI = `<style>
@keyframes familyPortraitFloat{0%,100%{transform:translateY(0) rotate(3deg)}50%{transform:translateY(-5px) rotate(2deg)}}
@keyframes familySparkleFloat{0%,100%{transform:translateY(0) scale(.9);opacity:.55}50%{transform:translateY(-8px) scale(1.1);opacity:1}}
@media(prefers-reduced-motion:no-preference){
.hero .family-portrait.visible{animation:familyPortraitFloat 5s ease-in-out infinite}
.family-sparkle{animation:familySparkleFloat 4s ease-in-out infinite}
.memory-launch button,.mem-panel button{transition:transform .18s ease,background-color .18s ease}
.memory-launch button:active,.mem-panel button:active{transform:scale(.97)}
}
.family-sparkle{position:absolute;pointer-events:none;z-index:0;color:#f5c665;font-size:22px;line-height:1;user-select:none}
</style><script>
(function(){
 const hero=document.getElementById('hero');
 if(hero){
 if(getComputedStyle(hero).position==='static')hero.style.position='relative';
 [['8%','12%','0s'],['87%','18%','-1.4s'],['76%','83%','-2.6s']].forEach(([x,y,delay])=>{const star=document.createElement('span');star.className='family-sparkle';star.setAttribute('aria-hidden','true');star.textContent='✦';star.style.left=x;star.style.top=y;star.style.animationDelay=delay;hero.append(star)});
 }
 function prepare(root){const imgs=root.matches?.('img')?[root]:root.querySelectorAll?.('img')||[];for(const img of imgs){if(!img.hasAttribute('decoding'))img.decoding='async';if(!img.closest('#hero')&&!img.hasAttribute('loading')&&img.getBoundingClientRect().top>innerHeight*1.3)img.loading='lazy'}}
 prepare(document);const observer=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)prepare(node)});observer.observe(document.body,{childList:true,subtree:true});
})();
</script>`;

// Keep chapter covers full-width on every viewport, including landscape tablets.
const familyChapterCoverUI = `<style id="family-chapter-cover-fix">
#home .days > .day:nth-child(-n+3){
  display:flex!important;flex-direction:column!important;align-items:stretch!important;
  width:100%;min-width:0;overflow:hidden;
}
#home .days > .day:nth-child(-n+3) > .pic{
  position:relative;box-sizing:border-box;align-self:stretch!important;
  width:100%!important;min-width:0!important;max-width:none!important;
  height:auto!important;min-height:0!important;max-height:none!important;
  aspect-ratio:16 / 9;flex:0 0 auto!important;
  background-size:cover!important;background-position:center!important;
}
#home .days > .day:nth-child(-n+3) > .pic > img{
  display:block;width:100%;height:100%;object-fit:cover;
}
#home .days > .day:nth-child(-n+3) > .day-copy{
  box-sizing:border-box;width:100%!important;min-width:0;max-width:none!important;
  align-self:stretch;flex:1 1 auto;
}
</style>`;

// Private preview content stays in the hosting environment. Apply an atomic set of
// literal edits; an invalid or stale patch never leaves partially changed HTML.
function patchedFamilyPreview(html) {
  if (!process.env.HENZO_PREVIEW_PATCHES) return html;
  try {
    const patches = JSON.parse(process.env.HENZO_PREVIEW_PATCHES);
    if (!Array.isArray(patches) || patches.length > 100) throw Error('invalid patches');
    let result = html;
    for (const pair of patches) {
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some(x => typeof x !== 'string') ||
          !pair[0] || !result.includes(pair[0])) throw Error('patch does not match');
      result = result.replace(pair[0], () => pair[1]);
    }
    for (const match of result.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/gi)) new Script(match[1]);
    console.info('Family preview: private edits applied and inline scripts parsed (' + patches.length + ' edits).');
    return result;
  } catch {
    console.error('Family preview patch could not be applied; original retained.');
    return html;
  }
}
const familyPreviewHTML = patchedFamilyPreview(process.env.HENZO_PREVIEW_HTML || '');

// The entry screen is a launcher, not a replacement for either application.
function lifeosLauncher(req, res, next) {
  if (!familyAlbumEnabled() || process.env.HENZO_PREVIEW_DISABLED === '1' || req.query.app === 'lifeos' || typeof req.query.modulo === 'string') return next();
  const tablet = req.path.startsWith('/tablet');
  const lifeosUrl = tablet ? '/tablet?app=lifeos' : '/?app=lifeos';
  henzoHeaders(res);
  res.type('html').send(`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="theme-color" content="#17384b"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=4"><link rel="icon" href="/favicon.ico">${tablet ? '<link rel="manifest" href="/tablet-manifest.webmanifest">' : ''}<title>LifeOS</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#f5f2e9;color:#17384b;font:16px/1.45 system-ui,-apple-system,sans-serif;padding:28px}main{width:min(100%,640px)}header{margin-bottom:28px}h1{font-size:clamp(30px,5vw,42px);letter-spacing:-.045em;line-height:1.1;margin:0 0 8px}p{margin:0;color:#52686e}.apps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.app{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding:24px 10px 20px;background:#fff;border:1px solid #e0e4dc;border-radius:22px;text-decoration:none;color:inherit;min-height:166px;box-shadow:0 5px 20px #17384b0a}.app:focus-visible{outline:3px solid #b98130;outline-offset:4px}.app:active{transform:scale(.98)}.app-icon{width:72px;height:72px;border-radius:19px;display:grid;place-items:center;background:#17384b;color:white;overflow:hidden}.app-icon img{width:100%;height:100%;object-fit:cover}.adventure .app-icon{background:#f3d58b;color:#17384b}.app strong{font-size:17px;letter-spacing:-.02em}.app small{font-size:12px;color:#52686e;line-height:1.3}.app svg{width:44px;height:44px}@media(max-width:340px){body{padding:16px}.apps{gap:8px}.app{padding:16px 6px}.app-icon{width:60px;height:60px}}
</style></head><body><main><header><h1>Olá! Por onde vamos?</h1><p>Escolha o que você quer acessar.</p></header><nav class="apps" aria-label="Aplicativos">
<a class="app" href="${lifeosUrl}"><span class="app-icon"><img src="/icon-192.png" alt=""></span><strong>LifeOS</strong><small>Casa, contas e rotina</small></a>
<a class="app adventure" href="/henzo"><span class="app-icon"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="5" width="30" height="38" rx="4"/><circle cx="24" cy="21" r="9"/><path d="M15 21h18M24 12c-5 5-5 13 0 18 5-5 5-13 0-18M18 35h12"/></svg></span><strong>Henzo no Rio</strong><small>Passaporte de aventuras</small></a>
</nav></main></body></html>`);
}
app.get(['/', '/index.html', '/tablet', '/tablet.html'], lifeosLauncher);

app.get('/henzo', (req, res, next) => {
  if (!familyAlbumEnabled()) return next();
  henzoHeaders(res);
  if (!henzoAuthorized(req)) return henzoGate(res, false, '/henzo');
  res.type('html').send(familyPreviewHTML.replace(/\bGustavo\b/g, 'Ghustavo').replace('</body>', familyPortraitUI + adventureJournalUI + familyResetUI + familyMotionUI + familyChapterCoverUI + '</body>'));
});

registrarRotasRetrospectiva(app);

app.use(express.static('public', {
  setHeaders(res, filePath) {
    if (/\.(?:html|js|css)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  },
}));

app.get('/config', (req, res) => {
  res.json({ supabaseUrl: config.supabaseUrl, supabaseAnonKey: config.supabaseAnonKey });
});

app.get('/saude', async (req, res) => {
  const banco = await testarConexao();
  res.status(banco.conectado ? 200 : 503).json({
    status: banco.conectado ? 'ok' : 'com problema',
    backend: 'vivo',
    banco: banco.conectado ? 'conectado' : 'desconectado',
    detalhe: banco.conectado ? undefined : banco.motivo,
    horario: new Date().toISOString(),
    versao: '0.36.1',
  });
});

// Tablet da Casa
app.get('/tablet', (req, res) => {
  res.sendFile('tablet.html', { root: './public' });
});

// Clima — para o tablet
app.get('/clima', async (req, res) => {
  const clima = await buscarClima();
  res.json(clima);
});

// Rotas dos Atalhos do iOS (Siri).
registrarRotasAtalhos(app);

// Entrada segura das contas detectadas no Gmail.
registrarRotasFinanceiroEmail(app);

// Acertos financeiros entre moradores.
registrarRotasAcertos(app);

// Ponte financeira com o Nordestrip.
registrarRotasIntegracaoNordestrip(app);

// Open Finance pessoal reaproveita as conexões Pluggy do Nordestrip.
registrarRotasOpenFinance(app);

// Modulo pessoal Ritmo: importacao de planos e recursos privados.
registrarRotasRitmo(app);

// Consulta autenticada das NFC-e lidas no modo Mercado e fallback por PDF textual.
registrarRotasNfce(app);
registrarRotasNfcePdf(app);

// Catálogo público de demonstrações de exercícios, com cache no servidor.
registrarRotasExerciciosMidia(app);

// Rotas do assistente de voz da Casa.
registrarRotasGumate(app);

app.listen(config.porta, '0.0.0.0', () => {
  console.log(`\nLifeOS v0.36.1 — porta ${config.porta}`);
  console.log(`Gumate: ${config.gumateEnabled ? 'habilitado' : 'desabilitado'}\n`);
});
