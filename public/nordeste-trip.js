// Nordeste Trip — módulo de Tarefas. Dados e PDFs são protegidos por RLS;
// nenhum comprovante é incluído no bundle, cache local ou serviço público.
const ROOT = 'nordeste-trip-root';
const TABLE = 'nordeste_trip_';
const MAX_BYTES = 5 * 1024 * 1024;
const sections = [['hospedagens','Hospedagens'],['bagagens','Guarda-volumes'],['logistica','Logística'],['passagens','Passagens compradas']];
let ctx = null, authId = null, generation = 0, subscription = null, view = 'pendencias', active = false;
let tasks = [], days = [], tickets = [];
const urls = new Set();
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const date = s => s ? s.slice(0,10).split('-').reverse().slice(0,2).join('/') : 'A confirmar';
const button = (text, action, cls='nt-btn') => { const b=el('button',cls,text); b.type='button'; b.addEventListener('click',action); return b; };
const root = () => document.getElementById(ROOT);
const content = () => document.getElementById('nt-content');
function link(text,url) { try { const u=new URL(url); if(u.protocol!=='https:') return null; const a=el('a','nt-link',text); a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a; } catch {return null;} }
function status(msg, error=false) { const n=document.getElementById('nt-status'); if(n){n.textContent=msg;n.classList.toggle('nt-error',error);} }
function cleanup() { generation++; authId=null; active=false;view='pendencias';tasks=[];days=[];tickets=[]; for(const u of urls) URL.revokeObjectURL(u);urls.clear(); root()?.remove(); const parent=document.getElementById('subTarefas');if(parent)for(const child of parent.children)child.classList.remove('nt-hidden'); }
function selectTrip(show) {
  active=show;
  const r=root();if(!r)return;
  const parent=r.parentElement;
  for(const child of parent.children)if(child!==r)child.classList.toggle('nt-hidden',show);
  r.querySelector('.nt-panel').hidden=!show;
  for(const b of r.querySelectorAll('[data-nt-mode]')) {const on=b.dataset.ntMode===(show?'trip':'general');b.classList.toggle('nt-selected',on);b.setAttribute('aria-pressed',String(on));}
  if(show) refresh();
}
function mount(){
  const pane=document.getElementById('subTarefas');
  if(!pane || root()) return;
  if(!document.getElementById('nt-css')){const css=el('link');css.id='nt-css';css.rel='stylesheet';css.href='/nordeste-trip.css?v=1';document.head.append(css);}
  const r=el('section','nt-root');r.id=ROOT;
  const nav=el('div','nt-switch');
  for(const [label,key] of [['Tarefas gerais','general'],['Nordeste Trip','trip']]){
    const b=button(label,()=>selectTrip(key==='trip'),'nt-switch-btn');b.dataset.ntMode=key;b.setAttribute('aria-pressed',String(key==='general'));if(key==='general')b.classList.add('nt-selected');nav.append(b);
  }
  const panel=el('div','nt-panel');panel.hidden=true;
  const hero=el('header','nt-hero');const title=el('div','nt-hero-title','Nordeste Trip');hero.append(title,el('div','nt-hero-sub','2–19 de janeiro de 2027 · Mat e Gustavo'));
  const stats=el('div','nt-stats');stats.id='nt-stats';hero.append(stats);panel.append(hero);
  const tabs=el('nav','nt-tabs');tabs.setAttribute('aria-label','Seções da viagem');
  for(const [key,label] of [['pendencias','Pendências'],['roteiro','Roteiro'],['passagens','Minhas passagens']]){
    const b=button(label,()=>{view=key;render();},'nt-tab');b.dataset.ntView=key;tabs.append(b);
  }
  panel.append(tabs);
  const feedback=el('div','nt-status');feedback.id='nt-status';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');panel.append(feedback);
  const body=el('div','nt-content');body.id='nt-content';panel.append(body);
  panel.append(button('Atualizar dados',()=>refresh(),'nt-btn nt-refresh'));
  r.append(nav,panel);pane.prepend(r);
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
  authId=id;mount();
}
async function refresh(){
  if(!authId||!active)return;
  const token=generation;
  status('Atualizando…');
  const results=await Promise.all([
    ctx.from(TABLE+'tasks').select('*').order('sort_order'),
    ctx.from(TABLE+'days').select('*').order('day'),
    ctx.from(TABLE+'tickets').select('id,owner_id,shared,travel_date,route,kind,details,personal_note,purchased,filename').order('travel_date').order('id')
  ]);
  if(token!==generation||!authId||!active)return;
  if(results.some(r=>r.error)){status('Não foi possível carregar a viagem. Toque em Atualizar dados.',true);return;}
  [tasks,days,tickets]=results.map(r=>r.data||[]);
  render();status('');
}
function render(){
  if(!active||!authId||!content())return;
  for(const b of root().querySelectorAll('[data-nt-view]')){const yes=b.dataset.ntView===view;b.classList.toggle('nt-selected',yes);b.setAttribute('aria-current',yes?'page':'false');}
  const stats=root().querySelector('#nt-stats');stats.replaceChildren();
  const completed=tasks.filter(t=>t.category==='passagens'&&t.done).length, total=tasks.filter(t=>t.category==='passagens').length;
  const lodging=tasks.filter(t=>t.category==='hospedagens'&&!t.done).length;
  const missing=tickets.filter(t=>!t.filename&&t.owner_id===authId).length;
  for(const [num,desc] of [[completed+'/'+total,'compras feitas'],[lodging,'hotéis a reservar'],[missing,'meus PDFs pendentes']]){
    const card=el('div','nt-stat');card.append(el('strong','',num),el('span','',desc));stats.append(card);
  }
  content().replaceChildren();
  if(view==='roteiro') renderDays();
  else if(view==='passagens') renderTickets();
  else renderTasks();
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
  const body=content();
  for(const d of days){
    const card=el('article','nt-day');
    const pin=el('div','nt-date',date(d.day));
    const copy=el('div','nt-copy');copy.append(el('strong','nt-title',d.city),el('p','nt-meta',d.plan),el('p','nt-sleep','Pernoite: '+d.overnight));card.append(pin,copy);body.append(card);
  }
}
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
