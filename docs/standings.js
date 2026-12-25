'use strict';
// Only the small, server-ranked summary is required to render Community.
// Every other resource is immutable and identified by its exact content.
window.standings=(()=>{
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
 async function read(url,ms,mutable=false){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
  try{
   const response=await fetch(url,{signal:controller.signal,credentials:'omit',
    cache:mutable?'no-store':'default',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('HTTP '+response.status);
   return await response.arrayBuffer();
  }finally{clearTimeout(timer)}
 }
 const parse=bytes=>JSON.parse(new TextDecoder().decode(bytes));
 function asset(id,source){
  if(!hash.test(id))return Promise.reject(Error('Invalid asset ID'));
  if(cache.has(id))return cache.get(id);
  const request=(async()=>{
   for(const origin of [source,source?'':mirror]){
    try{
     const bytes=await read(origin+'views/'+id+'.json',30000);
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
  const envelope=parse(await read(source+'standings.json?generation='+key,6000,true));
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
  atlas.users=data.users;
  community(true);
  document.documentElement.dataset.standingsRevision=data.revision;
  document.documentElement.dataset.synced='true';
  refreshProfile();
  if(previous&&usingCatalog)catalog().catch(catalogError);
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
   }else if($('communityNote').querySelector('button'))community(true);
  }).finally(()=>{checking=null});
  return checking;
 }
 function start(){
  if(local)return;
  refresh();
  setInterval(()=>{if(!document.hidden)refresh()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 }
 async function catalog(){
  if(local)return;
  usingCatalog=true;
  if(!generation){if(!checking)refresh();await firstSource}
  const current=generation;
  if(!current)throw Error('Standings unavailable');
  if(!current.ready){
   current.ready=asset(current.catalog,current.source).then(index=>{
    if(current!==generation)return;
    const changed=new Set();
    for(const t of tasks){
     const row=index[t.id];
     if(!row||!row.frames.length||row.frames.some(f=>!hash.test(f.asset)))throw Error('Incomplete task index');
     if(t.view&&t.revision!==row.revision)changed.add(t.id);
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
  if(current!==generation)return catalog();
 }
 async function historyFor(user){
  const current=generation;
  const [result]=await Promise.all([asset(user.profile,current.source),catalog()]);
  if(current!==generation||result.id!==user.id||result.history.length!==user.verified||
     result.history.some(h=>!lookup(h.task)?.frames.some(f=>f.key===h.key&&f.author===user.id&&f.value===h.value)))
    throw Error('Profile revision mismatch');
  return result.history;
 }
 return {start,refresh,catalog,catalogError,asset,historyFor,retry};
})();
