// Run with node tests/card_loading.cjs. Simulate viewport transitions while
// requests are outstanding, without a browser or network dependency.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../docs/catalogue.js','utf8');
function harness(saveData=false){
 const events={},frames=[],observers=[],visible=new Map(),requests=[];
 const cards=Array.from({length:24},(_,id)=>({
  dataset:{family:String(id)},task:{id,revision:'a'},isConnected:true,
  getBoundingClientRect:()=>({top:800+id*50,bottom:850+id*50})
 }));
 const context={
  location:{protocol:'https:',hash:'#community'},navigator:{connection:{saveData}},
  document:{documentElement:{dataset:{standingsRevision:'v1'}},readyState:'complete',
   querySelector:()=>null,querySelectorAll:()=>cards,addEventListener(){}},
  innerHeight:800,innerWidth:1200,scrollY:0,
  IntersectionObserver:class {
   constructor(fn){observers.push((target,isIntersecting)=>fn([{target,isIntersecting}]))}
   observe(){} unobserve(){}
  },
  window:{requestIdleCallback:fn=>fn()},requestIdleCallback:fn=>fn(),
  requestAnimationFrame:fn=>frames.push(fn),addEventListener:(key,fn)=>events[key]=fn
 };
 const load=(task,key,opts)=>new Promise(resolve=>requests.push({task,key,opts,resolve}));
 const loader=vm.runInNewContext(source+'\ncreateCardLoader',context)(visible,load);
 cards.forEach(loader.observe);
 const pump=()=>frames.splice(0).forEach(fn=>fn());
 return {loader,visible,requests,cards,pump,events,context,watch:observers[0],near:observers[1]};
}
(async()=>{
 const h=harness();
 h.near(h.cards[0],true);
 h.events.coverbuffered();h.pump();
 assert.equal(h.requests.length,0,'standalone leaderboard remains independent');
 h.context.location.hash='';
 h.events.coverbuffered();h.pump();
 assert.equal(h.requests.length,5);
 assert(h.requests.every(r=>r.opts.background&&r.key==='leader'));
 assert.equal(h.visible.size,0);
 const card=h.cards[0];
 h.watch(card,true);h.pump();
 const old=h.requests.at(-1);
 assert.equal(old.task,card.task);
 assert(!old.opts.background);
 card.task.revision='b';h.loader.enqueue(card);h.pump();
 const fresh=h.requests.at(-1);
 fresh.resolve({task:{revision:'b'}});old.resolve({task:{revision:'a'}});
 await new Promise(setImmediate);
 assert.equal(h.visible.get(card).task.revision,'b');
 h.loader.unobserve(card);
 assert.equal(fresh.opts.needed(),false);
 assert(!h.visible.has(card));
 const limited=harness(true);
 assert(!limited.near);
 limited.cards.forEach(c=>limited.watch(c,true));limited.pump();
 assert.equal(limited.requests.length,16);
 limited.cards.forEach(c=>limited.watch(c,false));
 limited.requests.forEach(r=>r.resolve(null));
 await new Promise(setImmediate);limited.pump();
 assert.equal(limited.requests.length,16,'skip queued cards outside viewport');
 console.log('Card priorities, limits, isolation and stale replies passed');
})().catch(e=>{console.error(e);process.exitCode=1});
