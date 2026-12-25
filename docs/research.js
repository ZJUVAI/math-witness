// Generated routes contain only nonempty partitions. No homepage import.
const routes = {"profiles/minfengzhu": "6aa99739eb26922a30f0a0645fd09a5dc418f5de536c1dadc6389125f4e6d24a", "tasks/CT09-28": "3778bc71c27438522c5cde721ec11ddbdfd4dd095861952bf560c22f84fe0c10", "tasks/DG24-9": "761b2b4b5e1d2cafbcf653abbeed6d622bddbae62f8fc0b774968e7d0b617939"};
const requests = new Map();

export async function load(scope){
 const rev=routes[scope];
 if(!rev)return;
 if(!requests.has(scope)){
  const request=fetch(new URL('./research/'+scope+'.json?rev='+rev,import.meta.url),
    {credentials:'omit'}).then(async response=>{
    if(!response.ok)throw Error('Research index unavailable');
    const bytes=await response.arrayBuffer();
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==rev)throw Error('Stale research index');
    return JSON.parse(new TextDecoder().decode(bytes));
  }).catch(error=>{requests.delete(scope);throw error});
  requests.set(scope,request);
 }
 const labels = {verified:'Independently verified', recognized:'Externally recognized',
                 refinement:'Numerical refinement', reviewing:'Under review'};
 const records=new Map();
 for(const r of await requests.get(scope)){
  if(!Object.hasOwn(labels,r.status)||!/^https:\/\//.test(r.reference))continue;
  if(r.package&&(!['verified','recognized'].includes(r.status)||
    !/^[A-Za-z0-9_-]+\.zip$/.test(r.package)))continue;
  records.set(r.entry,r);
 }
 return {label,show,downloads};
 function find(t,f){
  const r=records.get(f.key);
  if(!r||t.id!==r.task||f.author!==r.author||f.value!==r.value)return;
  const sha=f.sha??window.renderUpdates?.[t.id]?.frames.find(x=>x.key===f.key)?.sha;
  if(sha ? sha===r.sha : f.asset&&f.asset===r.asset)return r;
 }
 function downloads(items,stage){
  const available=items.map(({t,f})=>find(t,f)).filter(r=>r?.package);
  if(!available.length)return;
  const row=document.createElement('div');
  stage.before(row);
  row.className='research-downloads';
  node('strong','Verification packages',row);
  for(const r of available){
   const link=node('a',r.task+' · '+short(r.value)+' ↓',row);
   link.href='research/packages/'+r.package;
   link.download=r.package;
   link.title='Download '+r.package;
  }
  const tip=node('div','These results exceeded the Reference and passed review. Download the ZIP and ask your agent to follow the submission guide inside.',row);
  tip.className='research-guide';
 }
 function label(t,f,parent){
  const r=find(t,f);
  if(r)node('small',labels[r.status],parent).className='research-mark';
 }
 function show(t,f,parent){
  const r=find(t,f);
  if(!r)return;
  const box=node('div','',parent);
  box.className='research-result';
  node('strong',labels[r.status],box);
  node('div',r.comparison,box);
  const links=node('div','',box);
  if(r.package){
   const a=node('a','Download verification package ↓',links);
   a.href='research/packages/'+r.package;
   a.download=r.package;
   a.title='ZIP · Construction, checker, comparison and submission guide';
   a.setAttribute('aria-label','Download verification package for '+t.id+' by '+f.who);
  }
  if(r.reference){
   const a=node('a','Source ↗',links);
   a.href=r.reference;a.target='_blank';a.rel='noopener noreferrer';
  }
 }
}
