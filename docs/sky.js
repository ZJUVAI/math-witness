'use strict';
(()=>{
const canvas=$('sky'), c=canvas.getContext('2d'), grid=document.querySelector('.skygrid');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const blue='#92caff', white='#f3fbff', gold='#ffd17a', mint='#76ecdf', coral='#ffa079';
const {sin,cos,PI,hypot}=Math, tau=PI*2;
const clamp=x=>Math.max(0,Math.min(x,1)), ease=x=>x*x*(3-2*x);
let seed=726;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const bg=Array.from({length:670},()=>[random(),random(),.35+random()**2*1.15,random()*tau]);
const stamp=new Map();
function dot(x,y,r,color,a=1,halo=false){
  if(halo){
    if(!stamp.has(color)){
      const el=document.createElement('canvas');el.width=el.height=64;
      const ctx=el.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,color);g.addColorStop(.3,color+'88');g.addColorStop(1,color+'00');
      ctx.fillStyle=g;ctx.fillRect(0,0,64,64);stamp.set(color,el);
    }
    c.globalAlpha=a*.76;c.drawImage(stamp.get(color),x-r*4,y-r*4,r*8,r*8);
  }
  c.globalAlpha=a;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function line(a,b,color,alpha,w=1){
  c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;
  c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
}
function centered(points){
 const center=points[0].map((_,k)=>points.reduce((sum,p)=>sum+p[k],0)/points.length);
 const xyz=points.map(p=>p.map((x,k)=>x-center[k]));
 const r=Math.max(...xyz.map(p=>hypot(...p)));
 return xyz.map(p=>p.map(x=>x/r));
}
// Build drawings from the verified witnesses. Coordinates stay in object space
// until projection so rotating atoms keep their actual inter-point distances.
function graph(f,data){
 const nodes=[],edges=[];
 const add=(x,y,r=2,color=blue,z=0)=>nodes.push({x,y,r,color,z})-1;
 const edge=(i,j,color=blue,a=.55,w=1)=>edges.push([i,j,color,a,w]);
 const n=data.n;
 if(f==='SP15'||f==='CH01'||f==='CH04'){
  const sphere=f==='SP15';
  const pts=sphere?data.directions.map(p=>p.map(v=>v/hypot(...p))):centered(data.points);
  const pairs=[];
  pts.forEach(([x,y,z],i)=>{
    add(x,y,sphere?3.2:f==='CH04'?4.1:2.9,sphere?white:f==='CH01'?mint:gold,z);
    for(let j=0;j<i;j++)pairs.push([hypot(x-pts[j][0],y-pts[j][1],z-pts[j][2]),i,j]);
  });
  pairs.sort((a,b)=>a[0]-b[0]);
  for(const [d,i,j]of pairs){
    if(d>pairs[0][0]*(sphere?1.35:f==='CH04'?1.000001:1.15))break;
    const lit=sphere&&d===pairs[0][0];
    edge(i,j,lit?gold:sphere?blue:f==='CH01'?mint:coral,lit?1:.72,lit?2:1);
    if(lit)nodes[i].color=nodes[j].color=gold;
  }
 }else if(f==='GO03'){
  [data.black,data.white].forEach((pts,j)=>pts.forEach(([x,y])=>add((x+.5)*2/n-1,(y+.5)*2/n-1,2,j?coral:blue)));
 }else if(f==='EG26'){
  const m=data.rows.length;
  data.rows.forEach((row,i)=>{
    add(cos(i*tau/m),sin(i*tau/m),2,white);
    for(let j=0;j<i;j++)if(row[j]==='1')edge(i,j,blue,.18,.7);
  });
 }else if(f==='EG08'){
  data.matrix.forEach((row,y)=>row.forEach((v,x)=>add((x+.5)*2/n-1,(y+.5)*2/n-1,2,v?blue:'#41639b')));
 }else if(f==='OR04'){
  const [xs,ys]=[0,1].map(k=>data.points.map(p=>p[k]));
  const mid=a=>(Math.max(...a)+Math.min(...a))/2;
  const r=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))/2;
  const x0=mid(xs),y0=mid(ys);
  data.points.forEach(([x,y],j)=>add((x-x0)/r,(y-y0)/r,j?1.05:3,j?white:gold));
  data.routes.forEach((path,i)=>{
    let prev=0;
    for(const id of [...path,0]){edge(prev,id,[mint,blue,coral,gold][i%4],.82,1.2);prev=id}
  });
 }else if(f==='DG01'){
  data.points.forEach(([x,y])=>add(x*2-1,y*2-1,2.25,white));
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
    const p=nodes[i],q=nodes[j];
    if(hypot(p.x-q.x,p.y-q.y)<.55)edge(i,j,blue,.34);
  }
 }else if(f==='SQ02'){
  const peak=Math.max(...data.values.map(Math.abs));
  data.values.forEach((v,i)=>{
    const x=(i/(n-2)-.5)*3.05,y=-v/peak*.85;
    add(x,y,1.2,Math.abs(v)===peak?gold:blue);
  });
 }else if(f==='CN02'){
  const depth=Array(n).fill(0);
  const ops=data.comparators.map(([i,j])=>{
    const k=Math.max(depth[i],depth[j])+1;depth[i]=depth[j]=k;
    return [i,j,k];
  });
  const end=Math.max(...depth)+1;
  for(const [i,j,k]of ops){
    const x=2.96*(k/end-.5);
    const at=l=>add(x,(l/(n-1)-.5)*1.78,1.65,white);
    edge(at(i),at(j),blue,.85,1.2);
  }
 }
 const flight=nodes.map(()=>[random()-.5,random(),random(),random()]);
 return {nodes,edges,flight,data,f};
}
const groups=atlas.gallery.map(({title,f,scenes},index)=>{
 const el=node('button','',grid);el.className='scene';
 const label=node('span','',el);
 const group={el,label,title,index,choices:scenes.map(d=>graph(f,d)),choice:0};
 el.onclick=()=>openTask(lookup(group.choices[group.choice].data.id));
 return group;
});
$('skyline-count').innerHTML='Explore <b>'+families(tasks)+'</b> problem families across <b>'+new Set(tasks.map(t=>t.field)).size+'</b> fields. Select a constellation or browse all <b>'+tasks.length+'</b> tasks.';
let width,height,visible=true,last=0,clock=0,raf,paused=motion.matches;
function fewer(g){return g.index===4&&window.innerWidth<460}
function select(g,ch){
 g.choice=ch;g.scene=null;
 const id=g.choices[ch].data.id;
 if(g.index<6||window.innerWidth>900)viewer.load(lookup(id)).then(scene=>{if(ch===g.choice){g.scene=scene;if(paused)paint()}}).catch(()=>{});
 g.label.textContent=id+' · '+(fewer(g)?'Binary matrices':g.title);
 g.el.setAttribute('aria-label',id+' '+g.title);
}
groups.forEach(g=>select(g,0));
function layout(){
 const root=canvas.getBoundingClientRect(),ratio=Math.min(2,devicePixelRatio||1);
 width=root.width;height=root.height;
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);c.setTransform(ratio,0,0,ratio,0,0);
 for(const g of groups){
   const rect=g.el.getBoundingClientRect();
   if(g.index===4||(!g.scene&&rect.width>0))select(g,g.choice);
   g.x=rect.left-root.left+rect.width/2;g.y=rect.top-root.top+(rect.height-27)/2;
   g.r=Math.min((rect.height-39)/2,rect.width*(g.index===7||g.index===9 ? .275 : .38));
   g.w=rect.width;
 }
 paint();
}
function project({x,y,z},a){
 const u=x*cos(a)-z*sin(a),v=z*cos(a)+x*sin(a);
 return [u,.88*y-.475*v,.475*y+.88*v];
}
function drawGroup(g){
 const {x,r,w,index,el}=g;
 if(r<4)return;
 const graph=g.choices[g.choice], {f,data,nodes,edges,flight}=graph;
 const t=clock/1000+index*1.13, y=g.y+3*sin(.68*t);
 const age=clock-100*index, fade=paused?1:ease(clamp((age-1180)/660));
 g.label.style.opacity=fade;
 const hot=el.matches(':hover,:focus-visible');
 const dynamic=['SP15','CH04','CH01'].includes(f);
 const points=nodes.map((pt,i)=>{
   const [a,b,z]=dynamic?project(pt,t*.22):[pt.x,pt.y,0];
   return [x+a*r,y+b*r,z];
 });
 const scale=Math.min(1.35,Math.max(.6,r/80));
 if(fade<1){
  const jump=Math.ceil(nodes.length/135);
  for(let j=0;j<nodes.length;j+=jump){
    const [sx,sy,delay,bend]=flight[j],end=points[j];
    const u=clamp((age-delay*395)/1130);
    if(!u)continue;
    const startX=x+sx*w*1.45,startY=height-30-sy*height*.1;
    const path=v=>{
      const p=ease(v);return [startX+(end[0]-startX)*p+sin(PI*p)*(bend-.5)*r*1.9,startY+(end[1]-startY)*p];
    };
    const q=path(u),a=clamp(u*6)*(1-fade);
    line(path(Math.max(0,u-.031)),q,blue,a*.43,.8);
    dot(...q,(1+sy)*scale,delay<.15?gold:white,a,true);
  }
 }
 if(!fade)return;
 if(g.scene){
   const frame=viewer.pick(g.scene);
   const rw=Math.min(w-12,r*(index===7||index===9?3.6:2.48));
   c.globalAlpha=fade;viewer.draw(c,{x:x-rw/2,y:y-r*1.1,w:rw,h:r*2.2},g.scene,frame,viewer.localTime());
   const record=g.scene.frames[frame];
   el.dataset.key=record.key;el.title=record.who+' · '+short(record.value);
 }else{
   for(const [u,v]of points)dot(u,v,1.8*scale,blue,fade);
 }
}
function paint(){
 c.clearRect(0,0,width,height);
 for(const [x,y,r,phase] of bg){
   dot(x*width,y*height,r,white,(.38+.3*sin(clock*.0014+phase))*(1-y*.6));
 }
 for(const g of groups)drawGroup(g);
 c.globalAlpha=1;
}
function frame(now){
 if(now-last>=32){
   if(last)clock+=Math.min(now-last,80);
   last=now;paint();
 }
 raf=requestAnimationFrame(frame);
}
function sync(){
 cancelAnimationFrame(raf);last=0;
 const text=paused?'Play sky':'Pause sky';
 $('skyPause').textContent=paused?'▷':'Ⅱ';$('skyPause').title=text;
 $('skyPause').setAttribute('aria-label',text);
 if(paused){clock=Math.max(clock,2900);paint()}else if(visible&&!document.hidden&&!$('detail').open)raf=requestAnimationFrame(frame);
}
$('replay').onclick=()=>{
 for(const g of groups)select(g,1-g.choice);
 viewer.restart();clock=0;paused=motion.matches;paint();sync();
};
$('skyPause').onclick=()=>{paused=!paused;if(paused)clock=Math.max(2900,clock);sync()};
motion.onchange=()=>{paused=motion.matches;sync()};
new ResizeObserver(layout).observe($('skyline'));
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
new MutationObserver(sync).observe($('detail'),{attributes:true,attributeFilter:['open']});
document.addEventListener('visibilitychange',sync);
layout();sync();
})();
