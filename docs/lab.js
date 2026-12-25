'use strict';
(()=>{
const gold='#ffd47b',ice='#e9f7ff',tau=Math.PI*2,lead=.24,searchTime=3.05;
// Same verified trace geometry and coordinate transforms as the landing page.
const fill=(s,f)=>s.id==='PK22-55'?55*f.x*f.x:f.p.length/(f.x*f.x);
function canvas(el,size){
 const r=el.getBoundingClientRect(),dpi=Math.min(devicePixelRatio,2.5);
 if(!r.width||!r.height)return;
 const w=Math.round(dpi*r.width),h=Math.round(dpi*r.height);
 if(w!==el.width||h!==el.height){el.width=w;el.height=h}
 const c=el.getContext('2d');c.resetTransform();c.clearRect(0,0,w,h);
 if(size){c.translate(w/2,h/2);c.scale(w/size,h/size)}
 else c.scale(dpi,dpi);
 c.lineCap='round';c.lineJoin='round';return c
}
function dot(c,x,y,r,fill,stroke,width=1){
 c.beginPath();c.arc(x,y,r,0,tau);
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function line(c,p,color,w=1){
 c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
// Screen coordinates are projections of complete feasible packings.
// Each piece keeps the colour of its destination through the rearrangement.
const boundary='#bfdcffb0',ground='#0e2650',normal=new Map();
function blend(a,b,t){
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')
}
function colours(s){
 if(normal.has(s.id))return normal.get(s.id);
 const end=s.frames.at(-1),round=s.id==='PK22-55';
 const colors=end.p.map(([x,y,a])=>{
   if(round){
     const layer=Math.round((x*x+y*y)/(4*end.x*end.x));
     const tint=({0:'#ffcb70',1:'#ffe2a3',3:'#a8ede5',4:'#79dbcd',7:'#53b9cc',9:'#91cef2',12:'#88a8ec',13:'#719be6'})[layer]||'#9cc7fc';
     return [blend(tint,'#ffffff',.20),tint,blend(tint,'#183d7e',.19)]
   }
   const band=Math.abs(a)>.22;
   const start=band?'#ffe3a0':y>x?'#a9eeea':'#9eb6ff';
   const finish=band?'#ffa775':y>x?'#41b8c2':'#537bce';
   const color=blend(start,finish,Math.min(1,Math.abs(x-y)*.47+.09*(1-y)));
   return [blend(color,'#ffffff',.24),color,blend(color,'#152f62',.11)]
 });
 normal.set(s.id,colors);
 return colors;
}
function ring(c,r,start,end,color,w){
 c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function circles(c,f,t,prev,s,mini=false){
 const R=231,rad=R*f.x,colors=colours(s);
 dot(c,0,0,R+1,ground,boundary,mini?5:1.45);
 if(!mini){
   // Small arcs outside the vessel indicate area already occupied.
   ring(c,R+9,-tau/4,3*tau/4,'#b2d4ff2b',1.2);
   ring(c,R+9,-tau/4,tau*(fill(s,f)-.25),'#ffda88',2.4);
   const turn=tau*(fill(s,f)-.25);
   dot(c,240*Math.cos(turn),240*Math.sin(turn),3.1,'#ffdf94');
 }
 const arrivals=t-lead-searchTime;
 for(const [i,[u,v]]of f.p.entries()){
   const x=R*u,y=-R*v,ri=rad-(mini?0:.72),pal=colors[i];
   if(mini){dot(c,x,y,ri,pal[1]);continue}
   const glow=c.createLinearGradient(x-ri*.45,y-ri,x+ri*.5,y+ri);
   glow.addColorStop(0,pal[0]);glow.addColorStop(.55,pal[1]);glow.addColorStop(1,pal[2]);
   dot(c,x,y,ri,glow,'#f3fcff52',.85);
   if(arrivals>=0&&arrivals<.98){
    const w=Math.max(0,1-Math.abs(arrivals*1.5-.2-Math.hypot(u,v))/.24);
    if(w)dot(c,x,y,ri,'rgba(255,255,238,'+w*.35+')');
   }
 }
}
function squares(c,f,t,prev,s,mini=false){
 // Track the shrinking enclosure with the camera. The dotted outline
 // marks its starting footprint on screen. The readout uses physical units.
 const amount=(s.frames[0].x-f.x)/(s.frames[0].x-s.frames.at(-1).x);
 const r=mini?244:233-39*amount,unit=2*r/f.x,colors=colours(s);
 if(!mini&&amount>.04){
  c.save();c.setLineDash([4,6]);c.strokeStyle='#b9d8ff69';c.lineWidth=1.15;
  c.strokeRect(-233,-233,466,466);c.restore();
  for(const side of [-1,1])for(const axis of [-1,1]){
   const x=side*233,y=axis*233;
   line(c,[[x-side*12,y],[x,y],[x,y-axis*12]],'#badbff91',1.2);
  }
 }
 c.fillStyle=ground;c.fillRect(-r,-r,2*r,2*r);
 const h=r+1.5;
 c.lineWidth=mini?5:1.3;c.strokeStyle=boundary;c.strokeRect(-h,-h,2*h,2*h);
 const arrivals=t-lead-searchTime;
 for(const [i,[u,v,theta]]of f.p.entries()){
   const x=u*r,y=-v*r,w=unit/2-(mini?0:.85),pal=colors[i];
   c.save();c.translate(x,y);c.rotate(-theta);
   if(mini)c.fillStyle=pal[1];
   else{
    const sheen=c.createLinearGradient(-w,-w,w,w);
    sheen.addColorStop(0,pal[0]);sheen.addColorStop(.6,pal[1]);sheen.addColorStop(1,pal[2]);c.fillStyle=sheen;
   }
   c.fillRect(-w,-w,2*w,2*w);
   if(!mini&&arrivals>=0&&arrivals<.95){
    const a=Math.max(0,1-Math.abs(arrivals*2.85-1.32-(u+v)/2)/.28);
    if(a){c.fillStyle='rgba(255,255,230,'+a*.38+')';c.fillRect(-w,-w,2*w,2*w)}
   }
   c.restore()
 }
}
function route(c,f,prev,pts){
 const xy=pts.map(([x,y])=>[(x-500)*.444,(500-y)*.444]);
 for(let i=-222;i<=222;i+=44.4){line(c,[[i,-222],[i,222]],'#b7dfff20');line(c,[[-222,i],[222,i]],'#b7dfff20')}
 const key=(a,b)=>Math.min(a,b)*pts.length+Math.max(a,b);
 const links=state=>{const set=new Map();state.routes.forEach((r,j)=>{
   const path=[0,...r,0];path.slice(1).forEach((b,i)=>set.set(key(path[i],b),[xy[path[i]],xy[b],r[0]]))
 });return set};
 const old=links(prev),now=links(f),changed=[];
 for(const [id,[a,b,s]]of now){
   if(!old.has(id))changed.push([a,b]);
   else line(c,[a,b],['#8fc4ff','#75ddd2','#81a2ed','#b6b5ff','#a4cfea'][s%5],1.55)
 }
 for(const v of changed)line(c,v,gold,3.2);
 for(const [x,y]of xy)dot(c,x,y,2.45,ice,'#1b3765',.65);
 for(const v of changed)for(const [x,y]of v)dot(c,x,y,3.2,gold);
 dot(c,...xy[0],6,gold,'#fff3cf',1.7)
}
function queens(c,f,prev){
 const w=15.2,r=29*w/2;
 for(let j=0;j<29;j++)for(let i=0;i<29;i++){
   c.fillStyle=(i+j)%2?'#7aade83c':'#85b4f217';c.fillRect(i*w-r,j*w-r,w,w)
 }
 for(const color of ['black','white']){
   const before=new Set(prev[color].map(String));
   for(const pos of f[color]){
     const [j,i]=pos,x=(i-14)*w,y=(j-14)*w;
     if(!before.has(String(pos)))dot(c,x,y,7,null,gold,1.8);
     dot(c,x,y,5.1,color==='white'?ice:'#081b3a',color==='white'?'#fff':'#83c4ff',1.1)
   }
 }
}
// Independent seeded example. All determinants fit exactly in JS safe integers.
function triangles(){
 const q=100000,n=47;
 let seed=47;
 const rand=()=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)*q);
 const points=Array.from({length:n},()=>[rand(),rand()]);
 function measure(){
  let min=Infinity,tri;
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
   const a=points[i],b=points[j],c=points[k];
   const det=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
   if(det<min){min=det;tri=[i,j,k]}
  }
  return {min,tri};
 }
 let best=measure();
 const frame=(tries,moved,old)=>({...best,tries,moved,old,p:points.slice(),x:best.min/(2*q*q)});
 const frames=[frame(0)];
 for(let tries=1;tries<=460;tries++){
  const i=best.tri[tries%3],old=points[i];
  points[i]=[rand(),rand()];
  const next=measure();
  if(next.min>best.min){
   best=next;frames.push(frame(tries,i,old));
  }else points[i]=old;
 }
 return {frames};
}
function triangle(c,f){
 const xy=p=>[p[0]*.00448-224,224-p[1]*.00448];
 c.strokeStyle='#87b3e291';c.lineWidth=1.4;c.strokeRect(-224,-224,448,448);
 if(f.old){
  c.setLineDash([5,6]);line(c,[xy(f.old),xy(f.p[f.moved])],'#69e4d8',2);c.setLineDash([]);
  dot(c,...xy(f.old),6,null,'#69e4d8',1.5);
 }
 const path=f.tri.map(i=>xy(f.p[i]));
 line(c,[...path,path[0]],gold,2);
 f.p.forEach((p,i)=>dot(c,...xy(p),f.tri.includes(i)?6:4.3,f.tri.includes(i)?gold:ice));
 if(f.old)dot(c,...xy(f.p[f.moved]),10,null,'#69e4d8',2);
}
const examples={
 'DG01-47':['Heilbronn triangles','Live local search · Unranked','Minimum area ↑','Move one vertex of the smallest triangle. Keep the move only if the smallest area across all triples increases.','Gold marks the new limiting triangle. Teal tracks the accepted move.',triangle],
 'GO03-29':['Peaceable queens','Sol 6.2 · Recorded search','Queens per side ↑','Place more queens of each color while keeping opposing queens out of each other’s lines of attack.','Gold rings mark newly occupied squares.',queens],
 'OR04-335':['Delivery routes','Sol 6.2 · Recorded search','Route length ↓','Reorder stops to cut the total distance while keeping each truck within capacity.','Gold marks new road links.',(c,f,p,s)=>route(c,f,p,s.pts)],
 'PK22-55':['Circles in a circle','Reference-guided demo','Circle radius ↑','Grow 55 equal circles as their centers rearrange inside the unit circle.','The outer ring tracks the occupied area.',(c,f,p,s)=>circles(c,f,0,p,s)],
 'YA09-40':['Squares in a square','Reference-guided demo','Outer side ↓','Rotate and slide 40 unit squares to shrink their enclosing square.','The dashed outline shows the original enclosure.',(c,f,p,s)=>squares(c,f,0,p,s)]
};
// Local, deterministic teaching examples. These never enter the standings.
function localSearch(id){
 const frames=[];
 let seed=502;
 const random=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)*n);
 const save=(object,x,tries)=>frames.push({object,x,tries});
 if(id==='AC15-29'){
  // Greedy distinct differences with a decreasing, randomized look-ahead.
  for(let k=0;k<=60;k++){
   const marks=[0],used=new Set();
   while(marks.length<29){
    let skip=random(1+Math.floor((60-k)/4)),x=marks.at(-1);
    do{x++}while(marks.some(y=>used.has(x-y))||skip-- > 0);
    for(const y of marks)used.add(x-y);
    marks.push(x);
   }
   if(!frames.length||marks.at(-1)<frames.at(-1).x)save({marks},marks.at(-1),k);
  }
 }else{
  const points=[],space=id==='DG03-29';
  const d=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  function valid(p){
   for(let i=0;i<points.length;i++){
    const a=points[i];
    if(a.every((x,j)=>x===p[j]))return false;
    for(let j=0;j<i;j++){
     const b=points[j];
     if(space){
      const [x,y,z]=sub(a,p),[u,v,w]=sub(b,p);
      const l=y*w-z*v,m=z*u-x*w,n=x*v-y*u;
      for(let k=0;k<j;k++){
       const c=points[k];
       if(l*(c[0]-p[0])+m*(c[1]-p[1])+n*(c[2]-p[2])===0)return false;
      }
     }else{
      const x=d(a,p),y=d(b,p),z=d(a,b);
      if(x===y||x===z||y===z)return false;
     }
    }
   }
   return true;
  }
  for(let k=1;k<=500;k++){
   const p=space?[random(29),random(29),random(29)]:[random(32),random(32)];
   if(!valid(p))continue;
   points.push(p);
   if(points.length>=4)save({points:points.slice()},points.length,k);
  }
 }
 return {frames,id};
}
function localPaint(c,f,prev,s){
 drawWitness(c,{x:-260,y:-260,w:520,h:520},lookup(s.id),f.object,0);
}
const extra={
 'DG03-29':['No four coplanar','Points ↑','Try a lattice point. Accept it only when every new tetrahedron has nonzero volume.','Highlighted edges connect four selected points.'],
 'DG11-32':['No isosceles triples','Points ↑','Test a grid point against every existing pair. Reject it if any two sides have equal length.','Rings mark distinct distances from one selected point.'],
 'AC15-29':['Golomb rulers','Length ↓','Build rulers with distinct pairwise distances. Try different gaps and keep each shorter complete ruler.','Each step shows all 29 marks on a feasible ruler.']
};
for(const [id,[title,metric,method,key]] of Object.entries(extra)){
 examples[id]=[title,'Local search · Unranked',metric,method,key,localPaint];
}

// Plot exact objectives relative to this set. No float rounding for ties.
function compare(scene){
 const {task,frames}=scene;
 const candidates=[frames.find(f=>f.key==='base'),...frames.filter(f=>f.key==='sol'||f.author||f.kind==='verified-program'),frames.find(f=>f.key==='ref')].filter(Boolean);
 const values=candidates.map(f=>{
  const [n,d=1n]=f.value.split('/').map(BigInt);
  return {n,d};
 });
 const diff=(a,b)=>a.n*b.d-b.n*a.d;
 const low=values.reduce((a,b)=>diff(a,b)<0n?a:b);
 const high=values.reduce((a,b)=>diff(a,b)>0n?a:b);
 const span=diff(high,low);
 const set=candidates.map((f,i)=>{
  const v=values[i];
  const x=span?Number(1000000n*diff(v,low)*high.d/(span*v.d)):0;
  const delta=diff(v,values[0])*(task.dir==='min'?-1n:1n);
  return {x,f,slot:frames.indexOf(f),change:i===0?'Starting value':delta===0n?'Matches base':delta>0n?'Better than base':'Below base'};
 });
 menu.hidden=true;
 get('.lab-top span').textContent=task.id+' · Verified constructions';
 trace={frames:set,comparison:true};
 info=[task.title,'Record comparison','Record '+(task.dir==='min'?'↓':'↑'),'Compare the search base, available program outputs and reference. Each point represents a separate construction.','',(c,row)=>viewer.draw(c,{x:-260,y:-260,w:520,h:520},scene,row.slot,0)];
 prepare();
}
window.searchTools={attach(scene){
 const bar=$('atlasActions');
 const button=document.createElement('button');
 button.textContent='Compare constructions';
 button.onclick=()=>{panel.showModal();compare(scene)};
 bar.replaceChildren(button);
 if(scene.task.group==='Challenge'&&examples[scene.task.id]){
  const demo=document.createElement('button');
  demo.className='watch-search';demo.dataset.demo=scene.task.id;
  demo.textContent='▶ Watch search';
  bar.append(demo);
 }
}};

const panel=document.createElement('dialog');
panel.id='searchLab';panel.setAttribute('aria-label','Optimization replay');
panel.innerHTML=`<div class="lab-top"><span></span><select aria-label="Choose a search"></select><button data-close aria-label="Close replay">×</button></div>
<div class="lab-body"><canvas class="lab-view" aria-hidden="true"></canvas>
<div class="lab-copy"><small></small><h2></h2><p></p><div class="lab-value"><span></span><strong></strong></div>
<canvas class="lab-plot" aria-hidden="true"></canvas>
<div class="lab-progress"><span></span><b></b></div>
<div class="lab-tools"><button data-play>Pause</button><input type="range" aria-label="Search step" min="0" step="1"></div>
<div class="lab-key"></div></div></div>`;
document.body.append(panel);
const get=q=>panel.querySelector(q),menu=get('select'),slider=get('input'),play=get('[data-play]');
for(const [id,[name]] of Object.entries(examples))if(lookup(id)?.group==='Challenge')menu.add(new Option(id+' · '+name,id));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let trace,info,index=0,timer,live;
function draw(){
 const frames=trace.frames,f=frames[index],prev=frames[Math.max(0,index-1)];
 const c=canvas(get('.lab-view'),520);
 if(!c)return;
 info[5](c,f,prev,trace);
 const isLive=trace===live;
 const fmt=x=>isLive?x.toFixed(9):x.toLocaleString('en-US',{maximumFractionDigits:6});
 get('strong').textContent=f.f?short(f.f.value):fmt(f.x);
 get('strong').title=f.f?.value??String(f.x);
 if(f.f){
  get('small').textContent='Construction '+(index+1)+' / '+frames.length;

 }
 get('.lab-progress span').textContent=isLive?index+' accepted · '+f.tries+' tried':'Step '+index+' / '+(frames.length-1);
 get('.lab-progress b').textContent='Start '+fmt(frames[0].x);
 if(f.f){
  get('.lab-progress span').textContent=f.f.who;
  get('.lab-progress b').textContent=f.change;
  get('.lab-key').textContent='Each result comes from an independent construction.';
 }else if(!isLive&&f.tries!==undefined){
  get('.lab-progress span').textContent='Trial '+f.tries+' · Step '+index;
 }
 slider.value=index;
 const plot=get('.lab-plot'),ctx=canvas(plot),w=plot.clientWidth,h=plot.clientHeight;
 const values=frames.map(r=>r.x),lo=Math.min(...values),hi=Math.max(...values);
 const pts=values.map((x,i)=>[5+(w-10)*i/(frames.length-1),h-6-(h-12)*(x-lo)/(hi-lo||1)]);
 if(trace.comparison){
  for(const [x,y] of pts){line(ctx,[[x,h],[x,y]],'#97b7e7',2);dot(ctx,x,y,3,ice)}
 }else{
  line(ctx,pts,'#7094bd66',1.5);line(ctx,pts.slice(0,index+1),gold,2);
 }
 dot(ctx,...pts[index],4,gold);
}
function stop(){
 clearTimeout(timer);timer=null;
 play.textContent=index===trace.frames.length-1?'Replay':'Play';
}
function run(){
 stop();
 if(index===trace.frames.length-1){index=0;draw()}
 play.textContent='Pause';
 function advance(){
  if(!panel.open||document.hidden)return stop();
  index++;draw();
  if(index===trace.frames.length-1)return stop();
  timer=setTimeout(advance,Math.min(2200,4*searchTime*1000/(trace.frames.length-1)));
 }
 timer=setTimeout(advance,lead*1000+Math.min(2200,4*searchTime*1000/(trace.frames.length-1)));
}
function select(id){
 menu.hidden=false;get('.lab-top span').textContent='';menu.value=id;info=examples[id];
 trace=id==='DG01-47'?(live??=triangles()):extra[id]?localSearch(id):searches.find(s=>s.id===id);
 prepare();
}
function prepare(){
 slider.max=trace.frames.length-1;
 get('small').textContent=info[1];get('h2').textContent=info[0];get('p').textContent=info[3];
 get('.lab-value span').textContent=info[2];get('.lab-key').textContent=info[4];
 index=0;stop();draw();if(!reduced.matches&&!trace.comparison)run();
}
document.addEventListener('click',e=>{
 const launch=e.target.closest('.watch-search');
 if(launch){panel.showModal();select(launch.dataset.demo)}
});
menu.onchange=()=>select(menu.value);
slider.oninput=()=>{index=+slider.value;stop();draw()};
play.onclick=()=>timer?stop():run();
get('[data-close]').onclick=()=>panel.close();
panel.onclose=()=>{if(!panel.open&&trace){stop();trace=null;info=null}};
reduced.onchange=()=>{if(panel.open)stop()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&panel.open)stop()});
new ResizeObserver(()=>{if(panel.open&&trace)draw()}).observe(get('.lab-view'));
})();
