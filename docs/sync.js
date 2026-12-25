// Use one reviewed generation for the visible cards, results and profiles.
(()=>{
 const base=document.querySelector('meta[name="atlas-base"]').content;
 const initial=new Map(tasks.map(t=>[t.id,{revision:t.revision,frames:t.frames,w:t.w,room:t.room}]));
 let previous=new Set(),revision=window.initialRevision||null,busy=false;
 async function apply(feed){
   if(feed.version!==atlas.version||feed.base!==base)throw Error('Render version mismatch');
   const changed=new Set(),staged=[];
   if(!Array.isArray(feed.users)||!Array.isArray(feed.changes))throw Error('Incomplete feed');
   const encode=new TextEncoder();
   const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
   for(const item of feed.changes){
     const {id,prior,scene,frames}=item;
     if(changed.has(id)||initial.get(id)?.revision!==prior||id!==scene.id||scene.frames.length!==frames.length)throw Error('Scene version mismatch');
     scene.frames.forEach((f,j)=>{
       const mismatch=['key','value','points','who','author'].find(key=>f[key]!==frames[j][key]);
       if(mismatch)throw Error('Result mismatch on '+id+' / '+f.key+' / '+mismatch);
       JSON.parse(f.raw);
     });
     const t=lookup(id),keys=new Set(frames.map(f=>f.key));
     if(!t||(t.group!=='Challenge'&&!(t.group==='Archive'&&t.historyRevision===item.revision))||keys.size!==frames.length||initial.get(id).frames.some((f,i)=>f.key!==frames[i]?.key||f.value!==frames[i]?.value))throw Error('Wrong panel');
     await Promise.all(scene.frames.map(async f=>{
       if(await digest(f.raw)!==f.sha)throw Error('Invalid construction');
       const object=f.drawing??JSON.parse(f.raw);
       const ctx=document.createElement('canvas').getContext('2d');
       const label=drawWitness(ctx,{x:0,y:0,w:140,h:120},{...t,instance:scene.instance},f.links?{...object,links:f.links}:object,0);
       if(!label||/awaiting|no reviewed/i.test(label))throw Error('Unsupported construction');
     }));
     changed.add(id);staged.push([t,item])
   }
   for(const u of feed.users){
     if(!Array.isArray(u.history)||!u.history.every(e=>staged.some(([t,item])=>t.id===e.task&&item.frames.some(f=>f.author===u.id&&f.key===e.key))))throw Error('Orphan result');
   }
   // A lagging CDN or an out-of-order response must never erase accepted results.
   for(const id of previous){
     const incoming=changed.has(id)&&staged.find(([task])=>task.id===id)[1];
     const retained=new Map(incoming?incoming.scene.frames.map(f=>[f.key,f]):[]);
     for(const f of window.renderUpdates[id].frames){
       if(!f.author)continue;
       const next=retained.get(f.key);
       if(!next||next.sha!==f.sha||next.author!==f.author||next.value!==f.value)
         return false;
     }
   }
   const affected=new Set([...previous,...changed]);
   window.renderUpdates??={};
   for(const id of previous)if(!changed.has(id)){
     delete window.renderUpdates[id];Object.assign(lookup(id),initial.get(id))
   }
   for(const [t,item]of staged){
     t.revision=item.revision;t.frames=item.frames;
     t.w=item.best??initial.get(t.id).w;t.room=item.room??initial.get(t.id).room;
     window.renderUpdates[t.id]=item.scene;
   }
   previous=changed;atlas.users=feed.users;community(true);viewer.refresh(affected);
   for(const row of document.querySelectorAll('#atlasTable tbody tr'))row.refreshResult?.();
   if($('people').open){
     const top=$('people').scrollTop;
     profile(new URLSearchParams(location.hash.slice(1)).get('profiles')||'');$('people').scrollTop=top
   }
   document.documentElement.dataset.synced='true';
   return true;
 }
 if(window.initialFeed)apply(window.initialFeed).catch(e=>console.warn('Keeping the original panel',e.message));
 if(location.protocol==='file:'){
   if(!document.querySelector('meta[name="internal"]'))return;
   const load=name=>new Promise((resolve,reject)=>{
     const tag=document.createElement('script');
     tag.onload=()=>{tag.remove();resolve()};
     tag.onerror=()=>{tag.remove();reject(Error(name))};
     tag.src=name+'.js?time='+Date.now();document.head.append(tag)
   });
   const check=async()=>{
     if(document.hidden||busy)return;
     busy=true;
     try{
       await load('revision');
       if(window.latestRevision!==revision){
         await load('feed');
         if(window.initialRevision!==window.latestRevision)throw Error('Refresh pending');
         await apply(window.initialFeed);revision=window.latestRevision;
       }
     }catch(e){console.warn('Keeping the previous verified revision',e.message)}
     finally{busy=false}
   };
   setInterval(check,15000);document.addEventListener('visibilitychange',check);
   return
 }
 function unavailable(){
   $('communityNote').dataset.retry='true';
   $('communityNote').textContent=revision
    ?'Showing the last verified standings. Retrying the update…'
    :'Verified standings are temporarily unavailable. Retrying…';
 }
 // The repository publishes immutable snapshots independently of Pages.
 // Public reads are infrequent, credential-free and optional. Pages stays usable
 // on networks that block GitHub or share a rate-limited public address.
 const repository='https://raw.githubusercontent.com/ZJUVAI/math-witness/main/docs/';
 let probeAfter=0,lastPages=null;
 async function read(path,remote,pointer){
   const url=(remote?repository:'')+path+(pointer?'?generation='+Math.floor(Date.now()/30000):'');
   const options={credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(pointer?5000:60000)};
   if(pointer)options.cache='no-store';

   const response=await fetch(url,options);
   if(!response.ok)throw Error('Snapshot request failed: '+response.status);
   return response;
 }
 async function pointer(remote){
   const next=(await (await read('revision.json',remote,true)).json()).revision;
   if(typeof next!=='string'||!/^[0-9a-f]{64}$/.test(next))throw Error('Invalid leaderboard revision');
   return next;
 }
 async function install(next,remote){
   if(next===revision)return true;
   const bytes=await (await read('updates/'+next+'.json',remote,false)).arrayBuffer();
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==next)throw Error('Stale snapshot');
   if(!await apply(JSON.parse(new TextDecoder().decode(bytes))))return false;
   revision=next;
   document.documentElement.dataset.standingsRevision=next;
   return true;
 }
 async function refresh(){
   if(document.hidden||busy)return;
   busy=true;
   try{
     const probe=Date.now()>=probeAfter;
     if(probe)probeAfter=Date.now()+60000;
     const [site,live]=await Promise.all([pointer(false).catch(()=>null),
       probe?pointer(true).catch(()=>null):null]);
     if(live&&live!==site){
       try{
         if(await install(live,true)&&site&&!lastPages)lastPages=site;
       }catch(e){console.warn('Repository update deferred',e.message)}
     }
     if(site&&site!==lastPages){
       await install(site,false);
       lastPages=site;
     }
     if(!revision||(!site&&!live))throw Error('No reachable snapshot');
     if($('communityNote').dataset.retry){community(true);delete $('communityNote').dataset.retry}
   }catch(e){unavailable();console.warn('Keeping the previous verified revision',e.message)}
   finally{busy=false}
 }
 setInterval(refresh,15000);document.addEventListener('visibilitychange',refresh);refresh()
})();
