// Retrospectiva anual: módulo mobile autônomo, sem dados pessoais no bundle.
const API='/api/celebration/annual';
const id='lifeos-annual-celebration';
const nf=new Intl.NumberFormat('pt-BR');
let payload=null, dialog=null, launcher=null, index=0, auth=null, loading=false, userKey='', audio=null, musicTimer=null, mute=false, cycle=0, animation=0, activeRequest=0;
const $=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
function button(cls,label,action,aria){const el=$('button',cls,label);el.type='button';if(aria)el.setAttribute('aria-label',aria);el.addEventListener('click',action);return el;}
function clearAudio(){if(musicTimer){clearInterval(musicTimer);musicTimer=null;}if(audio){audio.close().catch(()=>{});audio=null;}cycle=0;}
function tone(freq,at,len,vol,type='sine'){if(!audio||mute)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;o.connect(g);g.connect(audio.destination);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(vol,at+.025);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.start(at);o.stop(at+len+.02);}
function beat(){if(!audio||mute||audio.state!=='running')return;const now=audio.currentTime+.04;const chords=[[220,261.63,329.63,392],[196,246.94,293.66,349.23],[174.61,220,261.63,329.63],[196,233.08,293.66,349.23]];
const c=chords[cycle++%4];[0,2,1,3,2,1].forEach((v,i)=>tone(c[v]*2,now+i*.28,.61,.025,'sine'));tone(c[0]/2,now,.83,.042,'triangle');tone(c[0]/2,now+.84,.42,.024,'triangle');}
function startAudio(){mute=false;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;audio=new A();audio.resume().then(()=>{beat();musicTimer=setInterval(beat,1680);}).catch(()=>{});}catch{}}
function reveal(kind){if(!audio||mute)return;const t=audio.currentTime+.02;const f=kind==='hearts'?[523.25,659.25,783.99,1046.5]:kind==='laugh'?[392,587.33,783.99]:[440,554.37,659.25];f.forEach((v,i)=>tone(v,t+.085*i,.46,.035,'sine'));}
function toggleSound(btn){mute=!mute;btn.textContent=mute?'♪̸':'♪';btn.setAttribute('aria-label',mute?'Ativar som':'Silenciar som');btn.setAttribute('aria-pressed',String(mute));if(audio){if(mute)audio.suspend().catch(()=>{});else audio.resume().catch(()=>{});}else if(!mute)startAudio();}
function close(){cancelAnimationFrame(animation);clearAudio();if(dialog?.open)dialog.close();dialog?.remove();dialog=null;if(payload)showLauncher();}
function cleanup(){activeRequest++;payload=null;userKey='';close();launcher?.remove();launcher=null;}
function showLauncher(){if(!payload||launcher)return;launcher=button('annual-launcher','♡ '+payload.title,openInvite);document.body.append(launcher);}
function initDialog(){if(dialog){dialog.replaceChildren();return dialog;}dialog=$('dialog','annual-wrap');dialog.id=id;dialog.setAttribute('aria-label',payload.title);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('click',e=>{if(e.target===dialog)close();});document.body.append(dialog);dialog.showModal();return dialog;}
function pic(cls,src=payload.photo){const img=$('img',cls);img.alt='Foto de vocês';img.src=src||'';img.onerror=()=>img.remove();return img;}
function openInvite(){if(!payload)return;launcher?.remove();launcher=null;const d=initDialog(), c=$('section','annual-invite');c.append($('div','annual-kicker',payload.preview?'LifeOS • Prévia privada':(payload.eyebrow||'LifeOS • Uma história especial')));if(payload.photo)c.append(pic(''));c.append($('h2','',payload.title),$('p','',payload.subtitle),button('annual-btn', 'Começar nossa retrospectiva',()=>{startAudio();index=0;render();}),button('annual-btn subtle','Agora não',()=>{markSeen();close();}));d.append(c);}
function markSeen(){try{localStorage.setItem(id+':'+userKey+(payload?.preview?':preview':''),'1');}catch{}}
function counted(el,n){cancelAnimationFrame(animation);if(matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=nf.format(n);return;}
const start=performance.now();const update=t=>{const p=Math.min(1,(t-start)/1160);el.textContent=nf.format(Math.round(n*(1-Math.pow(1-p,3))));if(p<1)animation=requestAnimationFrame(update);};animation=requestAnimationFrame(update);}
const palettes=[['#1d102c','#9e4379','#5a317f','#ffc9d8'],['#140e33','#3a58ae','#9e3079','#e8d4ff'],['#2d0b21','#b62766','#7d1c52','#ffd0dd'],['#221135','#ac5960','#bc6a26','#ffe2a5'],['#101c36','#2555ae','#502c7e','#a7e6ff'],['#252015','#a05733','#763465','#ffe0aa'],['#15182e','#753468','#2a668a','#eaceff']];
function step(dir){const next=index+dir;if(next<0)return;if(next>=payload.chapters.length){markSeen();close();return;}index=next;render();}
function render(){
 if(!payload)return;const d=initDialog(), ch=payload.chapters[index], p=palettes[(ch.palette??index)%palettes.length];
 const story=$('section','annual-story');['--scene','--glow','--glow2','--accent'].forEach((key,i)=>story.style.setProperty(key,p[i]));
 const top=$('div','annual-top'), progress=$('div','annual-progress');progress.setAttribute('aria-hidden','true');payload.chapters.forEach((_,i)=>progress.append($('i',i===index?'now':i<index?'done':'')));
 const sound=button('annual-icon',mute?'♪̸':'♪',()=>toggleSound(sound),mute?'Ativar som':'Silenciar som');sound.setAttribute('aria-pressed',String(mute));top.append(progress,sound,button('annual-icon','×',()=>{markSeen();close();},'Fechar retrospectiva'));story.append(top);
 const orbit=$('div','annual-orbit');orbit.setAttribute('aria-hidden','true');const symbols=ch.effect==='hearts'?['♥','♡','♥','♡']:ch.effect==='laugh'?['✦','😂','✺','♡']:ch.effect==='call'?['♪','✦','·','♡']:['✦','✧','·','♡'];for(let i=0;i<19;i++){const part=$('span','annual-particle',symbols[i%symbols.length]);part.style.setProperty('--left',((i*37+7)%100)+'%');part.style.setProperty('--size',(14+(i*11)%35)+'px');part.style.setProperty('--duration',(5+(i%6))+'s');part.style.setProperty('--delay',(-i*.42)+'s');orbit.append(part);}story.append(orbit);
 const stage=$('div','annual-stage'), content=$('article','annual-content');content.append($('div','annual-kicker',ch.label||'Nossos 365 dias'));
 if(ch.photo){const src=typeof ch.photo==='string'?ch.photo:payload.photo;if(src)content.append(pic('annual-hero',src));}
 if(ch.title)content.append($('h2','annual-title',ch.title));
 let metric;if(Number.isFinite(ch.number)){metric=$('div','annual-metric','0');metric.setAttribute('aria-label',nf.format(ch.number));content.append(metric);}else if(ch.big)content.append($('div','annual-metric',ch.big));
 if(ch.unit)content.append($('div','annual-unit',ch.unit));
 if(ch.body)content.append($('p','',ch.body));
 if(ch.quote){const q=$('div','annual-quote','“'+ch.quote+'”');if(ch.credit)q.append($('cite','',ch.credit));content.append(q);}
 if(Array.isArray(ch.pair)){const pair=$('div','annual-pair');for(const item of ch.pair.slice(0,2)){const e=$('div','annual-mini');e.append($('b','',typeof item.value==='number'?nf.format(item.value):item.value),$('span','',item.label));pair.append(e);}content.append(pair);}
 if(ch.note)content.append($('p','annual-note',ch.note)); stage.append(content);story.append(stage);
 const foot=$('div','annual-footer'), back=button('annual-icon','‹',()=>step(-1),'Voltar');back.disabled=index===0;back.style.opacity=index===0?'0.35':'1';foot.append(back,button('annual-btn',index===payload.chapters.length-1?'Guardar esse momento':'Continuar',()=>step(1)),$('span','annual-count',(index+1)+' / '+payload.chapters.length));story.append(foot);d.append(story);
 if(metric)counted(metric,ch.number);reveal(ch.effect);
}
async function check(){
 if(loading||payload||document.hidden||!window.lifeosContext?.supa)return;loading=true;const request=activeRequest;try{
 const supa=window.lifeosContext.supa;if(auth!==supa){auth=supa;auth.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')cleanup();});}
 const {data}=await supa.auth.getSession();if(!data?.session)return;const sess=data.session;
 const res=await fetch(API,{headers:{Authorization:'Bearer '+sess.access_token},cache:'no-store'});if(!res.ok||request!==activeRequest)return;const next=await res.json();if(request!==activeRequest||!Array.isArray(next.chapters)||!next.chapters.length)return;
 payload=next;userKey=sess.user.id;let seen=false;try{seen=localStorage.getItem(id+':'+userKey+(payload?.preview?':preview':''))==='1';}catch{}
 if(seen)showLauncher();else openInvite();
 }catch{}finally{loading=false;}
}
window.addEventListener('lifeos:ready',check);
window.addEventListener('focus',check);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio)audio.suspend().catch(()=>{});else if(audio&&!mute)audio.resume().catch(()=>{});check();});
window.setInterval(check,60000);
window.addEventListener('keydown',e=>{if(!dialog?.open||!dialog.querySelector('.annual-story'))return;if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);});
