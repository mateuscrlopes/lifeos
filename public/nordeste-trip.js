import { icon } from './ui/icons.js?v=2';
// Nordeste Trip — central independente. Dados e PDFs são protegidos por RLS;
// nenhum comprovante é incluído no bundle, cache local ou serviço público.
const ROOT = 'nordeste-trip-root';
const TABLE = 'nordeste_trip_';
const MAX_BYTES = 5 * 1024 * 1024;
const sections = [['hospedagens','Hospedagens'],['bagagens','Guarda-volumes'],['logistica','Logística'],['passagens','Passagens compradas']];
let ctx = null, authId = null, generation = 0, subscription = null, view = 'resumo', active = false;
let activityChecks = new Map(); let tasks = [], days = [], tickets = [], selectedDay = null, timelineTimer = null;
const localDay = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const localTime = () => new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
const diaAtual = () => days.find(d=>d.day===selectedDay) || days.find(d=>d.day===localDay()) || days.find(d=>d.day>=localDay()) || days.at(-1);
const money = n => Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const urls = new Set();
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const date = s => s ? s.slice(0,10).split('-').reverse().slice(0,2).join('/') : 'A confirmar';
const button = (text, action, cls='nt-btn') => { const b=el('button',cls,text); b.type='button'; b.addEventListener('click',action); return b; };
const root = () => document.getElementById(ROOT);
const content = () => document.getElementById('nt-content');
function link(text,url) { try { const u=new URL(url); if(u.protocol!=='https:') return null; const a=el('a','nt-link',text); a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a; } catch {return null;} }
function status(msg, error=false) { const n=document.getElementById('nt-status'); if(n){n.textContent=msg;n.classList.toggle('nt-error',error);} }
const navItems=[['resumo','Resumo','house'],['roteiro','Roteiro','map'],['gastos','Gastos','wallet'],['fechar','Fechar dia','calendarCheck']];
let priorInert=new Map(), opener=null, photos={}, photoPromise=null;
function glyph(name,size=19){const n=el('span','nt-glyph');n.innerHTML=icon(name,size);return n;}
function iconButton(label,name,action,cls='nt-btn'){const b=button('',action,cls);b.append(glyph(name),el('span','',label));return b;}
function changeView(key){view=key;render();root()?.querySelector('.nt-panel')?.scrollTo(0,0);}
function loadPhotos(){if(!photoPromise)photoPromise=import('./nordestrip-photos.js?v=1').then(m=>{photos=m.destinationPhotos;if(active&&view==='resumo')render();}).catch(()=>{});}
function cleanup() { selectTrip(false);generation++; authId=null;view='resumo';selectedDay=null;window.dispatchEvent(new CustomEvent('lifeos:nordestrip-banner',{detail:null}));tasks=[];days=[];tickets=[];activityChecks.clear();for(const u of urls)URL.revokeObjectURL(u);urls.clear();root()?.remove();}
function selectTrip(show){
  const r=root();if(!r)return;
  if(show===active)return;
  active=show;r.hidden=!show;
  if(show){
    opener=document.activeElement;priorInert.clear();
    for(const child of r.parentElement.children)if(child!==r){priorInert.set(child,child.inert);child.inert=true;}
    view='resumo';render();loadPhotos();refresh();r.querySelector('.nt-back').focus();
    timelineTimer=setInterval(()=>{if(active&&document.visibilityState==='visible')updateNext();},30000);
  }else{
    clearInterval(timelineTimer);timelineTimer=null;
    for(const [node,value] of priorInert)node.inert=value;priorInert.clear();
    opener?.focus?.();opener=null;
  }
}
function mount(){
  const pane=document.getElementById('telaApp');if(!pane||root())return;
  if(!document.getElementById('nt-css')){const css=el('link');css.id='nt-css';css.rel='stylesheet';css.href='/nordeste-trip.css?v=3';document.head.append(css);}
  const r=el('section','nt-root');r.id=ROOT;r.hidden=true;r.setAttribute('aria-label','Nordestrip');
  const nav=el('header','nt-workspace');nav.append(iconButton('LifeOS','back',()=>selectTrip(false),'nt-back'),el('span','nt-workspace-current','Nordestrip'));
  const panel=el('main','nt-panel');
  const shell=el('div','nt-shell');
  const hero=el('header','nt-hero');hero.id='nt-hero';shell.append(hero);
  const tabs=el('nav','nt-tabs');tabs.setAttribute('aria-label','Seções da viagem');
  const foot=el('nav','nt-bottom');foot.setAttribute('aria-label','Navegação Nordestrip');
  for(const [key,label,name] of navItems){
    const b=button(label,()=>changeView(key),'nt-tab');b.dataset.ntView=key;tabs.append(b);
    const f=iconButton(label,name,()=>changeView(key),'nt-bottom-btn');f.dataset.ntView=key;foot.append(f);
  }
  shell.append(tabs);
  const feedback=el('div','nt-status');feedback.id='nt-status';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');shell.append(feedback);
  const body=el('div','nt-content');body.id='nt-content';shell.append(body);
  shell.append(button('Atualizar dados',()=>refresh(),'nt-refresh'));panel.append(shell);
  r.append(nav,panel,foot);pane.append(r);
  r.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();selectTrip(false);}});
}
async function ready(){
  const current=window.lifeosContext?.supa;
  if(!current)return;
  cleanup();ctx=current;
  if(subscription){subscription.unsubscribe();subscription=null;}
  const token=generation;
  subscription=ctx.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')cleanup();}).data.subscription;
  const {data:session}=await ctx.auth.getSession();
  if(token!==generation||!session?.session?.user?.id)return;
  const id=session.session.user.id;
  const {data,error}=await ctx.from(TABLE+'members').select('auth_id').eq('auth_id',id).maybeSingle();
  if(token!==generation||error||!data)return;
  authId=id;mount();window.dispatchEvent(new CustomEvent('lifeos:nordestrip-banner',{detail:{enabled:true}}));
}
async function refresh(){
  if(!authId||!active)return;
  const token=generation;
  status('Atualizando…');
  const results=await Promise.all([
    ctx.from(TABLE+'tasks').select('*').order('sort_order'),
    ctx.from(TABLE+'days').select('*').order('day'),
    ctx.from(TABLE+'tickets').select('id,owner_id,shared,travel_date,route,kind,details,personal_note,purchased,filename').order('travel_date').order('id'),
    ctx.from(TABLE+'activity_checks').select('day,activity_key,done').eq('auth_id',authId)
  ]);
  if(token!==generation||!authId||!active)return;
  if(results.slice(0,3).some(r=>r.error)){status('Não foi possível carregar a viagem. Toque em Atualizar dados.',true);return;}
  [tasks,days,tickets]=results.slice(0,3).map(r=>r.data||[]);
  activityChecks=new Map((results[3].data||[]).map(r=>[r.day+'|'+r.activity_key,r.done]));
  render();status('');
}
function render(){
  if(!active||!authId||!content())return;
  const currentView=['pendencias','passagens'].includes(view)?'roteiro':view;
  for(const b of root().querySelectorAll('[data-nt-view]')){const yes=b.dataset.ntView===currentView;b.classList.toggle('nt-selected',yes);b.setAttribute('aria-current',yes?'page':'false');}
  const d=diaAtual(),hero=document.getElementById('nt-hero');hero.replaceChildren();
  const topline=el('div','nt-hero-top');const mark=el('div','nt-hero-mark');mark.append(glyph('palm',20),el('span','','LifeOS / Viagens'));topline.append(mark,el('span','nt-hero-pill',d?'Dia '+(days.indexOf(d)+1)+' de '+days.length:'01–19 jan'));hero.append(topline,el('h1','nt-hero-title','Nordestrip'),el('p','nt-hero-sub','Mat & Gustavo'+(d?' · '+d.city:'')));
  const forecast=el('div','nt-weather');forecast.append(glyph('cloudSun',21),el('span','',detailsFor(d).forecast||'Previsão a atualizar'));hero.append(forecast);
  content().replaceChildren();
  if(view==='resumo')renderSummary();
  else if(view==='gastos')renderMoney();
  else if(view==='fechar')renderClose();
  else if(view==='roteiro')renderDays();
  else {content().append(iconButton('Voltar ao roteiro','back',()=>changeView('roteiro')));if(view==='passagens')renderTickets();else renderTasks();}
}
async function update(table,id,payload){
  const token=generation;
  const result=await ctx.from(TABLE+table).update(payload).eq('id',id).select('id').single();
  if(token!==generation) return false;
  if(result.error||!result.data){status('Não foi possível salvar. Verifique sua sessão e tente novamente.',true);return false;}
  await refresh();return true;
}
function taskCard(t){
  const box=el('article','nt-item'+(t.done?' nt-done':''));
  const row=el('div','nt-task-row');const check=el('input','nt-check');check.type='checkbox';check.checked=t.done;check.setAttribute('aria-label',t.title);
  check.addEventListener('change',async()=>{check.disabled=true;const ok=await update('tasks',t.id,{done:check.checked});if(!ok){check.checked=t.done;check.disabled=false;}});
  const group=el('div','nt-copy');group.append(el('strong','nt-title',t.title),el('p','nt-meta',t.detail));row.append(check,group);box.append(row);
  if(t.source_url){const a=link('Consultar fonte / contato',t.source_url);if(a)box.append(a);}
  const details=el('details','nt-note');details.append(el('summary','',t.note?'Anotação / reserva':'Adicionar anotação'));
  const note=el('textarea','nt-textarea');note.maxLength=2000;note.rows=3;note.value=t.note;note.placeholder='Hotel escolhido, confirmação, custo ou próximos passos…';
  details.append(note,button('Salvar anotação',async()=>{await update('tasks',t.id,{note:note.value.trim()});}));box.append(details);
  return box;
}
function renderTasks(){
  const body=content();
  for(const [key,label] of sections){
    const list=tasks.filter(t=>t.category===key).sort((a,b)=>Number(a.done)-Number(b.done)||a.sort_order-b.sort_order);
    const group=el(key==='passagens'?'details':'section','nt-group');
    const heading=el(key==='passagens'?'summary':'h3','nt-group-title',label+' · '+list.filter(t=>t.done).length+'/'+list.length);
    group.append(heading); if(key==='passagens')group.open=list.some(t=>!t.done);
    for(const t of list)group.append(taskCard(t));body.append(group);
  }
}
function renderDays(){
  const body=content(),d=diaAtual();if(!d){body.append(el('p','nt-meta','Carregando roteiro…'));return;}
  body.append(dayPicker(d));
  const heading=el('div','nt-date-row');heading.append(el('h2','nt-section-heading',d.city),el('span','nt-pill',date(d.day)));body.append(heading);
  const timeline=card('Programação','task');const events=timelineFor(d);
  if(!events.length)timeline.append(el('p','nt-meta',d.plan));
  else for(const [index,t] of events.entries()){
    const row=el('div','nt-step');const copy=el('div','nt-copy');const title=el('strong','nt-title',t.activity);const label=el('span','nt-meta');label.dataset.ntTime=t.time||'';
    const activityKey=String(t.id||t.time+'|'+t.activity).slice(0,500);const k=d.day+'|'+activityKey;const cb=el('input','nt-check');cb.type='checkbox';cb.checked=!!activityChecks.get(k);cb.setAttribute('aria-label','Marcar atividade realizada: '+t.activity);label.dataset.ntChecked=String(cb.checked);label.textContent=cb.checked?'Realizado':'Previsto';cb.addEventListener('change',async()=>{const token=generation;const done=cb.checked;cb.disabled=true;const {error}=await ctx.from(TABLE+'activity_checks').upsert({day:d.day,auth_id:authId,activity_key:activityKey,done},{onConflict:'day,auth_id,activity_key'});if(token!==generation)return;if(error){cb.checked=!done;status('Não foi possível salvar a confirmação.',true);}else{activityChecks.set(k,done);label.dataset.ntChecked=String(done);label.textContent=done?'Realizado':'Previsto';updateNext();}cb.disabled=false;});
    copy.append(title,label);row.append(el('span','nt-date',t.time||'A definir'),copy,cb);timeline.append(row);
  } body.append(timeline);

  updateNext();
  const info=detailsFor(d);const p=card('Pendências e logística','task');if(info.transport)p.append(el('p','nt-meta',info.transport));if(info.pending)p.append(el('p','nt-meta',info.pending));for(const t of tasks.filter(t=>!t.done&&t.due_date===d.day))p.append(taskCard(t));p.append(button('Todas as pendências',()=>changeView('pendencias')),button('Passagens e comprovantes',()=>changeView('passagens')));body.append(p);
  const all=el('details','nt-central-card');all.append(el('summary','nt-title','Todos os dias da viagem'));for(const item of days){const b=button(date(item.day)+' · '+item.city,()=>{selectedDay=item.day;changeView('roteiro');},'nt-day-choice');all.append(b);}body.append(all);
}

function card(title, iconName) {
  const node=el('section','nt-central-card');
  const heading=el('h3','nt-central-heading'); const pict=el('span','nt-central-icon'); pict.innerHTML=icon(iconName,19);heading.append(pict,document.createTextNode(title)); node.append(heading); return node;
}
function openAcertos(){
  selectTrip(false);window.trocarAba?.('financeiro');
  window.dispatchEvent(new CustomEvent('lifeos:financeiro-shell-ir',{detail:{secao:'acertos'}}));
}
function detailsFor(d){return d?.detail && typeof d.detail==='object'?d.detail:{};}
function timelineFor(d){const ts=detailsFor(d).timeline;return Array.isArray(ts)?ts.filter(t=>t&&typeof t.activity==='string'):[];}
function updateNext(){
  const d=diaAtual(),node=document.getElementById('nt-next-activity'); if(!d)return;
  const now=localTime(),today=localDay(),events=timelineFor(d);
  const next=d.day<today?null:events.find(t=>/^\d\d:\d\d$/.test(t.time)&&(d.day>today||t.time>=now));
  if(node)node.textContent=next?next.time+' · '+next.activity:events.length?'Revisar atividades e pendências do dia':'Cronograma detalhado aguardando importação';
  const time=document.getElementById('nt-current-time');if(time)time.textContent=d.day===today?'Agora · '+now:'Dia selecionado';
  for(const label of content()?.querySelectorAll('[data-nt-time]')||[]){
    const past=d.day<today||(d.day===today&&label.dataset.ntTime<now);
    if(label.dataset.ntChecked!=='true')label.textContent=past?'Horário passou · confirmar':'Previsto';
  }
}
function dayPicker(d){
  const field=el('label','nt-day-picker','Dia da viagem');const select=el('select','nt-select');
  for(const item of days){const option=el('option','',date(item.day)+' · '+item.city);option.value=item.day;option.selected=item.day===d?.day;select.append(option);}
  select.addEventListener('change',()=>{selectedDay=select.value;render();});field.append(select);return field;
}
function budgetTiles(d){
  const grid=el('div','nt-budget-grid'), amount=detailsFor(d).budget?.perPerson;
  for(const [person,cap] of [['Mat',amount],['Gustavo',amount]]){
    const tile=el('div','nt-budget-tile');tile.append(el('span','nt-budget-person',person),el('strong','nt-budget-amount',Number.isFinite(cap)?money(cap):'A definir'),el('span','nt-meta','Teto sugerido do dia'));grid.append(tile);
  }return grid;
}
function destinationPhoto(d){
  const city=d.city.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,'-');
  const key=Object.keys(photos).find(k=>city.includes(k))||(d.day.endsWith('-01')?'guarulhos':null),p=photos[key];if(!p)return null;
  const fig=el('figure','nt-photo');const im=el('img','nt-destination-image');im.src=p.src;im.alt=d.city;im.decoding='async';
  const caption=el('figcaption','nt-photo-credit');const a=link('Foto: '+p.author+' · '+p.license,p.source);if(a)caption.append(a);const l=link('Licença',p.licenseUrl);if(l)caption.append(l);fig.append(im,caption);return fig;
}
function recRow(name,title,value){const row=el('div','nt-recommendation');const ico=el('span','nt-rec-icon');ico.append(glyph(name,20));const copy=el('div','nt-copy');copy.append(el('strong','nt-title',title),el('p','nt-meta',value));row.append(ico,copy);return row;}
function renderSummary(){
  const body=content(),d=diaAtual();if(!d){body.append(el('p','nt-meta','Carregando roteiro…'));return;}
  const info=detailsFor(d),photo=destinationPhoto(d);if(photo)body.append(photo);
  const heading=el('div','nt-date-row');const formatted=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(d.day+'T12:00:00Z'));heading.append(el('h2','nt-section-heading',formatted[0].toUpperCase()+formatted.slice(1)),el('span','nt-pill',d.city));body.append(heading,dayPicker(d),budgetTiles(d));
  const next=el('section','nt-next-card');const top=el('div','nt-next-top');top.append(glyph('clock'),el('strong','','Próxima atividade'));const stamp=el('span','nt-next-status');stamp.id='nt-current-time';top.append(stamp);
  const activity=el('strong','nt-next-activity');activity.id='nt-next-activity';next.append(top,activity,iconButton('Ver programação','chevron',()=>changeView('roteiro'),'nt-text-action'));body.append(next);
  const rec=card('Recomendações do dia','sparkles');
  rec.append(recRow('shirt','O que vestir',info.clothing||'Vestuário a confirmar'),recRow('luggage','Logística',info.transport||d.plan||'Consulte o roteiro'),recRow('cloudSun','Se chover',info.rain||'Alternativa a confirmar'));body.append(rec);
  body.append(iconButton('Registrar despesa','plus',()=>changeView('gastos'),'nt-btn nt-primary nt-wide'));updateNext();
}
function renderMoney(){
  const body=content(),d=diaAtual();if(d)body.append(dayPicker(d),budgetTiles(d));
  const b=card('Gastos do dia','wallet');b.append(el('p','nt-meta','Os valores acima são tetos planejados, não saldos bancários. As despesas reais estão no financeiro.'));body.append(b);
  const c=card('Acertos da viagem','swap');c.append(el('p','nt-meta','Registre transporte, alimentação, passeios e outros gastos no financeiro do LifeOS, com a divisão entre Mat e Gustavo.'),iconButton('Registrar em Acertos','plus',openAcertos,'nt-btn nt-primary'));body.append(c);
}
function renderClose(){
  const body=content(),d=diaAtual();if(d)body.append(dayPicker(d),budgetTiles(d));const c=card('Fechamento do dia','calendarCheck');
  const events=timelineFor(d);const done=events.filter(t=>activityChecks.get(d?.day+'|'+String(t.id||t.time+'|'+t.activity).slice(0,500))).length;
  c.append(el('strong','nt-budget-amount',done+' de '+events.length),el('p','nt-meta','Atividades confirmadas por você'),button('Revisar programação',()=>changeView('roteiro')));body.append(c);
  const b=card('Economia do dia','wallet');b.append(el('p','nt-meta','O fechamento financeiro e a redistribuição dependem de conferir os gastos reais no LifeOS.'),button('Revisar Acertos',openAcertos));body.append(b);
}
window.addEventListener('lifeos:nordestrip-open',()=>{if(authId)selectTrip(true);});

function toBase64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=reject;r.onload=()=>resolve(String(r.result).split(',')[1]);r.readAsDataURL(file);});}
async function upload(file,t){
  if(!file)return;
  if(file.size>MAX_BYTES||file.size<5||(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf')){status('Escolha um PDF de até 5 MB.',true);return;}
  const token=generation;
  try {
    if(await file.slice(0,5).text()!=='%PDF-'){status('O arquivo não é um PDF válido.',true);return;}
    const encoded=await toBase64(file);
    if(token!==generation||!authId)return;
    status('Anexando PDF…');
    await update('tickets',t.id,{filename:file.name.slice(0,220),pdf_base64:encoded});
  }catch{ if(token===generation)status('Não foi possível ler o PDF.',true);}
}
async function getPdf(t,download){
  const token=generation;
  const tab=download?null:window.open('about:blank','_blank');
  if(tab)tab.opener=null;
  status('Preparando PDF…');
  try{
    const {data,error}=await ctx.from(TABLE+'tickets').select('filename,pdf_base64').eq('id',t.id).single();
    if(token!==generation||!authId){tab?.close();return;}
    if(error||!data?.pdf_base64)throw Error('PDF indisponível');
    const bytes=Uint8Array.from(atob(data.pdf_base64),c=>c.charCodeAt(0));
    const u=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));urls.add(u);
    if(tab)tab.location.href=u;
    else {const a=el('a');a.href=u;a.download=data.filename||'passagem.pdf';document.body.append(a);a.click();a.remove();}
    setTimeout(()=>{URL.revokeObjectURL(u);urls.delete(u);},120000);status('');
  }catch{tab?.close();if(token===generation)status('Não foi possível abrir o PDF.',true);}
}
function ticketCard(t){
  const card=el('article','nt-item');
  const row=el('div','nt-ticket-top');row.append(el('span','nt-pill',t.kind+' · '+(t.route==='Salvador → Vitória'?'data a confirmar':date(t.travel_date))),el('span',t.filename?'nt-good':'nt-warning',t.filename?'PDF anexado':'PDF pendente'));card.append(row);
  card.append(el('strong','nt-title',t.route),el('p','nt-meta',t.details));
  if(t.shared)card.append(el('p','nt-meta','Comprovante da ida · compartilhado entre os dois logins.'));
  const actions=el('div','nt-actions');
  if(t.filename){actions.append(button('Abrir PDF',()=>getPdf(t,false)),button('Baixar',()=>getPdf(t,true)));}
  if(t.owner_id===authId){
    const file=el('input');file.type='file';file.accept='application/pdf,.pdf';file.hidden=true;file.addEventListener('change',()=>upload(file.files?.[0],t));actions.append(button(t.filename?'Trocar PDF':'Anexar PDF',()=>file.click(),t.filename?'nt-btn':'nt-btn nt-primary'),file);
  }
  card.append(actions);
  if(t.filename)card.append(el('p','nt-file',t.filename));
  if(t.owner_id===authId&&!t.shared){
    const note=el('details','nt-note');note.append(el('summary','',t.personal_note?'Dados / confirmação':'Adicionar dados da passagem'));
    if(t.personal_note){for(const match of t.personal_note.matchAll(/https:\/\/[^\s]+/g)){const a=link('Abrir confirmação',match[0]);if(a)note.append(a);}}
    const input=el('textarea','nt-textarea');input.value=t.personal_note;input.rows=3;input.maxLength=2000;input.placeholder='Horário, assento, localizador e observações pessoais…';
    note.append(input,button('Salvar dados',()=>update('tickets',t.id,{personal_note:input.value.trim()})));card.append(note);
  }
  return card;
}
function renderTickets(){
  const body=content();body.append(el('p','nt-privacy','Somente você vê seus bilhetes individuais. A ida de avião é compartilhada pelos dois.'));
  for(const t of tickets)body.append(ticketCard(t));
  if(!tickets.length)body.append(el('p','nt-meta','Nenhum comprovante disponível para este login.'));
}
window.addEventListener('lifeos:ready',()=>{ready().catch(()=>{});});
if(window.lifeosContext?.supa)ready().catch(()=>{});
