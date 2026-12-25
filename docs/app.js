'use strict';
const $ = id => document.getElementById(id);
const tasks = atlas.tasks.map(t=>({...t,original:t.original,group:selection[t.id]}));
const families = group => new Set(group.map(t => t.family||t.f)).size;
const challenge = tasks.filter(t => t.group === 'Challenge');
const lookup = id => tasks.find(t => t.id === id);
const featuredTasks=['PK22-55','YA09-40','GO03-29','DG01-47','EG26-20','DX30-11','OR04-335','AC15-29','YC05-10','CN02-18']
 .map(lookup).filter(t=>t?.group==='Challenge');
const tourTasks=featuredTasks.length?featuredTasks:challenge;
let selected, active, timer;
const node=(tag,text,parent)=>{
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
};
const short = raw => {
  if(!raw) return '—';
  const [n,d='1']=raw.split('/');
  if(d==='1' && n.length<=10)return n;
  const num=s=>Number(s.slice(0,15));
  const a=n.replace('-','');
  const power=Math.max(0,a.length-15)-Math.max(0,d.length-15);
  const v=(n.startsWith('-')?-1:1)*num(a)/num(d)*10**power;
  return Number.isFinite(v)?String(Number(v.toPrecision(7))):'See exact';
};

// Research protocol MW-2. Keep the frozen task and score snapshots unchanged.
const promptFor=(t,n=$('time').value)=>t.prompt.replace(
 /^Research budget: [0-9]+ minutes? for research, coding and testing\.$/m,
 `Research budget: ${n} ${Number(n)===1?'minute':'minutes'} for research, coding and testing.

Use the available time as fully as possible to maximize the quality of your construction. Finding a valid solution is only the starting point.

Unless you have established that your solution is globally optimal, continue actively searching for improvements throughout the remaining time. If progress stalls, explore alternative approaches, mathematical structures, search strategies, or parameter configurations.

Track elapsed time regularly. Preserve your best verified construction and reserve sufficient time for final verification and packaging. Do not exceed the time budget. Do not deliberately idle or repeat unproductive computations merely to consume time.
`
);
const options=(field,id)=>{
  const set=challenge.filter(t=>!field||t.field===field).sort((a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id,'en',{numeric:true}));
  $('pick').replaceChildren(...set.map(t=>new Option(t.title+' · '+t.id,t.id)));
  selected=set.find(t=>t.id===id)||set[0];
  $('pick').value=selected.id;
};
$('field').append(new Option('All fields',''),...[...new Set(challenge.map(t=>t.field))].sort().map(f=>new Option(f,f)));
$('field').onchange=()=>options($('field').value);
$('pick').onchange=()=>{selected=lookup($('pick').value)};
options('','PK22-55');
function openTask(t,key=null){
  active=t;
  $('tourline').hidden=!touring;
  if($('people').open)$('people').close();
  const eligible=t.group==='Challenge';
  $('dCopy').closest('.actions').hidden=!eligible;
  $('prompt').parentNode.hidden=!eligible;
  $('meta').textContent=[t.id,eligible?'':'Archived',t.field,t.n].filter(Boolean).join(' · ');
  $('name').textContent=t.title;
  $('brief').textContent=({ 'DS03-8':'Use as few test rows as possible. Each of the 70 groups of four columns must show all 81 patterns.', 'DS03-12':'Cover all 81 patterns in each of the 495 groups of four columns with as few test rows as possible.' })[t.id]||t.goal||shortGoals[t.f];
  renderDefinition($('statement'),t.prompt.split('\n\n').slice(1).join('\n\n').split('Indices start at zero.')[0].split('Research budget:')[0].trim());
  $('definition').open=false;
  if(!$('detail').open)$('cardMinutes').value=$('time').value;
  if($('cardMinutes').oninput)$('cardMinutes').dispatchEvent(new Event('input'));
  else $('prompt').textContent=promptFor(t,$('cardMinutes').value);
  $('source').href=t.source;
  $('source').textContent=t.grade==='C'?'Related research ↗':'Construction source ↗';

  $('proof').replaceChildren();
  $('measure').textContent=t.id;
  if(t.id==='AN06-18'){
    const link=node('a',' · Read the derivation ↗',$('proof'));link.href='an06-bound.html';link.target='_blank';link.rel='noopener';
  }
  if(t.boundSource){
    const a=node('a',' · Bound evidence ↗',$('proof'));a.href=t.boundSource;a.target='_blank';a.rel='noopener noreferrer';
  }
  $('prompt').parentNode.open=false;
  $('detail').showModal();$('detail').scrollTop=0;
  history.replaceState(null,'','#task='+t.id+(key?'&entry='+key:''));
  viewer.open(t,key);
}
$('inspect').onclick=()=>openTask(selected);

document.querySelector('.close').onclick=()=>$('detail').close();
$('detail').onclick=e=>{if(e.target===$('detail'))$('detail').close()};
$('detail').onclose=()=>{
 if($('detail').open)return;
 const previousId=active?.id;
 touring=false;viewer.hide();clearTimeout(timer);$('message').textContent='';if(new URLSearchParams(location.hash.slice(1)).get('task')===previousId)history.replaceState(null,'',location.pathname+location.search)};
function route(){
  const q=new URLSearchParams(location.hash.slice(1));
  if(q.has('profiles'))return profile(q.get('profiles'));
  const t=lookup(q.get('task'));
  if(t&&(t.group==='Challenge'||(t.historyRevision&&q.get('entry')))){options('',t.id);$('field').value='';openTask(t,q.get('entry'))}
}
window.addEventListener('hashchange',route);
async function copyTask(t,n=$('time').value){
  try{
    await navigator.clipboard.writeText(promptFor(t,n));
    clearTimeout(timer);
    const el=$('message');
    ($('detail').open?$('detail'):document.body).append(el);
    el.textContent='Copied '+t.id+' · '+n+' min';
    timer=setTimeout(()=>el.textContent='',2800);
  }catch{
    if(!$('detail').open)openTask(t);
    $('prompt').parentNode.open=true;
    $('prompt').scrollIntoView({block:'start'});
    const range=document.createRange();range.selectNodeContents($('prompt'));
    getSelection().removeAllRanges();getSelection().addRange(range);
  }
}
$('copy').onclick=()=>copyTask(selected);
$('dCopy').onclick=()=>copyTask(active,Number($('cardMinutes').value));
mountCatalogue();
viewer.start();
const count=rel=>challenge.filter(t=>t.result===rel).length;

const {action,lineTable}=viewer;
const jump=(t,k,label)=>action(label,()=>openTask(t,k));
function models(view){
 for(const b of $('board-tabs').children)b.setAttribute('aria-pressed',b.dataset.view===view);
 const rows=$('modelRows');rows.scrollTop=0;
 if(view==='overall'){
  $('boardNote').textContent='Only models with results on all '+challenge.length+' challenges receive an overall score. Each problem family has equal weight.';
  const leader=document.createElement('span');
  leader.append(rankBadge(1),'  Sol 6.2 high');
  lineTable(rows,['Model','Track','Budget','Coverage','Above Reference','Tied','Below','Score'],[
   [leader,'Program','10 min',challenge.filter(t=>t.x).length+' / '+challenge.length,count('Above'),count('Tie'),count('Below'),pilotScore.toFixed(2)]
  ]);
 }else if(view==='family'){
  $('boardNote').textContent='Select a family to inspect each size and jump to a result.';
  rows.replaceChildren();const select=node('select','',rows);select.setAttribute('aria-label','Model results by family');
  for(const f of [...new Set(challenge.map(t=>t.family||t.f))].sort())select.add(new Option(f+' · '+challenge.find(t=>(t.family||t.f)===f).title,f));
  const div=node('div','',rows);if(challenge.some(t=>t.f==='DS03'))select.value='DS03';
  select.onchange=()=>lineTable(div,['Instance','Search Base','Reference','Sol · 10 min','Points'],challenge.filter(t=>(t.family||t.f)===select.value).map(t=>{
   const points=node('span',t.points,document.createDocumentFragment());
   if(t.group==='Challenge'&&t.result==='Above')referenceMark(points);
   return [jump(t,null,t.id),jump(t,'base',short(t.l)),jump(t,'ref',short(t.s)),t.x?jump(t,'sol',short(t.x)):'Review',points];
  }));
  select.onchange();
 }
}
for(const b of $('board-tabs').children)b.onclick=()=>models(b.dataset.view);
models('overall');
const communityRule='Your highest challenge score in each family counts once. Each point above 60 counts twice.';
function userTable(holder,users){
 const rows=lineTable(holder,['Contributor','Rank','Points','Families','Matched','Above Reference','Verified'],users.map(u=>{
  const name=document.createElement('a');name.textContent=u.name+' ↗';name.href='#profiles='+u.id;
  name.onclick=e=>{e.preventDefault();profile(u.id)};
  return [name,u.rank?rankBadge(u.rank):'—',u.points,u.families,u.matched,u.breakthroughs,u.verified];
 }));
 rows.closest('table').className='community-table';
 users.forEach((u,i)=>{
  rows.children[i].dataset.summary=[
   u.families+(u.families===1?' family':' families'),u.matched+' matched',
   u.breakthroughs+' above reference',u.verified+' verified'
  ].join(' · ');
 });
}
function community(ready=false){
 $('communityNote').textContent=atlas.users.length?communityRule:ready?'No verified community submissions yet.':'Loading verified results…';
 userTable($('users'),atlas.users);
}
community();
if(window.standings)standings.start();
else $('communityNote').textContent='Standings unavailable. Reload this page to retry.';
function profileElement(tag,parent,cls,text=''){
 const el=node(tag,text,parent);
 el.className=cls;
 return el;
}
function profileMetric(holder,title,value){
 const box=profileElement('div',holder,'contribution');
 node('dt',title,box);node('dd','',box).append(value);
}
// Keep the position in objective units. Scores use a different, nonlinear scale.
function objectivePosition(base,ref,value){
 function parts(x){
  const [n,d='1']=String(x).split('/');
  return [BigInt(n),BigInt(d)];
 }
 try{
  const [a,b]=parts(base),[c,d]=parts(ref),[e,f]=parts(value);
  const num=(e*b-a*f)*d,den=(c*b-a*d)*f;
  if(!den)return null;
  if(den>0n ? num<0n||num>den : num>0n||num<den)return null;
  return Number(num*100000n/den)/1000;
 }catch{return null}
}
function comparison(container,t,f){
 const graph=profileElement('div',container,'comparison');
 const direction=t.dir==='min'?'lower is better':'higher is better';
 profileElement('span',graph,'measure-caption','Record · '+direction);
 const pos=objectivePosition(t.l,t.s,f.value);
 const scale=profileElement('div',graph,'objective-scale');
 const labels=[['Search Base',t.l],['Result',f.value],['Reference',t.s]];
 const display=labels.map(([,v])=>short(String(v)));
 const distinct=labels.some(([,v],i)=>labels.some(([,w],j)=>v!==w&&display[i]===display[j]));
 if(pos!==null&&!distinct&&display.every(v=>v.length<9)){
  scale.style.setProperty('--result',pos+'%');
  profileElement('div',scale,'objective-track').setAttribute('aria-hidden','true');
 }else scale.classList.add('plain');
 labels.forEach(([name,value],i)=>{
  const item=profileElement('div',scale,['start-value','result-value','end-value'][i]);
  node('span',name,item);
  node('b',distinct&&String(value).length<16?value:display[i],item).title=String(value);
 });
}
function profileResults(user,root){
 const stats=profileElement('dl',$('profileHeader'),'profile-stats');
 profileMetric(stats,'Overall rank',rankBadge(user.rank,'#'));
 profileMetric(stats,'Leaderboard points',user.points);
 profileMetric(stats,'Verified programs',user.verified);
 const items=user.history.map(h=>{
   const t=lookup(h.task);
   return {h,t,f:t.frames.find(f=>f.key===h.key&&f.author===user.id)};
 }).filter(r=>r.f);
 // Rounded scores may carry a strict inequality at the reference or bound.
 const byScore=({f})=>Number(String(f.points).replace(/^[<>]/,''))||0;
 const side=({f})=>({'<':-1,'>':1})[String(f.points)[0]]||0;
 items.sort((a,b)=>Number(b.h.familyPoints!=null)-Number(a.h.familyPoints!=null)||Number(b.h.best)-Number(a.h.best)||byScore(b)-byScore(a)||side(b)-side(a));
 if(!items.length)return;
 let review;
 const stage=profileElement('section',root,'profile-feature');
 const listing=items.length>1?profileElement('section',root,'profile-list'):null;
 const buttons=[];
 function select(index){
  const {h,t,f}=items[index];
  root.dataset.selected=h.key;
  viewer.clear(stage);
  const frame=profileElement('div',stage,'profile-art');
  viewer.card(frame,t,h.key,h.rank);
  const detail=profileElement('div',stage,'profile-details');
  profileElement('div',detail,'result-field',t.id+' · '+t.field);
  if(aboveReference(t,f))referenceMark(detail.lastElementChild);
  node('h3',t.title,detail);
  const stats=profileElement('dl',detail,'result-stats');
  profileMetric(stats,'Score',f.points);
  profileMetric(stats,'Points earned',h.familyPoints??'—');
  profileMetric(stats,'Community rank',rankBadge(h.rank,'#'));
  comparison(detail,t,f);
  const link=node('a','View construction',detail);
  link.href='#task='+t.id+'&entry='+h.key;
  link.className='open-construction';
  link.onclick=e=>{
   if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   e.preventDefault();openTask(t,h.key);
  };
  review?.show(t,f,detail);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
 }
 if(listing){
  node('h3','Verified submissions',listing);
  const header=profileElement('div',listing,'submission-columns');
  for(const label of ['Challenge','Record','Rank','Score'])node('span',label,header);
  items.forEach(({t,h,f},i)=>{
    const btn=action('',()=>{
      // Keep an explicitly selected history entry while new results arrive.
      root.dataset.pinned=h.key;
      select(i);$('people').scrollTop=0;
      stage.querySelector('.open-construction').focus({preventScroll:true});
    });
    btn.className='submission-columns';
    const title=node('span',t.title,btn);
    const credit=t.group!=='Challenge'?'Archived':h.familyPoints!=null?'+'+h.familyPoints+' pts':'Not counted';
    node('small',t.id+' · '+credit,title);
    if(aboveReference(t,f))referenceMark(title);
    node('span',short(f.value),btn).title=f.value;
    btn.append(rankBadge(h.rank));
    node('span',f.points,btn);
    listing.append(btn);buttons.push(btn);
  });
 }
 const saved=items.findIndex(r=>r.h.key===root.dataset.pinned);
 select(Math.max(0,saved));
 researchFor('profiles/'+user.id).then(data=>{
  if(!data||!stage.isConnected)return;
  review=data;
  review.downloads(items,stage);
  buttons.forEach((b,i)=>review.label(items[i].t,items[i].f,b.firstElementChild));
  const selected=items.find(item=>item.h.key===root.dataset.selected);
  if(selected)review.show(selected.t,selected.f,stage.querySelector('.profile-details'));
 });
 const note=profileElement('p',root,'contribution-rule');
 note.append(communityRule+' Totals use unrounded scores.');
}
let profileRequest=0;
function profile(id){
 const request=++profileRequest;
 const root=$('profilesContent'),user=atlas.users.find(u=>u.id===id);
 const panel=$('people'),wasOpen=panel.open;
 if($('detail').open)$('detail').close();
 if(!wasOpen||root.dataset.user!==user?.id)delete root.dataset.pinned;
 delete root.dataset.selected;
 root.dataset.user=user?.id||'';
 panel.classList.toggle('contributor',!!user);
 viewer.clear(root);
 $('profileHeader').querySelector('.profile-stats')?.remove();
 $('allProfiles').hidden=!user;
 $('allProfiles').onclick=()=>profile('');
 $('personTitle').textContent=user?user.name:'Profiles';
 $('profileNote').hidden=!!user;
 if(user&&user.history)profileResults(user,root);
 else if(user){
  root.textContent='Loading submissions…';
  standings.historyFor(user).then(history=>{
   if(request!==profileRequest||!panel.open)return;
   user.history=history;root.replaceChildren();profileResults(user,root);
  }).catch(()=>{
   if(request===profileRequest)standings.retry(root,'Submissions unavailable.',()=>profile(id));
  });
 }
 else{
  $('profileNote').textContent='Select a contributor to view their verified constructions.';
  if(atlas.users.length)userTable(node('div','',root),atlas.users);
 }
 history.replaceState(null,'','#profiles'+(user?'='+user.id:id&&/^[a-z0-9-]{1,39}$/.test(id)?'='+id:''));
 if(!wasOpen)panel.showModal();
 panel.scrollTop=0;
}
$('people').querySelector('.close').onclick=()=>$('people').close();
$('people').onclose=()=>{if(!$('people').open&&location.hash.startsWith('#profiles'))history.replaceState(null,'',location.pathname+location.search)};
let tourIndex=0,touring=false;
function tour(step){
 touring=true;
 tourIndex=(tourIndex+step+tourTasks.length)%tourTasks.length;
 $('tourcount').textContent=(tourIndex+1)+' / '+tourTasks.length;
 openTask(tourTasks[tourIndex]);
}
$('tour').onclick=()=>{tourIndex=0;tour(0)};
$('previous-task').onclick=()=>tour(-1);$('next-task').onclick=()=>tour(1);
route();
