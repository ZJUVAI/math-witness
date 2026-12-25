// Run with node tests/scene_packs.cjs. Compare the actual renderer commands on
// both paths, including values, timing, color, alpha and drawing order.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const assert=require('node:assert/strict');
const docs=path.resolve(__dirname,'../docs');
const read=name=>fs.readFileSync(path.join(docs,name));
const hash=b=>crypto.createHash('sha256').update(b).digest();
const atlas=JSON.parse(read('data.js').toString().split(/^const atlas = /)[1].trim().slice(0,-1));
const tasks=new Map(atlas.tasks.map(t=>[t.id,t]));
const manifest=JSON.parse(read('index.html').toString().match(/id="scene-packs">(.+?)<\/script>/)[1]);
global.window={};
require(path.join(docs,'witness.js'));
function commands(t,scene,row,seconds){
 const history=[];
 const ctx=new Proxy({globalAlpha:1},{
  get(o,k){return k in o?o[k]:(...args)=>history.push(k,...args)},
  set(o,k,v){o[k]=v;history.push(k,v);return true}
 });
 const object=JSON.parse(row.raw);
 if(row.links)object.links=row.links;
 const title=window.drawWitness(ctx,{x:0,y:0,w:192,h:150},{...t,instance:scene.instance},object,seconds);
 return [title,history];
}
let frames=0,compared=0;
const covered=new Set();
for(const [name,[integrity,entries]] of Object.entries(manifest)){
 const bytes=read('packs/'+name+'.json'),pack=JSON.parse(bytes);
 assert.equal(hash(bytes).toString('base64'),integrity);
 assert.equal(hash(bytes).toString('hex').slice(0,16),name);
 for(const [id,rev] of Object.entries(entries)){
  assert(!covered.has(id));covered.add(id);
  const t=tasks.get(id),raw=read('scenes/'+id+'.json'),original=JSON.parse(raw);
  assert.equal(rev,t.revision);
  assert.equal(hash(raw).toString('hex').slice(0,16),rev);
  assert.deepEqual(pack[id].frames,original.frames,id);
  frames+=original.frames.length;
  if(JSON.stringify(original.instance)===JSON.stringify(pack[id].instance))continue;
  for(const row of original.frames){
   for(const s of [0,1.6,3.18]){
    assert.deepEqual(commands(t,pack[id],row,s),commands(t,original,row,s),id+' '+row.key+' '+s);
    compared++;
   }
  }
 }
}
console.log(covered.size,'scenes,',frames,'unchanged frames,',compared,'draw comparisons for compact instances');
