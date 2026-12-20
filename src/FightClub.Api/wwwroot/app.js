'use strict';
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const modal = document.querySelector('#dialog-content');
const toast = document.querySelector('#toast');
const statusNames = ['Draft', 'Scheduled', 'In progress', 'Finished', 'Cancelled'];
const nav = [['overview','Overview'],['boxers','Boxers'],['fights','Fights'],['trainers','Trainers'],['rankings','Rankings']];
const state = { demo:false, page:'overview', user:null, session:null, boxers:[], trainers:[], fights:[], search:'', status:'all', loading:false, register:false, error:'' };
let toastTimer;
let refreshPromise;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const initials = name => String(name || '?').trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase();
const avatar = name => '<span class="avatar" aria-hidden="true">'+esc(initials(name))+'</span>';
const boxerOf = id => state.boxers.find(b=>b.id===id);
const nameOf = id => state.boxers.find(b=>b.id===id)?.fullName || 'Unknown boxer';
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : 'No date';
const roles = () => (state.user?.claims || []).filter(c=>c.type.endsWith('/role') || c.type==='role').map(c=>c.value);
const canManage = () => roles().some(r=>r==='Admin'||r==='Manager');
const isAdmin = () => roles().includes('Admin');
const displayName = () => state.user?.userName || state.user?.email || roles()[0] || 'Account';
const btn = (label, action, cls='') => '<button type="button" class="btn '+cls+'" data-action="'+esc(action)+'">'+esc(label)+'</button>';
const logo = '<div class="logo"><span class="logo-mark" aria-hidden="true"><i></i><i></i><i></i></span><strong>FightClub</strong></div>';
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
    if(response.status===403)throw new Error(path==='auth/login'&&detail?detail:'You do not have permission for this action.');
    if(response.status===401)throw new Error('Sign-in failed. Check your credentials.');
    throw new Error(detail||('Request failed ('+response.status+').'));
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
function navigate(page){
  state.page=page;state.search='';state.status='all';render();focusPage();
}
function focusPage(){
  (document.querySelector('#page-title')||document.querySelector('#main, #access-title'))?.focus();
}
function auth(){
  const title=state.demo?'Public demo':state.register?'Create account':'Sign in';
  const intro=state.demo?'Explore fictional club records and simulate a bout without saving changes.':state.register?'Create a viewer account to explore the roster and fight history.':'Use your club account to open the fight desk.';
  app.innerHTML='<main class="auth-shell"><div class="auth-hero">'+logo+'<p>Roster, bouts and round-by-round scorecards.</p></div><section class="auth-form" aria-labelledby="access-title"><h1 id="access-title" tabindex="-1">'+title+'</h1><p>'+intro+'</p>'+
    (state.demo?btn('Enter public demo','demo-enter','primary full'):
      '<form id="auth-form">'+(state.register?field('Username','userName','text','','required autocomplete="username"'):'')+field('Email','email','email','','required autocomplete="email"')+field('Password','password','password','','required autocomplete="'+(state.register?'new-password':'current-password')+'"')+'<div id="auth-error" role="alert"></div><button class="btn primary full" type="submit">'+title+'</button></form><div class="auth-toggle">'+(state.register?'Already registered?':'New to FightClub?')+' '+btn(state.register?'Sign in':'Create account','toggle-auth','ghost')+'</div>')+
    '</section></main>';
}
const field=(label,key,type='text',value='',attrs='')=>'<div class="field"><label for="f-'+key+'">'+esc(label)+'</label><input id="f-'+key+'" name="'+key+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></div>';
const selectField=(label,key,options)=>'<div class="field"><label for="f-'+key+'">'+esc(label)+'</label><select name="'+key+'" id="f-'+key+'">'+options+'</select></div>';
const option=(value,label,selected=false)=>'<option value="'+esc(value)+'" '+(selected?'selected':'')+'>'+esc(label)+'</option>';
const empty=(title,desc,action='')=>'<div class="empty"><strong>'+esc(title)+'</strong>'+esc(desc)+(action?'<div style="margin-top:14px">'+action+'</div>':'')+'</div>';
function panel(title,content,action=''){return '<section class="panel"><div class="panel-title"><h2>'+esc(title)+'</h2>'+action+'</div>'+content+'</section>';}
function heading(title,description,action=''){return '<div class="heading"><div><h1 id="page-title" tabindex="-1">'+esc(title)+'</h1><p>'+esc(description)+'</p></div>'+action+'</div>';}
function topRank(limit){return [...state.boxers].sort((a,b)=>b.eloRating-a.eloRating||a.fullName.localeCompare(b.fullName)).slice(0,limit);}
function corner(boxerId,label,kind){
  const boxer=boxerOf(boxerId);
  return '<div class="corner '+kind+'"><span class="corner-label">'+label+'</span>'+
    '<strong>'+esc(boxer?.fullName||'Unknown boxer')+'</strong>'+
    (boxer?'<small>'+esc(boxer.weightCategory)+' · <span class="weight">'+esc(boxer.weight)+' kg</span></small>':'')+'</div>';
}
function matchup(fight){
  const final=fight.status===3;
  return '<div class="matchup">'+corner(fight.boxerAId,'Red corner','red')+
    '<div class="match-divider">'+(final?'<span class="score">'+esc(fight.totalScoreA)+'–'+esc(fight.totalScoreB)+'</span>':'<span>vs</span>')+'</div>'+
    corner(fight.boxerBId,'Blue corner','blue')+'</div>';
}
function overview(){
  const byDate=(a,b)=>String(a.fightDate||'').localeCompare(String(b.fightDate||''));
  const scheduled=state.fights.filter(f=>f.status===1).sort(byDate);
  const recent=state.fights.filter(f=>f.status===3).sort((a,b)=>byDate(b,a)).slice(0,5);
  const featured=scheduled[0]||recent[0];
  const action=state.demo?btn('Try a simulation','new-fight','primary'):canManage()?btn('Schedule a fight','new-fight','primary'):btn('Explore fights','nav:fights','primary');
  return heading('Overview',state.demo?'Public demo · fictional club records':'Scheduled bouts, results and Elo standings.',btn('Refresh','refresh','ghost small'))+
  '<section class="panel featured"><div class="panel-title"><h2>'+(scheduled.length?'Next bout':recent.length?'Latest result':'Fight card')+'</h2>'+
    (featured?'<span class="muted">'+esc(dateLabel(featured.fightDate))+'</span>':'')+'</div>'+
    (featured?matchup(featured):empty('No bouts on the card','Scheduled bouts and results will appear here.'))+
    '<div class="feature-footer"><div>'+(featured?badge(featured.status)+' <span class="muted">'+esc(featured.plannedRounds)+' planned rounds</span>':'')+'</div>'+
    '<div class="actions">'+(featured?btn('Bout details','fight:'+featured.id,'ghost'):'')+action+'</div></div></section>'+
  '<div class="split">'+panel('Recent results',recent.length?recent.map(f=>'<div class="list-row"><div class="grow"><strong>'+esc(nameOf(f.boxerAId))+' vs '+esc(nameOf(f.boxerBId))+'</strong><small>'+esc(f.winnerId?nameOf(f.winnerId)+' won':'Draw')+' · '+esc(dateLabel(f.fightDate))+'</small></div><strong>'+esc(f.totalScoreA)+' – '+esc(f.totalScoreB)+'</strong>'+btn('View','fight:'+f.id,'small')+'</div>').join(''):empty('No results yet','Completed bouts will appear here.',canManage()?btn('Schedule a fight','new-fight','small'):''),btn('All fights','nav:fights','ghost small'))+
  panel('Elo leaderboard',topRank(5).length?'<ol class="leaders">'+topRank(5).map((b,i)=>'<li class="list-row"><span class="rank" aria-hidden="true">'+String(i+1).padStart(2,'0')+'</span><div class="grow"><strong>'+esc(b.fullName)+'</strong><small>'+esc(b.weightCategory)+'</small></div><span class="rating">'+esc(b.eloRating)+'</span></li>').join('')+'</ol>':empty('No ranked boxers','Register athletes to start tracking Elo.'),btn('Full rankings','nav:rankings','ghost small'))+'</div>';
}
function toolbar(placeholder,options=''){return '<div class="toolbar"><input id="search" aria-label="'+esc(placeholder)+'" placeholder="'+esc(placeholder)+'" value="'+esc(state.search)+'">'+options+'</div>';}
const matches=(...values)=>values.join(' ').toLowerCase().includes(state.search.toLowerCase());
const tableRegion=(label,content)=>'<div class="table-wrap" role="region" aria-label="'+esc(label)+'" tabindex="0">'+content+'</div>';
function people(kind){
  const boxer=kind==='boxers';const rows=state[kind].filter(b=>matches(b.fullName,b.weightCategory));
  const title=boxer?'Boxers':'Trainers';
  return heading(title,boxer?'Manage athletes, weight classes and fight records.':'Manage coaching staff.',canManage()?btn('＋ Add '+(boxer?'boxer':'trainer'),'new-'+(boxer?'boxer':'trainer'),'primary'):'')+toolbar('Search '+title.toLowerCase()+'…')+
    '<section class="panel">'+(rows.length?tableRegion(title,'<table><thead><tr><th>Name</th><th>Age</th>'+(boxer?'<th>Weight</th><th>Record (W-L-D)</th><th>Elo</th><th>Trainer</th>':'')+(canManage()?'<th>Actions</th>':'')+'</tr></thead><tbody>'+rows.map(b=>'<tr><td><div class="identity">'+avatar(b.fullName)+'<strong>'+esc(b.fullName)+'</strong></div></td><td>'+esc(b.age)+'</td>'+(boxer?'<td>'+esc(b.weight)+' kg<small class="muted" style="display:block">'+esc(b.weightCategory)+'</small></td><td>'+esc([b.wins,b.losses,b.draws].join('–'))+'</td><td class="rating">'+esc(b.eloRating)+'</td><td>'+esc(state.trainers.find(t=>t.id===b.trainerId)?.fullName||'—')+'</td>':'')+(canManage()?'<td><div class="actions">'+btn('Edit','edit:'+kind+':'+b.id,'small')+(isAdmin()?btn('Delete','delete:'+kind+':'+b.id,'danger small'):'')+'</div></td>':'')+'</tr>').join('')+'</tbody></table>'):empty('No '+title.toLowerCase()+' found',state.search?'Try a different search.':'No records to display.'))+'</section>';
}
function fights(){
  const rows=state.fights.filter(f=>(state.status==='all'||String(f.status)===state.status)&&matches(nameOf(f.boxerAId),nameOf(f.boxerBId)));
  return heading('Fights','Schedule matches, run simulations and review scorecards.',state.demo?btn('Try a simulation','new-fight','primary'):canManage()?btn('Schedule fight','new-fight','primary'):'')+toolbar('Search fighters…','<select id="status-filter" aria-label="Fight status">'+option('all','All statuses',state.status==='all')+statusNames.map((s,i)=>option(i,s,state.status===String(i))).join('')+'</select>')+
    (rows.length?'<div class="fight-grid">'+rows.map(f=>'<article class="panel fight-card"><div class="fight-top">'+badge(f.status)+'<small>'+esc(dateLabel(f.fightDate))+' · '+esc(f.plannedRounds)+' rounds</small></div>'+matchup(f)+'<div class="fight-bottom"><div class="muted">'+(f.status===3?esc(f.winnerId?nameOf(f.winnerId)+' wins':'Draw'):'')+'</div><div class="actions">'+btn('Details','fight:'+f.id,'small')+(canManage()&&f.status===1?btn('Simulate','execute:'+f.id,'primary small'):'')+'</div></div></article>').join('')+'</div>':'<section class="panel">'+empty('No matching fights','Change the search or status filter.')+'</section>');
}
function rankings(){
  const rows=topRank(state.boxers.length).map((boxer,index)=>({boxer,rank:index+1}))
    .filter(({boxer})=>matches(boxer.fullName,boxer.weightCategory));
  return heading('Rankings','Elo rating and competitive records.')+toolbar('Search rankings…')+'<section class="panel">'+(rows.length?tableRegion('Elo rankings','<table><thead><tr><th>Rank</th><th>Boxer</th><th>Elo</th><th>Weight class</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Win rate</th></tr></thead><tbody>'+rows.map(({boxer:b,rank})=>'<tr><td class="rank">'+rank+'</td><td><div class="identity">'+avatar(b.fullName)+'<strong>'+esc(b.fullName)+'</strong></div></td><td class="rating">'+esc(b.eloRating)+'</td><td>'+esc(b.weightCategory)+'</td><td>'+esc(b.wins)+'</td><td>'+esc(b.losses)+'</td><td>'+esc(b.draws)+'</td><td>'+esc(Number(b.winRate).toFixed(1))+'%</td></tr>').join('')+'</tbody></table>'):empty('No matching boxers',state.search?'Try a different search.':'No ranking data to display.'))+'</section>';
}
function mainContent(){if(state.loading)return '<div class="loading" role="status">Loading club data…</div>';if(state.error)return '<div class="error" role="alert">'+esc(state.error)+'</div>'+btn('Retry','refresh');return state.page==='overview'?overview():state.page==='fights'?fights():state.page==='rankings'?rankings():people(state.page);}
function render(){
  if(!state.user){auth();return;}
  app.innerHTML='<a class="skip-link" href="#main">Skip to content</a><header class="topbar"><div class="header-inner">'+logo+
    '<nav class="nav" aria-label="Fight desk">'+nav.map(([id,label])=>'<button type="button" data-action="nav:'+id+'" '+(state.page===id?'aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav>'+
    '<div class="account"><span class="user-name">'+esc(state.demo?'Demo viewer':displayName())+'</span>'+btn('Sign out','logout','ghost small')+
    '</div></div></header><main class="main" id="main" tabindex="-1">'+mainContent()+'</main>';
}
function showModal(title,content){
  modal.innerHTML='<div class="modal-head"><h2 id="dialog-title" tabindex="-1">'+esc(title)+'</h2>'+btn('Close','close','ghost small')+'</div><div class="modal-body"><div id="modal-error" role="alert"></div>'+content+'</div>';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  document.querySelector('#dialog-title').focus();
}
function formModal(title,kind,fields,label='Save'){showModal(title,'<form id="record-form" data-kind="'+esc(kind)+'"><div class="form-grid">'+fields+'</div><div id="form-error" role="alert"></div><div class="modal-footer">'+btn('Cancel','close')+'<button type="submit" class="btn primary">'+esc(label)+'</button></div></form>');}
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
  showModal('Fight details','<div class="loading" role="status">Loading scorecard…</div>');
  const pending=modal.querySelector('.loading');
  try{const f=await request('fights/'+id);
    if(dialog.open&&pending.isConnected)showScorecard(f,id);
  }catch(e){if(dialog.open&&pending.isConnected)showModal('Fight details','<div class="error" role="alert">'+esc(message(e))+'</div>');}
}
function showScorecard(f,id){
    const rounds=[...(f.rounds||[])].sort((a,b)=>a.number-b.number);
    showModal(id?'Fight details':'Simulation · unsaved','<div class="fight-top">'+badge(f.status)+'<span class="muted">'+esc(id?dateLabel(f.fightDate):'Not saved to fight history')+'</span></div>'+matchup(f)+(f.status===3?'<p class="fight-result">'+esc(f.winnerId?nameOf(f.winnerId)+' wins':'Draw')+'</p>':'')+
    (rounds.length?'<table class="rounds"><caption>Round scores</caption><thead><tr><th scope="col">Round</th><th scope="col">Red corner</th><th scope="col">Blue corner</th></tr></thead><tbody>'+
      rounds.map(r=>'<tr><th scope="row">Round '+esc(r.number)+'</th><td>'+esc(r.scoreA)+'</td><td>'+esc(r.scoreB)+'</td></tr>').join('')+
      '</tbody></table>':empty('No scorecard yet','Run a scheduled bout to generate round scores.'))+
    '<div class="modal-footer">'+(isAdmin()&&(f.status===0||f.status===1||f.status===4)?btn('Delete','delete:fights:'+id,'danger'):'')+(canManage()&&f.status===1?btn('Cancel fight','cancel:'+id,'danger')+btn('Simulate fight','execute:'+id,'primary'):'')+'</div>');
}
async function mutation(path,method,succ){await request(path,{method});dialog.close();notify(succ);await loadData();}
document.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-action]');if(!button)return;
  const [action,kind,id]=button.dataset.action.split(':');
  try{
    if(action==='demo-enter'){button.disabled=true;state.session=await request('demo/session',{method:'POST',anonymous:true});state.user=await request('auth/me');await loadData();focusPage();}
    else if(action==='toggle-auth'){state.register=!state.register;render();document.querySelector('#access-title').focus();}
    else if(action==='nav')navigate(kind);
    else if(action==='refresh'){await loadData();focusPage();}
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
  }catch(err){
    button.disabled=false;
    if(dialog.open&&modal.contains(button))modal.querySelector('#modal-error').innerHTML='<div class="error">'+esc(message(err))+'</div>';
    else notify(message(err));
  }
});
document.addEventListener('submit',async e=>{
  const form=e.target;if(!['auth-form','record-form'].includes(form.id))return;e.preventDefault();
  const values=Object.fromEntries(new FormData(form));const submit=form.querySelector('button[type=submit]');submit.disabled=true;
  const error=form.querySelector(form.id==='auth-form'?'#auth-error':'#form-error');error.innerHTML='';
  try{
    if(form.id==='auth-form'){
      state.session=await request('auth/'+(state.register?'register':'login'),{method:'POST',body:values,anonymous:true});
      state.user=await request('auth/me');state.register=false;await loadData();focusPage();return;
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
