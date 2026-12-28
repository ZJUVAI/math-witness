'use strict';
(()=>{
const box=document.querySelector('.showcase'), gold='#ffd47b', ice='#e9f7ff', tau=Math.PI*2;
const slides={
 'PK22-55':{name:'Circles in a circle',goal:'Grow 55 equal circles inside a unit circle without overlapping.',metric:'Circle radius ↑',source:'Guided packing',digits:5,animate:true,paint:circles,note:'Disk radius derived from the verified separation of centers.'},
 'PK24-106':{name:'Squares in a square',goal:'Turn and slide 106 unit squares to shrink the enclosing square.',metric:'Outer side ↓',source:'Guided packing',digits:4,paint:squares,note:'Guided by the Couzo–Daniel reference layout.'},
 'OR04-335':{name:'Depot routing',goal:'Reorder 335 deliveries to shorten the total distance. Gold marks new links.',metric:'Route length ↓',source:'Sol search',paint:(c,f,t,prev,s)=>route(c,f,prev,s.pts)},
 'GO03-29':{name:'Peaceable queens',goal:'Place equal armies on a 29 × 29 board. Opposing queens must never attack.',metric:'Queens per side ↑',source:'Sol search',paint:(c,f,t,prev)=>queens(c,f,prev)},
 'EN02-16':{name:'Wind farm',goal:'Move 16 turbines to reduce wake losses and increase annual output.',metric:'Energy in MWh ↑',source:'Sol search',digits:1,animate:true,paint:(c,f,t,prev)=>farm(c,f,prev,t),provisional:true,note:'Provisional research reference. Academic record unconfirmed.'}
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// The cover is a showcase. PK24-106 is a display-only control, while
// YA09-40 remains available in the scored atlas and its replay menu.
const rotation=searchReplays.previews.filter(s=>slides[s.id]);
const formats=rotation.map(s=>{
 const digits=slides[s.id].digits||0;
 return new Intl.NumberFormat('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
});
const fmt=(v,i)=>formats[i].format(v);
const stamp=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
const guided=s=>s.id==='PK22-55'||s.id==='PK24-106';
const fill=(s,f)=>s.id==='PK22-55'?55*f.x*f.x:f.p.length/(f.x*f.x);
const percent=x=>(100*x).toFixed(1)+'%';
function progress(s){
 const f=s.frames;
 if(guided(s))return f.map(({tick})=>tick/f.at(-1).tick);
 return f.map(({x},k)=>.77*k/(f.length-1)+.23*(x-f[0].x)/(f.at(-1).x-f[0].x));
}
const series=rotation.map(progress);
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
function farm(c,f,prev,t){
 const r=210,pos=([x,y])=>[x*r/13e12,-y*r/13e12];
 dot(c,0,0,r,'#3372bc24','#afd9ffa6',1.4);
 for(let i=1;i<5;i++)dot(c,0,0,r*i/5,null,'#a9ceff36');
 const freq=[25,24,29,36,63,65,100,122,63,38,39,83,213,46,32,22];
 freq.forEach((v,i)=>{
   const a=i*Math.PI/8,at=d=>[Math.sin(a)*d,-Math.cos(a)*d];
   line(c,[at(216),at(216+.14*v)],'#a8ceff99',3);
 });
 // Site arrays are unordered. Show the last layout as a faint outline.
 if(f!==prev)for(const prior of prev.sites)dot(c,...pos(prior),6,null,'#a3ccff65',1.2);
 for(const [i,s]of f.sites.entries()){
   const [x,y]=pos(s),moved=prev.sites.every(q=>{const [a,b]=pos(q);return Math.hypot(a-x,b-y)>4});

   dot(c,x,y,21,'#72bafa13','#a2d6fc4b');
   for(let j=0;j<3;j++){
     const a=j*tau/3+t*1.4+i,dx=Math.cos(a),dy=Math.sin(a);
     c.beginPath();c.moveTo(x,y);c.lineTo(x+6*dx-2*dy,y+6*dy+2*dx);c.lineTo(x+16*dx,y+16*dy);c.fillStyle=moved?gold:ice;c.fill()
   }
   dot(c,x,y,2.6,moved?gold:ice)
 }
}
function plot(s,k,i){
 const el=$('trajectory'),c=canvas(el);if(!c)return;
 const w=el.clientWidth,h=el.clientHeight,pack=guided(s),f=s.frames;
 const base=Math.min(f[0].x,f.at(-1).x),range=Math.abs(f.at(-1).x-f[0].x);
 const y=j=>h-5-(h-10)*(pack?fill(s,f[j]):(f[j].x-f[0].x)/(f.at(-1).x-f[0].x));
 const x=j=>4+(w-8)*series[i][j];
 c.setLineDash([2,4]);
 for(const v of [5,h-5])line(c,[[4,v],[w-4,v]],'#bedaff50');
 c.setLineDash([]);
 if(k){
  const points=f.slice(0,k+1).map((_,j)=>[x(j),y(j)]);
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#f9cf7354');g.addColorStop(1,'#f9cf7300');
  line(c,points,gold,2);c.lineTo(x(k),h);c.lineTo(4,h);c.fillStyle=g;c.fill()
 }
 dot(c,x(k),y(k),4.8,'#ffd47b40');dot(c,x(k),y(k),2.7,gold)
}
const thumb=document.createElement('canvas');
thumb.id='initialShape';thumb.setAttribute('aria-hidden','true');
const start=document.createElement('div');
start.className='initialView';
start.append(thumb);
const compare=document.createElement('div');
compare.className='comparison';
const value=document.createElement('div');
value.append($('metric'),$('best'));
const origin=document.createElement('span');
start.append(origin);
compare.append(start,value);
$('trajectory').before(compare);
const live=document.createElement('div');
live.className='mark liveSize';
const label=document.createElement('span'),measurement=document.createElement('b');
live.append(label,measurement);
$('anchor').parentNode.before(live);
let before='',previous=-1;
function render(i,k,t){
 const s=rotation[i],f=s.frames[k],prev=s.frames[Math.max(0,k-1)];
 const slide=slides[s.id],pack=guided(s);
 if(i!==previous){
   const {name,goal,metric,source}=slide;
   box.classList.toggle('packing',pack);
   box.setAttribute('aria-label',pack?name+'. A random start guided towards the reference layout.':'Verified search milestones. '+name);
   stamp('sourceName',s.id+'  ·  '+(s.id==='PK24-106'?'Control':source));stamp('example',name);
   $('example').onclick=()=>{
    if(typeof openTask==='function')openTask(lookup(s.id),source==='Sol search'?'sol':null);
    else location.hash='task='+s.id+(source==='Sol search'?'&entry=sol':'');
   };
   $('example').title='Open this problem';
   stamp('exampleGoal',goal);stamp('metric',pack?'Area filled':metric);
   if(pack){
    label.textContent=metric;origin.textContent='Start '+percent(fill(s,s.frames[0]));
   }
   stamp('anchor',fmt(s.base,i));stamp('refName',slide.provisional?'Provisional ref.':'Reference');
   $('refName').title=slide.note||'';stamp('target',fmt(s.ref,i));
   previous=i;
 }
 const id=i+'/'+k;
 if(before!==id){
   if(pack&&(before.split('/')[0]!==String(i)||!before)){
    const ctx=canvas(thumb,520);
    if(ctx)slide.paint(ctx,s.frames[0],0,null,s,true);
   }
   before=id;
   if(pack){
    const density=fill(s,f),p=series[i][k],isDisk=s.id==='PK22-55';
    stamp('best',percent(density));measurement.textContent=fmt(f.x,i);
    $('best').title='Fraction of the enclosure occupied by the pieces';
    stamp('step',!k?'Random start':p===1?'Reference layout':p<.38?'Redistribute':p<.74?(isDisk?'Align centers':'Rotate & align'):'Close gaps');
    stamp('change',k?(density/fill(s,s.frames[0])).toFixed(2)+'× start':'');
   }else{
    stamp('best',fmt(f.x,i));$('best').title=String(f.x);
    const steps=s.steps??(s.frames.length-1);
    stamp('step',k?'Step '+(s.steps??k)+' / '+steps:'Initial construction');
    const d=f.x-s.frames[0].x;
    stamp('change',k?(d>0?'+':'−')+fmt(Math.abs(d),i)+' vs start':'');
   }
   for(const [key,mark] of [['anchor',s.base],['target',s.ref]]){
     const met=s.frames.at(-1).x<s.frames[0].x?f.x<=mark+1e-12:f.x>=mark-1e-12;
     $(key).parentNode.classList.toggle('met',met);
     $(key).title=(met?'Reached':'Not yet reached')+' · '+mark;
   }
   plot(s,k,i);
 }else if(pack?(t<lead+searchTime||t>lead+searchTime+1.05||reduced.matches):!slide.animate)return;
 const c=canvas($('construction'),520);if(!c)return;
 slide.paint(c,f,reduced.matches?0:t,prev,s);
}
const lead=.24,searchTime=3.05,hold=1.85,fade=.22;
const duration=lead+searchTime+hold;
let elapsed=0,last=null,visible=false,current=0,raf=0;
const featured=new URLSearchParams(location.hash.slice(1)).get('show');
if(featured)current=Math.max(0,rotation.findIndex(s=>s.id===featured));
const loading=new Set(),failed=new Set();
function request(i){
 const item=rotation[i];
 if(!item.rev||loading.has(i)||failed.has(i))return;
 loading.add(i);
 searchReplays.load(item.id).then(trace=>{
  rotation[i]=trace;series[i]=progress(trace);before='';last=null;wake();
  if(i===0)window.dispatchEvent(new Event('firstreplayready'));
  if(!rotation[0].rev&&!rotation[1]?.rev){
   const notify=()=>window.dispatchEvent(new Event('coverbuffered'));
   if(document.readyState==='complete')notify();
   else addEventListener('load',notify,{once:true});
  }
 },()=>{failed.add(i);wake()}).finally(()=>loading.delete(i));
}
window.addEventListener('online',()=>{failed.clear();wake()});
// The 106-piece sequence needs a longer head start on slow connections.
function squaresNext(i){return rotation[(i+1)%rotation.length].id==='PK24-106'}
function tick(now){
 raf=0;
 if(document.hidden||!visible||document.querySelector('dialog[open]')){last=null;return}
 if(last!==null)elapsed+=Math.min(.09,(now-last)/1000);
 last=now;
 const t=reduced.matches?lead+searchTime+.1:elapsed%duration;
 const i=reduced.matches?current:(Math.floor(elapsed/duration)+current)%rotation.length;
 if(rotation[i].rev&&!reduced.matches&&!failed.has(i)){
  box.style.opacity='1';render(i,0,lead);last=null;request(i);return;
 }
 if(!reduced.matches&&t>(squaresNext(i)?1:lead+searchTime))request((i+1)%rotation.length);
 const pct=Math.min(1,Math.max(0,(t-lead)/searchTime));
 const k=rotation[i].rev&&!reduced.matches?0:series[i].findLastIndex(x=>x<=pct);
 const alpha=Math.min(1,elapsed<fade?1:t/fade,(duration-t)/fade);
 if(box.style.opacity!==String(alpha))box.style.opacity=String(alpha);
 render(i,Math.max(k,0),t);
 if(!reduced.matches)raf=requestAnimationFrame(tick)
}
function wake(){if(!raf)raf=requestAnimationFrame(tick)}
$('pick').addEventListener('change',()=>{
 const i=rotation.findIndex(s=>s.id===$('pick').value);
 if(i<0)return;
 current=i;elapsed=0;last=null;wake();
});
new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=null;wake()}).observe(box);
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',wake));
document.addEventListener('visibilitychange',()=>{last=null;wake()});
reduced.addEventListener('change',()=>{if(previous>=0)current=previous;elapsed=0;last=null;before='';wake()});
window.addEventListener('resize',()=>{before='';wake()});wake()
})();
