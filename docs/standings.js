'use strict';
// Only the small, server-ranked summary is required to render Community.
// Every other resource is immutable and identified by its exact content.
const communityRule='Your highest challenge score in each family counts once. Each point above 60 counts twice.';
const communityMetrics=[
 ['Rank','Contributors are ranked by total points before rounding. Ties are broken by families above the reference, then by families at the reference.'],
 ['Points','The sum of your best scores across families, plus one bonus point for each point above 60 in each family.'],
 ['Families','Number of scored problem families with a verified submission. Different sizes of the same problem count once.'],
 ['At Reference','Families where your best score equals the reference exactly (60 points). A higher score moves the family to Above Reference.'],
 ['Above Reference','Families where your best score beats the reference (over 60 points). A research record requires separate review.'],
 ['Verified','Total verified submissions, including multiple successful programs for the same challenge.']
];
function explainMetric(th,text){
 const button=document.createElement('button');
 button.type='button';button.className='metric-label';button.textContent=th.textContent;
 const tip=document.createElement('span');
 tip.className='metric-tip';tip.textContent=text;tip.setAttribute('role','tooltip');
 tip.id='metric-'+th.cellIndex+'-'+th.closest('.community-table').parentElement.id;
 button.setAttribute('aria-describedby',tip.id);
 th.replaceChildren(button,tip);
 if(!tip.showPopover){tip.hidden=true;button.title=text;return}
 tip.popover='auto';
 function hide(){tip.hidePopover()}
 function show(){
  if(tip.matches(':popover-open'))return;
  tip.showPopover();openMetric=tip;
  const r=button.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(10,Math.min(innerWidth-w-10,r.left+(r.width-w)/2))+'px';
  tip.style.top=(r.bottom+h+10<innerHeight?r.bottom+8:Math.max(8,r.top-h-8))+'px';
 }
 button.onpointerenter=e=>{if(e.pointerType==='mouse')show()};
 button.onpointerleave=e=>{if(e.pointerType==='mouse')hide()};
 button.onfocus=()=>{if(button.matches(':focus-visible'))show()};
 button.onblur=hide;
 button.onclick=show;
}
let openMetric;
function dismissMetric(){
 if(openMetric?.isConnected)openMetric.hidePopover();
 openMetric=null;
}
if(HTMLElement.prototype.showPopover){
 window.addEventListener('scroll',dismissMetric,true);
 window.addEventListener('resize',dismissMetric);
}
function userTable(holder,users){
 const rows=viewer.lineTable(holder,['Contributor',...communityMetrics.map(([label])=>label)],users.map(u=>{
  const name=document.createElement('a');name.textContent=u.name+' ↗';name.href='#profiles='+u.id;
  name.onclick=e=>{if(typeof profile==='function'){e.preventDefault();profile(u.id)}};
  return [name,u.rank?rankBadge(u.rank):'—',u.points,u.families,u.matched,u.breakthroughs,u.verified];
 }));
 const table=rows.closest('table');
 table.className='community-table';
 const guide=document.createElement('details');
 guide.className='metric-guide';
 node('summary','What do these numbers mean?',guide);
 for(const [i,[label,text]] of communityMetrics.entries()){
  explainMetric(table.tHead.rows[0].cells[i+1],text);
  const line=node('p','',guide);
  node('strong',label+' ',line);line.append(text);
 }
 table.before(guide);
 users.forEach((u,i)=>{
  rows.children[i].dataset.summary=[
   u.families+(u.families===1?' family':' families'),u.matched+' at reference',
   u.breakthroughs+' above reference',u.verified+' verified'
  ].join(' · ');
 });
}
function community(ready=false,users=atlas.users){
 $('communityNote').textContent=users.length?communityRule:ready?'No verified community submissions yet.':'Loading verified results…';
 userTable($('users'),users);
}
window.standings=(()=>{
 let model;
 const mirror='https://raw.githubusercontent.com/ZJUVAI/math-witness/main/docs/';
 const hash=/^[0-9a-f]{64}$/;
 const base=document.querySelector('meta[name="atlas-base"]').content;
 const cache=new Map();
 let generation,checking,firstSource,usingCatalog=false;
 const local=location.protocol==='file:';
 async function digest(bytes){
  const sum=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function read(url,ms,mutable=false,background=false){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
  try{
   const response=await fetch(url,{signal:controller.signal,credentials:'omit',priority:background?'low':'auto',
    cache:mutable?'no-store':'default',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('HTTP '+response.status);
   return await response.arrayBuffer();
  }finally{clearTimeout(timer)}
 }
 const parse=bytes=>JSON.parse(new TextDecoder().decode(bytes));
 function asset(id,source,background=false,timeout=30000){
  if(!hash.test(id))return Promise.reject(Error('Invalid asset ID'));
  if(cache.has(id)){
   // Keep recently revisited cards in the bounded cache.
   const hit=cache.get(id);
   cache.delete(id);cache.set(id,hit);
   return hit;
  }
  const request=(async()=>{
   for(const origin of [source,source?'':mirror]){
    try{
     const bytes=await read(origin+'views/'+id+'.json',timeout,false,background);
     if(await digest(bytes)!==id)throw Error('Invalid asset digest');
     return parse(bytes);
    }catch(error){if(origin!==source)throw error}
   }
  })();
  cache.set(id,request);
  request.catch(()=>{if(cache.get(id)===request)cache.delete(id)});
  if(cache.size>80)cache.delete(cache.keys().next().value);
  return request;
 }
 async function summary(source){
  const key=Math.floor(Date.now()/30000);
  const early=!source&&window.firstStandings;
  if(early)delete window.firstStandings;
  const bytes=await (early||read(source+'standings.json?generation='+key,6000,true));
  if(!bytes)throw Error('Leaderboard request failed');
  const envelope=parse(bytes);
  if(await digest(new TextEncoder().encode(envelope.payload))!==envelope.digest)throw Error('Invalid leaderboard');
  const data=JSON.parse(envelope.payload);
  if(data.schema!==1||data.base!==base||!hash.test(data.revision)||!hash.test(data.catalog)||
     !Array.isArray(data.users)||data.users.some(u=>!hash.test(u.profile)||!Number.isSafeInteger(u.verified))||
     new Set(data.users.map(u=>u.id)).size!==data.users.length)throw Error('Incompatible leaderboard');
  return {...data,source};
 }
 function retry(container,message,action){
  container.textContent=message+' ';
  const b=document.createElement('button');b.textContent='Retry';b.onclick=action;container.append(b);
 }
 function refreshProfile(){
  if(!$('people').open)return;
  const top=$('people').scrollTop;
  profile(new URLSearchParams(location.hash.slice(1)).get('profiles')||'');
  $('people').scrollTop=top;
 }
 function install(data){
  if(generation){
   if(data.revision===generation.revision)return;
   // A slower CDN must not roll back already displayed submissions.
   const counts=new Map(data.users.map(u=>[u.id,u.verified]));
   if(generation.users.some(u=>!counts.has(u.id)||counts.get(u.id)<u.verified))return;
  }
  const previous=generation;
  generation=data;
  if(model)model.users=data.users;
  community(true,data.users);
  document.documentElement.dataset.standingsRevision=data.revision;
  document.documentElement.dataset.synced='true';
  if(model)refreshProfile();
  if(location.hash==='#problems')cardIndex(data,false);
  else if(coverReady)primeCards();
  if(previous&&usingCatalog)catalog().catch(catalogError);
 }
 // A missing or out-of-date preview is never required for a verified result.
 function cardIndex(current,background){
  if(!hash.test(current.cards))return null;
  return current.index??=asset(current.cards,current.source,background,4000).catch(()=>null);
 }
 let coverReady=false;
 function primeCards(){
  if(!generation||location.hash||document.hidden||navigator.connection?.saveData||
     ['slow-2g','2g'].includes(navigator.connection?.effectiveType))return;
  cardIndex(generation,true);
 }
 // Warm just one small index, after the first replay and the standings.
 addEventListener('firstreplayready',()=>{coverReady=true;primeCards()},{once:true});
 async function leader(t,background,needed){
  if(!generation){if(!checking)refresh();await firstSource}
  const current=generation;
  if(!current||current.ready)return null;
  if(!background)usingCatalog=true;
  const index=await cardIndex(current,background);
  const row=index?.[t.id];
  if(!row||generation!==current||current.ready||!hash.test(row.asset)||!row.revision)return null;
  if(needed&&!needed())return null;
  const [frame,instance]=await Promise.all([
   row.frame??asset(row.asset,current.source,background),
   row.instance?asset(row.instance,current.source,background):undefined
  ]);
  if(current!==generation||current.ready||frame.key!==row.key)return null;
  t.revision=row.revision;t.cardLoaded=true;
  return {task:{...t,instance},frames:[{...frame,place:row.place,object:undefined}]};
 }
 function catalogError(error){
  console.warn('Keeping previous task metadata',error.message);
  retry($('note'),'Problem data unavailable.',()=>catalog().then(()=>{$('note').textContent=''}).catch(catalogError));
 }
 function refresh(){
  if(checking)return checking;
  // Display Pages immediately. A blocked mirror never delays the local result.
  const use=async source=>{
   try{install(await summary(source));return true}
   catch(error){console.warn('Leaderboard source unavailable',error.message);return false}
  };
  const site=use('');
  const remote=location.hostname==='zjuvai.cn'?use(mirror):Promise.resolve(false);
  const sources=[site,remote];
  firstSource=new Promise(resolve=>{
   for(const source of sources)source.then(ok=>{if(ok)resolve()});
   Promise.all(sources).then(resolve);
  });
  checking=Promise.all(sources).then(ok=>{
   if(!ok.some(Boolean)){
    retry($('communityNote'),generation?'Showing the last verified standings.':'Standings unavailable.',refresh);
   }else if($('communityNote').querySelector('button'))community(true,generation.users);
  }).finally(()=>{checking=null});
  return checking;
 }
 function start(){
  if(local)return;
  refresh();
  setInterval(()=>{if(!document.hidden)refresh()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 }
 async function catalog(background=false){
  if(local)return;
  if(!background)usingCatalog=true;
  if(!generation){if(!checking)refresh();await firstSource}
  const current=generation;
  if(!current)throw Error('Standings unavailable');
  if(!current.ready){
   current.ready=asset(current.catalog,current.source,background).then(index=>{
    if(current!==generation)return;
    const changed=new Set();
    for(const t of tasks){
     const row=index[t.id];
     if(!row||!row.frames.length||row.frames.some(f=>!hash.test(f.asset)))throw Error('Incomplete task index');
     if((t.view||t.cardLoaded)&&t.revision!==row.revision)changed.add(t.id);
    }
    for(const t of tasks){
     const row=index[t.id];
     Object.assign(t,{view:row,viewOrigin:current.source,frames:row.frames,revision:row.revision,w:row.best,room:row.room});
    }
    for(const row of document.querySelectorAll('#atlasTable tbody tr'))row.refreshResult?.();
    if(changed.size)viewer.refresh(changed);
   }).catch(e=>{delete current.ready;throw e});
  }
  await current.ready;
  if(current!==generation)return catalog(background);
 }
 async function historyFor(user){
  const current=generation;
  const [result]=await Promise.all([asset(user.profile,current.source),catalog()]);
  if(current!==generation||result.id!==user.id||result.history.length!==user.verified||
     result.history.some(h=>!lookup(h.task)?.frames.some(f=>f.key===h.key&&f.author===user.id&&f.value===h.value)))
    throw Error('Profile revision mismatch');
  return result.history;
 }
 function attach(atlas){
  model=atlas;
  if(generation)model.users=generation.users;
 }
 return {attach,start,refresh,leader,catalog,catalogError,asset,historyFor,retry};
})();

community(false,[]);
standings.start();
// Resolve direct visits before the cover observer runs. Native fragment
// scrolling can wait for the last deferred script and start an offscreen replay.
if(['#community','#problems','#board'].includes(location.hash)){
 $(location.hash.slice(1)).scrollIntoView({behavior:'instant'});
}
