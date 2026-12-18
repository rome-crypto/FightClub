'use strict';
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const modal = document.querySelector('#dialog-content');
const toast = document.querySelector('#toast');
const statusNames = ['Draft', 'Scheduled', 'In progress', 'Finished', 'Cancelled'];
const nav = [['overview','◫','Overview'],['boxers','♙','Boxers'],['fights','⚔','Fights'],['trainers','◇','Trainers'],['rankings','≡','Rankings']];
const state = { demo:false, page:'overview', user:null, session:null, boxers:[], trainers:[], fights:[], search:'', status:'all', loading:false, register:false, error:'' };
let toastTimer;
let refreshPromise;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const initials = name => String(name || '?').trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase();
const avatar = name => '<span class="avatar">'+esc(initials(name))+'</span>';
const nameOf = id => state.boxers.find(b=>b.id===id)?.fullName || 'Unknown boxer';
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : 'No date';
const roles = () => (state.user?.claims || []).filter(c=>c.type.endsWith('/role') || c.type==='role').map(c=>c.value);
const canManage = () => roles().some(r=>r==='Admin'||r==='Manager');
const isAdmin = () => roles().includes('Admin');
const displayName = () => state.user?.userName || state.user?.email || roles()[0] || 'Account';
const btn = (label, action, cls='') => '<button type="button" class="btn '+cls+'" data-action="'+esc(action)+'">'+esc(label)+'</button>';
const logo = '<div class="logo"><span class="logo-mark">F</span><div>FIGHTCLUB<small>FIGHT MANAGEMENT</small></div></div>';
const badge = status => '<span class="badge '+(status===3?'finished':status===1?'scheduled':status===4?'cancelled':'')+'">'+esc(statusNames[status]||'Unknown')+'</span>';
function notify(message){toast.textContent=message;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),4500);}
function message(error){return error instanceof Error ? error.message : String(error);}
async function request(path, {method='GET', body, anonymous=false, retry=true}={}){
  const headers={Accept:'application/json'};
  if(body!==undefined) headers['Content-Type']='application/json';
  if(!anonymous && state.session) headers.Authorization='Bearer '+state.session.accessToken;
  const response=await fetch('/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  if(response.status===401 && !anonymous && retry && state.session?.refreshToken){
    try{
      if(headers.Authorization==='Bearer '+state.session.accessToken){
        refreshPromise ||= request('auth/refresh',{method:'POST',body:{refreshToken:state.session.refreshToken},anonymous:true})
          .then(session=>{state.session=session;}).finally(()=>{refreshPromise=null;});
        await refreshPromise;
      }
    }
    catch{state.session=null;state.user=null;render();throw new Error('Your session expired. Sign in again.');}
    return request(path,{method,body,retry:false});
  }
  if(response.status===204)return null;
  let data;
  try {data=await response.json();} catch {data=null;}
  if(!response.ok){
    const detail=data?.errors ? Object.values(data.errors).flat().join('\n') : data?.error || data?.title;
    throw new Error(response.status===403?'You do not have permission for this action.':response.status===401?'Sign-in failed. Check your credentials.':detail||('Request failed ('+response.status+').'));
  }
  return data;
}
async function all(resource){
  const result=[];
  let page=1,totalPages=1;
  do{const data=await request(resource+'?page='+page+'&pageSize=100');result.push(...data.items);totalPages=data.totalPages;page++;}while(page<=totalPages);
  return result;
}
async function loadData(){
  state.loading=true;state.error='';render();
  try{[state.boxers,state.fights,state.trainers]=await Promise.all([all('boxers'),all('fights'),all('trainers')]);}
  catch(error){state.error=message(error);}
  finally{state.loading=false;render();}
}
function navigate(page){state.page=page;state.search='';state.status='all';render();}
function auth(){
  app.innerHTML='<div class="auth-shell"><section class="auth-hero">'+logo+'<div><div class="eyebrow">The fight desk</div><h1>Every round counts.</h1><p>Manage your roster, schedule a bout and follow the scorecard from the first bell to the final result.</p></div><div class="auth-note">FIGHTCLUB · BOXING SIMULATION</div></section><section class="auth-form"><div><div class="eyebrow">'+(state.register?'New account':'Welcome back')+'</div><h2>'+(state.register?'Create account':'Sign in')+'</h2><p>'+(state.register?'Create a viewer account to explore the roster and fight history.':'Enter your credentials to open the fight desk.')+'</p><form id="auth-form">'+(state.register?field('Username','userName','text','','required'):'')+field('Email','email','email','','required autocomplete="email"')+field('Password','password','password','','required autocomplete="'+(state.register?'new-password':'current-password')+'"')+'<div id="auth-error"></div><button class="btn primary full" type="submit">'+(state.register?'Create account':'Sign in')+'</button></form><div class="auth-toggle">'+(state.register?'Already registered?':'New to FightClub?')+' <button data-action="toggle-auth">'+(state.register?'Sign in':'Create account')+'</button></div><div class="hint">Running locally? Use <strong>admin@fightclub.com</strong> and the ADMIN_PASSWORD generated in your local .env file. Your session is kept in memory and ends when the page is reloaded.</div></div></section></div>';
}
const field=(label,key,type='text',value='',attrs='')=>'<div class="field"><label for="f-'+key+'">'+esc(label)+'</label><input id="f-'+key+'" name="'+key+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></div>';
const selectField=(label,key,options)=>'<div class="field"><label for="f-'+key+'">'+esc(label)+'</label><select name="'+key+'" id="f-'+key+'">'+options+'</select></div>';
const option=(value,label,selected=false)=>'<option value="'+esc(value)+'" '+(selected?'selected':'')+'>'+esc(label)+'</option>';
const empty=(title,desc,action='')=>'<div class="empty"><strong>'+esc(title)+'</strong>'+esc(desc)+(action?'<div style="margin-top:14px">'+action+'</div>':'')+'</div>';
function panel(title,content,action=''){return '<section class="panel"><div class="panel-title"><h2>'+esc(title)+'</h2>'+action+'</div>'+content+'</section>';}
function heading(title,description,action=''){return '<div class="heading"><div><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p></div>'+action+'</div>';}
function stat(label,value,note){return '<div class="stat"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';}
function topRank(limit){return [...state.boxers].sort((a,b)=>b.eloRating-a.eloRating||a.fullName.localeCompare(b.fullName)).slice(0,limit);}
function overview(){
  const finished=state.fights.filter(f=>f.status===3),scheduled=state.fights.filter(f=>f.status===1);
  const recent=[...finished].sort((a,b)=>String(b.fightDate||'').localeCompare(String(a.fightDate||''))).slice(0,5);
  return heading('Overview','Your boxing club at a glance.',btn('Refresh','refresh','small'))+
  '<section class="hero"><div class="eyebrow">The fight desk</div><h2>Every round<br>counts.</h2><p>Build your roster. Set the match. See who comes out on top.</p>'+(state.demo?btn('Try a simulation','new-fight','primary'):canManage()?btn('＋ Schedule a fight','new-fight','primary'):btn('Explore fights','nav:fights','primary'))+'</section>'+
  '<div class="stats">'+stat('Boxers',state.boxers.length,'Registered athletes')+stat('Scheduled',scheduled.length,'Awaiting simulation')+stat('Completed',finished.length,'Recorded results')+stat('Trainers',state.trainers.length,'Coaching staff')+'</div>'+
  '<div class="split">'+panel('Recent results',recent.length?recent.map(f=>'<div class="list-row"><div class="grow"><strong>'+esc(nameOf(f.boxerAId))+' vs '+esc(nameOf(f.boxerBId))+'</strong><small>'+esc(f.winnerId?nameOf(f.winnerId)+' won':'Draw')+' · '+esc(dateLabel(f.fightDate))+'</small></div><strong>'+esc(f.totalScoreA)+' – '+esc(f.totalScoreB)+'</strong>'+btn('View','fight:'+f.id,'small')+'</div>').join(''):empty('No results yet','Completed bouts will appear here.',canManage()?btn('Schedule a fight','new-fight','small'):''),btn('All fights','nav:fights','ghost small'))+
  panel('Elo leaderboard',topRank(5).length?topRank(5).map((b,i)=>'<div class="list-row"><span class="rank '+(i===0?'rank-top':'')+'">'+String(i+1).padStart(2,'0')+'</span>'+avatar(b.fullName)+'<div class="grow"><strong>'+esc(b.fullName)+'</strong><small>'+esc(b.weightCategory)+'</small></div><span class="rating">'+esc(b.eloRating)+'</span></div>').join(''):empty('No ranked boxers','Register athletes to start tracking Elo.'),btn('Rankings','nav:rankings','ghost small'))+'</div>';
}
function toolbar(placeholder,options=''){return '<div class="toolbar"><input id="search" aria-label="'+esc(placeholder)+'" placeholder="'+esc(placeholder)+'" value="'+esc(state.search)+'">'+options+'</div>';}
const matches=(...values)=>values.join(' ').toLowerCase().includes(state.search.toLowerCase());
function people(kind){
  const boxer=kind==='boxers';const rows=state[kind].filter(b=>matches(b.fullName,b.weightCategory));
  const title=boxer?'Boxers':'Trainers';
  return heading(title,boxer?'Manage athletes, weight classes and fight records.':'Manage coaching staff.',canManage()?btn('＋ Add '+(boxer?'boxer':'trainer'),'new-'+(boxer?'boxer':'trainer'),'primary'):'')+toolbar('Search '+title.toLowerCase()+'…')+
    '<section class="panel">'+(rows.length?'<div class="table-wrap"><table><thead><tr><th>Name</th><th>Age</th>'+(boxer?'<th>Weight</th><th>Record (W-L-D)</th><th>Elo</th><th>Trainer</th>':'')+(canManage()?'<th>Actions</th>':'')+'</tr></thead><tbody>'+rows.map(b=>'<tr><td><div class="identity">'+avatar(b.fullName)+'<strong>'+esc(b.fullName)+'</strong></div></td><td>'+esc(b.age)+'</td>'+(boxer?'<td>'+esc(b.weight)+' kg<small class="muted" style="display:block">'+esc(b.weightCategory)+'</small></td><td>'+esc([b.wins,b.losses,b.draws].join('–'))+'</td><td class="rating">'+esc(b.eloRating)+'</td><td>'+esc(state.trainers.find(t=>t.id===b.trainerId)?.fullName||'—')+'</td>':'')+(canManage()?'<td><div class="actions">'+btn('Edit','edit:'+kind+':'+b.id,'small')+(isAdmin()?btn('Delete','delete:'+kind+':'+b.id,'danger small'):'')+'</div></td>':'')+'</tr>').join('')+'</tbody></table></div>':empty('No '+title.toLowerCase()+' found',state.search?'Try a different search.':'Add the first record to get started.'))+'</section>';
}
function fights(){
  const rows=state.fights.filter(f=>(state.status==='all'||String(f.status)===state.status)&&matches(nameOf(f.boxerAId),nameOf(f.boxerBId)));
  return heading('Fights','Schedule matches, run simulations and review scorecards.',state.demo?btn('Try a simulation','new-fight','primary'):canManage()?btn('＋ Schedule fight','new-fight','primary'):'')+toolbar('Search fighters…','<select id="status-filter" aria-label="Fight status">'+option('all','All statuses',state.status==='all')+statusNames.map((s,i)=>option(i,s,state.status===String(i))).join('')+'</select>')+
    (rows.length?'<div class="fight-grid">'+rows.map(f=>'<article class="panel fight-card"><div class="fight-top">'+badge(f.status)+'<small>'+esc(dateLabel(f.fightDate))+' · '+esc(f.plannedRounds)+' RDS</small></div><div class="versus"><div>'+avatar(nameOf(f.boxerAId))+'<strong>'+esc(nameOf(f.boxerAId))+'</strong></div><div>'+(f.status===3?'<span class="score">'+esc(f.totalScoreA)+':'+esc(f.totalScoreB)+'</span>':'<em>VS</em>')+'</div><div>'+avatar(nameOf(f.boxerBId))+'<strong>'+esc(nameOf(f.boxerBId))+'</strong></div></div><div class="fight-bottom"><div class="muted">'+(f.status===3?esc(f.winnerId?nameOf(f.winnerId)+' wins':'Draw'):'')+'</div><div class="actions">'+btn('Details','fight:'+f.id,'small')+(canManage()&&f.status===1?btn('Simulate','execute:'+f.id,'primary small'):'')+'</div></div></article>').join('')+'</div>':'<section class="panel">'+empty('No matching fights','Schedule a bout or change the filters.')+'</section>');
}
function rankings(){
  const rows=topRank(state.boxers.length).filter(b=>matches(b.fullName,b.weightCategory));
  return heading('Rankings','Elo rating and competitive records.')+toolbar('Search rankings…')+'<section class="panel">'+(rows.length?'<div class="table-wrap"><table><thead><tr><th>Rank</th><th>Boxer</th><th>Elo</th><th>Weight class</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Win rate</th></tr></thead><tbody>'+rows.map(b=>'<tr><td class="rank">'+(topRank(state.boxers.length).findIndex(x=>x.id===b.id)+1)+'</td><td><div class="identity">'+avatar(b.fullName)+'<strong>'+esc(b.fullName)+'</strong></div></td><td class="rating">'+esc(b.eloRating)+'</td><td>'+esc(b.weightCategory)+'</td><td>'+esc(b.wins)+'</td><td>'+esc(b.losses)+'</td><td>'+esc(b.draws)+'</td><td>'+esc(Number(b.winRate).toFixed(1))+'%</td></tr>').join('')+'</tbody></table></div>':empty('No ranking data','Add boxers to get started.'))+'</section>';
}
function mainContent(){if(state.loading)return '<div class="loading" role="status">Loading club data…</div>';if(state.error)return '<div class="error">'+esc(state.error)+'</div>'+btn('Retry','refresh');return state.page==='overview'?overview():state.page==='fights'?fights():state.page==='rankings'?rankings():people(state.page);}
function render(){
  if(!state.user){auth();if(state.demo){const form=document.querySelector('#auth-form');form.outerHTML='<div class="hint">Explore real, fictional boxing records and run a simulation without changing the shared database.</div><button class="btn primary full" data-action="demo-enter">Enter public demo</button>';document.querySelector('.auth-toggle').remove();document.querySelectorAll('.hint')[1]?.remove();document.querySelector('.auth-form h2').textContent='Public demo';document.querySelector('.auth-form p').textContent='No account or password required.';}return;}
  app.innerHTML='<div class="shell"><aside class="sidebar">'+logo+'<nav class="nav" aria-label="Main navigation"><span class="nav-label">Workspace</span>'+nav.map(([id,icon,label])=>'<button data-action="nav:'+id+'" class="'+(state.page===id?'active':'')+'" '+(state.page===id?'aria-current="page"':'')+'><i aria-hidden="true">'+icon+'</i>'+label+'</button>').join('')+'</nav><div class="sidebar-footer">FightClub · Boxing simulation<br><span class="muted">Connected to FightClub API</span></div></aside><div class="workspace"><header class="topbar"><div class="breadcrumb">Workspace / <strong>'+esc(nav.find(n=>n[0]===state.page)[2])+'</strong></div><div class="account">'+avatar(displayName())+'<div class="user-name"><strong>'+esc(displayName())+'</strong><small>'+esc(roles().join(', ')||'Viewer')+'</small></div>'+btn('Sign out','logout','ghost small')+'</div></header><main class="main" id="main">'+mainContent()+'</main></div></div>';
}
function showModal(title,content){modal.innerHTML='<div class="modal-head"><h2 id="dialog-title">'+esc(title)+'</h2>'+btn('Close','close','ghost small')+'</div><div class="modal-body">'+content+'</div>';if(!dialog.open)dialog.showModal();}
function formModal(title,kind,fields,label='Save'){showModal(title,'<form id="record-form" data-kind="'+esc(kind)+'"><div class="form-grid">'+fields+'</div><div id="form-error"></div><div class="modal-footer">'+btn('Cancel','close')+'<button type="submit" class="btn primary">'+esc(label)+'</button></div></form>');}
function personForm(kind,id){
  const b=id?state[kind].find(x=>x.id===id):null;const boxer=kind==='boxers';
  formModal((id?'Edit ':'Add ')+(boxer?'boxer':'trainer'),kind+(id?':'+id:''),
    field('First name','firstName','text',b?.firstName,'required maxlength="50"')+field('Last name','lastName','text',b?.lastName,'required maxlength="50"')+
    field(id?'New date of birth (optional)':'Date of birth','birthDate','date','',id?'':'required')+
    (boxer?field('Weight (kg)','weight','number',b?.weight,'required min="30" max="200" step="1"')+selectField('Trainer','trainerId',option('','No trainer',!b?.trainerId)+state.trainers.map(t=>option(t.id,t.fullName,t.id===b?.trainerId)).join('')):''));
}
function fightForm(){
  if(state.boxers.length<2){showModal('Schedule a fight',empty('Two boxers required','Add at least two athletes first.',btn('Add boxer','new-boxer','primary')));return;}
  const options=state.boxers.map(b=>option(b.id,b.fullName+' · '+b.weight+' kg')).join('');
  const date=new Date(Date.now()+86400000);date.setMinutes(date.getMinutes()-date.getTimezoneOffset());
  formModal(state.demo?'Try a simulation':'Schedule a fight','fights',selectField('Red corner','boxerAId',options)+selectField('Blue corner','boxerBId',state.boxers.map((b,i)=>option(b.id,b.fullName+' · '+b.weight+' kg',i===1)).join(''))+field('Rounds','rounds','number',3,'required min="1" max="12"')+(state.demo?'':field('Scheduled date','fightDate','datetime-local',date.toISOString().slice(0,16),'required')),state.demo?'Simulate':'Schedule fight');
}
async function fightDetail(id){
  showModal('Fight details','<div class="loading">Loading scorecard…</div>');
  try{const f=await request('fights/'+id);
    showScorecard(f,id);
  }catch(e){showModal('Fight details','<div class="error">'+esc(message(e))+'</div>');}
}
function showScorecard(f,id){
    const rounds=[...(f.rounds||[])].sort((a,b)=>a.number-b.number);
    showModal(id?'Fight details':'Simulation · unsaved','<div class="fight-top">'+badge(f.status)+'<span class="muted">'+esc(dateLabel(f.fightDate))+'</span></div><div class="versus"><div>'+avatar(nameOf(f.boxerAId))+'<strong>'+esc(nameOf(f.boxerAId))+'</strong></div><span class="score">'+esc(f.totalScoreA)+':'+esc(f.totalScoreB)+'</span><div>'+avatar(nameOf(f.boxerBId))+'<strong>'+esc(nameOf(f.boxerBId))+'</strong></div></div>'+(f.status===3?'<div class="eyebrow">'+esc(f.winnerId?nameOf(f.winnerId)+' wins':'Draw')+'</div>':'')+
    (rounds.length?rounds.map(r=>'<div class="round"><div><strong>Round '+esc(r.number)+'</strong><span>'+esc(r.scoreA)+' — '+esc(r.scoreB)+'</span></div><div class="scorebar"><span style="width:'+Math.round(100*r.scoreA/Math.max(1,r.scoreA+r.scoreB))+'%"></span><span style="flex:1"></span></div></div>').join(''):empty('No scorecard yet','Run a scheduled bout to generate round scores.'))+
    '<div class="modal-footer">'+(isAdmin()&&(f.status===0||f.status===1||f.status===4)?btn('Delete','delete:fights:'+id,'danger'):'')+(canManage()&&f.status===1?btn('Cancel fight','cancel:'+id,'danger')+btn('Simulate fight','execute:'+id,'primary'):'')+'</div>');
}
async function mutation(path,method,succ){await request(path,{method});dialog.close();notify(succ);await loadData();}
document.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-action]');if(!button)return;
  const [action,kind,id]=button.dataset.action.split(':');
  try{
    if(action==='demo-enter'){button.disabled=true;state.session=await request('demo/session',{method:'POST',anonymous:true});state.user=await request('auth/me');await loadData();}
    else if(action==='toggle-auth'){state.register=!state.register;render();}
    else if(action==='nav')navigate(kind);
    else if(action==='refresh')await loadData();
    else if(action==='logout'){const session=state.session;state.session=null;state.user=null;state.boxers=[];state.fights=[];state.trainers=[];state.page='overview';render();if(session?.refreshToken)try{await request('auth/logout',{method:'POST',body:{refreshToken:session.refreshToken},anonymous:true});}catch{}}
    else if(action==='close')dialog.close();
    else if(action==='new-boxer')personForm('boxers');
    else if(action==='new-trainer')personForm('trainers');
    else if(action==='new-fight')fightForm();
    else if(action==='edit')personForm(kind,id);
    else if(action==='fight')await fightDetail(kind);
    else if(action==='execute'){button.disabled=true;await request('fights/'+kind+'/execute',{method:'POST'});notify('Fight completed');await loadData();await fightDetail(kind);}
    else if(action==='cancel')showModal('Cancel this fight?','<p>The bout will be marked cancelled.</p><div class="modal-footer">'+btn('Keep fight','close')+btn('Confirm cancellation','confirm-cancel:'+kind,'danger')+'</div>');
    else if(action==='confirm-cancel'){button.disabled=true;await mutation('fights/'+kind+'/cancel','POST','Fight cancelled');}
    else if(action==='delete')showModal('Delete this record?','<p>This operation removes the record permanently. Related records may prevent deletion.</p><div class="modal-footer">'+btn('Keep record','close')+btn('Delete record','confirm-delete:'+kind+':'+id,'danger')+'</div>');
    else if(action==='confirm-delete'){button.disabled=true;await mutation(kind+'/'+id,'DELETE','Record deleted');}
  }catch(err){button.disabled=false;notify(message(err));}
});
document.addEventListener('submit',async e=>{
  const form=e.target;if(!['auth-form','record-form'].includes(form.id))return;e.preventDefault();
  const values=Object.fromEntries(new FormData(form));const submit=form.querySelector('button[type=submit]');submit.disabled=true;
  const error=form.querySelector(form.id==='auth-form'?'#auth-error':'#form-error');error.innerHTML='';
  try{
    if(form.id==='auth-form'){
      state.session=await request('auth/'+(state.register?'register':'login'),{method:'POST',body:values,anonymous:true});
      state.user=await request('auth/me');state.register=false;await loadData();return;
    }
    const [kind,id]=form.dataset.kind.split(':');
    if(kind==='fights'){
      if(values.boxerAId===values.boxerBId)throw new Error('Choose two different boxers.');
      values.rounds=Number(values.rounds);
      if(state.demo){const result=await request('demo/simulate',{method:'POST',body:values});showScorecard(result,null);return;}
      values.fightDate=new Date(values.fightDate).toISOString();
    }else{
      if(values.birthDate)values.birthDate=new Date(values.birthDate+'T00:00:00Z').toISOString();else delete values.birthDate;
      if(kind==='boxers'){values.weight=Number(values.weight);values.trainerId=values.trainerId||null;}
    }
    await request(kind+(id?'/'+id:''),{method:id?'PATCH':'POST',body:values});
    dialog.close();notify(id?'Record updated':kind==='fights'?'Fight scheduled':'Record created');if(kind==='fights')state.page='fights';await loadData();
  }catch(err){error.innerHTML='<div class="error">'+esc(message(err))+'</div>';submit.disabled=false;}
});
document.addEventListener('input',e=>{if(e.target.id!=='search')return;state.search=e.target.value;const cursor=e.target.selectionStart;document.querySelector('#main').innerHTML=mainContent();const input=document.querySelector('#search');input.focus();input.setSelectionRange(cursor,cursor);});
document.addEventListener('change',e=>{if(e.target.id==='status-filter'){state.status=e.target.value;document.querySelector('#main').innerHTML=mainContent();document.querySelector('#status-filter').focus();}});
render();
fetch('/api/demo').then(r=>r.ok?r.json():null).then(d=>{if(d?.enabled){state.demo=true;render();}}).catch(()=>{});
