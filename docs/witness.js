/* Math Witness • scene projections of verified objects.
 * All coordinates are for illustration. No ranking or verification happens here.
 * The caller owns the clock. No timers, DOM dependencies or input modification. */
(function () {
'use strict';
const cache=new WeakMap();
const {sin,cos,hypot,PI,abs,min,max,sqrt,floor,ceil}=Math, tau=2*PI;
const ice='#eff9ff',blue='#91c8ff',aqua='#73edd9',gold='#ffce77',peach='#ff9b76',violet='#c6a6ff';
const colors=[blue,peach,aqua,gold,violet,'#8ceafa','#f5adcc','#adc786','#ed7a87','#8b99fc'];
const seq=(n,fn=i=>i)=>Array.from({length:n},(_,i)=>fn(i));
const tint=i=>colors[abs(i)%colors.length];
const norm=p=>{const d=hypot(...p)||1;return p.map(v=>v/d)};
const rat=x=>{if(typeof x==='number')return x;const [a,b=1]=String(x).split('/');return +a/+b};
const poly=(a,x)=>Array.isArray(a)?a.reduceRight((s,k)=>s*x+rat(k),0):rat(a);
const bits=(s,n,b=2)=>Number(s).toString(b).padStart(n,'0');
const hex=x=>Array.from(x,c=>bits(parseInt(c,16),4)).join('');
const extent=v=>v.reduce(([a,b],x)=>[min(a,x),max(b,x)],[Infinity,-Infinity]);
function fit(pts,frame=pts){
 const bounds=seq(frame[0].length,i=>extent(frame.map(p=>p[i])));
 const scale=max(...bounds.map(([a,b])=>b-a))||1;
 return pts.map(p=>p.map((v,i)=>(2*v-bounds[i][0]-bounds[i][1])/scale));
}
function unitroot(o){
 if(!o.isolating_interval)return 0;
 let [a,b]=o.isolating_interval.map(rat);
 const P=x=>poly(o.minimal_polynomial,x);
 const sign=Math.sign(P(a));
 for(let i=0;i<80&&a<b;i++){
  const mid=(a+b)/2;
  if(P(mid)===0)return mid;
  if(Math.sign(P(mid))===sign)a=mid;else b=mid;
 }
 return (a+b)/2;
}
function dotPlot(g,pts,tags=[],radius=2.35){
 pts.forEach(([x,y],i)=>g.dot(x,y,tags[i]||ice,radius,i/pts.length));
}
function scene(title,paint,ratio=1){return {title,paint,ratio}}
function cloud(title,points,edges=[],tags=[],sphere=false){
 const p=sphere?points.map(norm):fit(points);
 const d=max(1,...p.map(v=>hypot(...v)));
 return scene(title,g=>{
  const a=.24*g.t+.68,si=sin(a),co=cos(a);
  const v=p.map(([x,y,z])=>[(co*x+si*z)/d,(.86*y+.51*(co*z-si*x))/d,(.86*(co*z-si*x)-.51*y)/d]);
  if(sphere)g.ring(0,0,1,blue,.46);
  for(const [i,j,col=blue] of edges)g.line(v[i],v[j],col,.43+.14*(v[i][2]+v[j][2]),.95);
  for(let i=0;i<v.length;i++){
   const [x,y,z]=v[i];
   g.dot(x,y,tags[i]||ice,(v.length>55?2.8:3.6)+z,i/v.length,.73+.26*z);
  }
 });
}
// Contact edges require exact equality. Arithmetic here only chooses which
// links to draw. Inputs rounded by JSON.parse cannot certify contacts.
function rational(x){
 if(typeof x==='number'&&!Number.isSafeInteger(x))return null;
 const raw=String(x),decimal=raw.split('.');
 if(decimal.length===2)return [BigInt(decimal.join('')),10n**BigInt(decimal[1].length)];
 const [u,v=1]=raw.split('/');return [BigInt(u),BigInt(v)];
}
function touches(a,b){
 let u=0n,v=1n;
 for(let i=0;i<3;i++){
  const [x,d]=a[i],[y,e]=b[i],delta=x*e-y*d,den=d*e;
  u=u*den*den+v*delta*delta;v*=den*den;
 }
 return u===2n*v;
}
function lattice(f,o){
 const p=f==='CH03'?o.atoms.map(a=>a.slice(1)):o.signals||o.points.map(p=>p.map(rat));
 let d=Infinity;const pairs=[];
 for(let i=0;i<p.length;i++)for(let j=0;j<i;j++){
  const dist=hypot(...p[i].map((x,k)=>x-p[j][k]));
  d=min(d,dist);pairs.push([dist,i,j]);
 }
 const contacts=f==='CH04';
 const exact=contacts?o.points.map(row=>row.map(rational)):null;
 const available=!contacts||exact.every(row=>row.every(Boolean));
 const edges=pairs.filter(([x,i,j])=>contacts?available&&touches(exact[i],exact[j]):x<=1.16*d).map(([,i,j])=>[i,j]);
 const tags=f==='CH03'?o.atoms.map(a=>a[0]?gold:aqua):p.map(()=>contacts?gold:aqua);
 return cloud(contacts?(available?'Sphere contacts':'Sphere centres'):f==='EE06'?'Signals · near neighbours':'Atomic sites · near neighbours',p,edges,tags);
}
function shells(f,o){
 let p=o.points||o.directions;
 if(f==='NA08')p=o.nodes.map(([x,y,h])=>[2e15*x,2e15*y,h*(1e30-x*x-y*y)]);
 if(f==='PH05')p=o.rays.map(v=>seq(3,i=>v[2*i]+v[2*i+1]*sqrt(o.d)));
 p=p.map(norm);
 const edges=[];
 if(p.length<=100){
  for(let i=0;i<p.length;i++){
   const near=p.map(([x,y,z],j)=>[j,hypot(x-p[i][0],y-p[i][1],z-p[i][2])]).sort((a,b)=>a[1]-b[1]);
   for(const [j]of near.slice(1,4))if(i!==j)edges.push([i,j]);
  }
 }
 return cloud(f==='PH05'?'Ray directions':f==='PH01'?'Charge directions':'Spherical directions · nearby points',p,edges,[],true);
}
function solids(o){
 const p=[],e=[];
 const join=(i,j,k)=>e.push([i,j,tint(k)]);
 if(o.tiles){
  o.tiles.forEach((t,k)=>{for(const v of t){const j=p.push(v)-1;for(let i=k*4;i<j;i++)join(i,j,k)}});
 }else{
  o.cubes.forEach(([x,y,z,a,b,c,d],k)=>{
   const q=a*a+b*b+c*c+d*d;
   const R=[[q-2*c*c-2*d*d,2*(b*c-a*d),2*(b*d+a*c)],[2*(b*c+a*d),q-2*b*b-2*d*d,2*(c*d-a*b)],[2*(b*d-a*c),2*(c*d+a*b),q-2*b*b-2*c*c]];
   for(let j=0;j<8;j++){
    const center=[x,y,z];p.push(R.map((r,i)=>center[i]+5e18*r.reduce((s,v,l)=>s+v*((j>>l&1)?1:-1),0)/q));
    for(const mask of [1,2,4])if(j&mask)join(k*8+j,k*8+j-mask,k);
   }
  });
 }
 return cloud(o.tiles?'Tetrahedra in the cell':'Cube centres and orientations',p,e);
}
// Histograms compress long words, matrices and functions into bins. A bin
// never stands for an invented intermediate solution.
function bins(v,count,fn=x=>x){
 const n=min(v.length,count),a=Array(n).fill(0),w=Array(n).fill(0);
 for(let i=0;i<v.length;i++){const j=floor(n*i/v.length);a[j]+=fn(v[i],i);w[j]++}
 return a.map((x,i)=>x/w[i]);
}
function bars(title,v){
 const a=bins(v,130),peak=max(1e-100,...a.map(abs)),lo=a.some(x=>x<0);
 return scene(title+(a.length<v.length?' · bin means':''),g=>{
  const z=lo?0:.81;
  g.line([-1.48,z],[1.48,z],blue,.52);
  a.forEach((x,i)=>{
   const u=(i+.5)/a.length,y=z-x/peak*(lo?.84:1.62),px=(u-.5)*2.9;
   const high=abs(u-g.phase)<.025;
   g.line([px,z],[px,y],high?ice:x<0?peach:blue,.93,min(19,2.4*g.r/a.length));
   if(a.length<60||high)g.dot(px,y,high?gold:ice,1.35,u);
  });
 },1.54);
}
function matrix(title,rows,categorical=false){
 const h=rows.length,w=rows.reduce((v,row)=>max(v,row.length),1),m=min(70,w),n=min(70,h);
 const binned=w>m||h>n;
 const a=new Float64Array(m*n),cnt=new Uint32Array(a.length);
 let peak=0;
 rows.forEach((row,i)=>{
  for(let j=0;j<row.length;j++){
   const q=floor(i*n/h)*m+floor(j*m/w),v=row[j]==='-'?-1:+row[j];
   if(Number.isFinite(v)){a[q]+=v;cnt[q]++}
  }
 });
 for(let i=0;i<a.length;i++)if(cnt[i]){a[i]/=cnt[i];peak=max(peak,abs(a[i]))}
 const aspect=max(.64,min(1.6,m/n)),hh=min(1,1.45/aspect),ww=aspect*hh;
 const paint=Array.from(a,v=>categorical&&!binned?tint(v):v<0?peach:blue);
 return scene(title+(binned?' · bin means':''),g=>{
  const dx=2*ww/m,dy=2*hh/n,scan=floor(g.phase*n);
  const active=-hh+2*hh*g.phase;
  g.line([-ww-.04,active],[-ww,active],gold,.92,1.6);
  g.line([ww,active],[ww+.04,active],gold,.92,1.6);
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
   const q=i*m+j;if(!cnt[q])continue;
   const value=peak?abs(a[q])/peak:0;
   g.box(-ww+j*dx,-hh+i*dy,dx*.9,dy*.9,i===scan&&value>.1?ice:paint[q],categorical&&!binned ? .85:.14+.78*value);
  }
 },max(1,ww));
}
function word(title,v,cat=false){
 const n=ceil(sqrt(v.length));const rows=seq(ceil(v.length/n),i=>v.slice(i*n,(i+1)*n));
 return matrix(title,rows,cat);
}
function ruler(title,values){
 const v=values.slice().map(Number).sort((a,b)=>a-b);
 const [l,h]=extent(v),p=v.map(x=>(x-l)/(h-l||1)*2.84-1.42);
 return scene(title,g=>{
  g.line([-1.46,.63],[1.46,.63],blue,.67);
  const k=floor(g.phase*p.length);
  p.forEach((x,i)=>{
   if((i%max(1,ceil(p.length/65)))===0&&k!==i)g.arc([p[k],.6],[x,.6],.4-abs(p[k]-x)*.85,blue,.42);
   g.line([x,.53],[x,.72],ice,.84);if(k===i)g.dot(x,.6,gold,4,i/p.length);
  });
 },1.5);
}
function graph(title,m,edges,tags=[],directed=false){
 const p=seq(m,i=>[cos(tau*i/m-PI/2),sin(tau*i/m-PI/2)]);
 const stride=max(1,ceil(edges.length/1600));
 return scene(title+(stride>1?' · edge sample':''),g=>{
  const selected=floor(g.phase*m);
  for(let i=0;i<edges.length;i+=stride){
   const [a,b,col]=edges[i],lit=a===selected||(!directed&&b===selected);
   if(p[a]&&p[b])g.line(p[a],p[b],lit?(col||gold):col||blue,lit ? .89:max(.1,min(.56,50/sqrt(edges.length*20))),lit?1.5:.8);
  }
  p.forEach(([x,y],i)=>g.dot(x,y,i===selected?gold:tags[i]||ice,max(.7,min(3.8,112/m)),i/m));
 });
}
function network(f,n,a){
 const stage=Array(n).fill(0);
 const ops=a.map(([i,j])=>{const s=max(stage[i],stage[j])+1;stage[i]=stage[j]=s;return [s,i,j]});
 const count=max(...stage)+1;
 return scene(f==='EE01'?'Median network · minimum output in blue':'Sorting comparators',g=>{
  const y=k=>1.85*(k/(n-1)-.5);
  for(let i=0;i<n;i++)g.line([-1.49,y(i)],[1.49,y(i)],blue,.43);
  for(const [s,i,j]of ops){
   const x=2.96*(s/count-.5),col=abs(s/count-g.phase)<.054?gold:ice;
   g.line([x,y(i)],[x,y(j)],col,.94);
   for(const k of [i,j])g.dot(x,y(k),f==='EE01'&&k===i?blue:col,1.65,s/count);
  }
 },1.54);
}
function plane(f,o,n){
 const t=unitroot(o);
 let p=o.points.map(v=>[poly(v.x??v[0],t),poly(v.y??v[1],t)]);
 const isSquare=['DC03','DG01','DG11','DG12'].includes(f);
 if(f==='DG01')p=p.map(row=>row.map(x=>x/o.denominator));
 if(isSquare)p=fit(p,[[0,0],["DG11","DG12"].includes(f)?[n-1,n-1]:[1,1]]);
 else p=fit(p);
 return scene(({DG01:'Point set · selected triangle',DG07:'Planar coordinates',DC03:'Discrepancy point set',NX05:'Planar points · selected line'})[f]||'Planar point set',g=>{
  if(isSquare)g.border(-1,-1,2,2);
  const k=floor(g.phase*p.length);
  if(['DG01','DG10','DG17','NX05'].includes(f)){
   const a=p[k],b=p[(k+ceil(p.length/3))%p.length],c=p[(k+ceil(p.length*2/3))%p.length];
   g.line(a,b,gold,.85);
   if(f!=='NX05'){g.line(b,c,gold,.85);g.line(c,a,gold,.85)}
  }
  dotPlot(g,p,[],p.length>80?1.65:2.35);
 });
}
function grid(f,n,o,ins){
 if(f==='R42')n=16;
 const loc=i=>[((i%n+.5)/n)*2-1,(floor(i/n)+.5)/n*2-1];
 const ids=f==='R42'?o.construction.map(v=>v-1):o.squares||o.path||o.construction;
 const groups=f==='GO03'?[o.white.map(([i,j])=>i*n+j),o.black.map(([i,j])=>i*n+j)]:[ids];
 return scene(({GO03:'White and black queens',GO06:'Knight positions',GO04:'Knight path',GO07:'Route and required cells',R42:'Square-free grid'})[f],g=>{
  for(let i=0;i<=n;i++){
   const v=i/n*2-1;
   g.line([-1,v],[1,v],blue,.2,.6);g.line([v,-1],[v,1],blue,.2,.6);
  }
  if(f==='GO07'){
    for(const id of ins.blocked||[]){const [x,y]=loc(id);g.box(x-1/n,y-1/n,2/n,2/n,blue,.22)}
    for(const id of ins.must||[])g.dot(...loc(id),gold,3.2);
  }
  if(f==='GO04'||f==='GO07'){
    for(let i=1;i<ids.length;i++)g.line(loc(ids[i-1]),loc(ids[i]),aqua,.85,1.35);
    g.dot(...loc(ids[floor(g.phase*ids.length)]),gold,3.7);
  }
  groups.forEach((cells,k)=>cells.forEach((v,i)=>g.dot(...loc(v),k?peach:ice,min(3,63/n),i/cells.length)));
 });
}
function route(o,ins){
 if(!ins.points)return bars('Customers per route',o.routes.map(v=>v.length));
 const pts=fit(ins.points);
 const paths=o.routes.map(a=>[0,...a,0]);
 return scene('Delivery routes · depot in gold',g=>{
  paths.forEach((a,k)=>{
   for(let i=1;i<a.length;i++)g.line(pts[a[i-1]],pts[a[i]],tint(k),.8,1.1);
   if(k%ceil(paths.length/26)===0){
    const v=g.phase*(a.length-1),p=pts[floor(v)],q=pts[floor(v)+1];
    g.dot(...p.map((x,i)=>x+(q[i]-x)*(v%1)),ice,1.8);
   }
  });
  dotPlot(g,pts,[],.9);g.dot(...pts[0],gold,3.5);
 });
}
function permutations(o,n){
 const rows=o.construction;
 return scene(rows.length>1?'Two permutations · shared positions in gold':'One permutation',g=>{
  const i=floor(g.phase*rows.length),a=rows[i],b=rows[(i+1)%rows.length];
  for(let j=0;j<n;j++){
   const pos=(k,y)=>[(k/(n-1)-.5)*2.72,y];
   const hot=rows.length>1&&a[j]===b[j];
   if(rows.length>1)g.line(pos(j,-.88),pos(b[j],.88),hot?gold:peach,hot?1:.72,hot?2.5:1);
   g.line(pos(j,-.88),pos(a[j],.88),hot?gold:blue,.91,hot?2.5:1);
   for(const y of [-.88,.88])g.dot(...pos(j,y),ice,1.8,j/n);
  }
 },1.44);
}
function disk(o,packing){
 const pts=(packing?o.centers:o.points).map(([x,y])=>packing?[(x+y/2)/o.den,sqrt(3)*y/2/o.den]:[x/o.den,y/o.den]);
 let r=1;
 if(packing)pts.forEach(([x,y],i)=>{for(let j=0;j<i;j++)r=min(r,.5*hypot(x-pts[j][0],y-pts[j][1]))});
 const k=packing?1/(1+r):1;
 return scene(packing?'Centres · half-distance circles':'Complex points in the unit disk',g=>{
  g.ring(0,0,k,gold,.84);
  pts.forEach(([x,y],i)=>{
   if(packing)g.ring(x*k,y*k,r*k,blue,.9);
   g.dot(x*k,y*k,ice,packing?1:2,i/pts.length);
  });
 });
}
function distribution(o){
 const one=o.atoms[0].length===2;
 const [lo,hi]=extent(o.atoms.map(row=>row[0]));
 const p=one?o.atoms.map(([v,w])=>[2*(v-lo)/(hi-lo||1)-1,w]):fit(o.atoms.map(a=>a.slice(0,2)));
 const maxWeight=max(...o.atoms.map(a=>a[a.length-1]));
 return scene(one?'Outcome and relative weight':'Support · relative mass by marker size',g=>{
  if(one)g.line([-1.08,.83],[1.08,.83],blue,.64);
  for(const [i,[x,y]]of p.entries()){
   const z=one ? .83-1.66*y/maxWeight:-y;
   if(one)g.line([x,.83],[x,z],blue,.75,1.5);
   g.dot(x,z,gold,1+8*sqrt(o.atoms[i].slice(-1)[0]/maxWeight),i/p.length);
  }
 });
}
function incidence(title,blocks){
 if(!blocks.length)return scene('Empty block family',g=>g.border(-1,-1,2,2));
 const vertices=[...new Set(blocks.flat())].sort((a,b)=>a-b);
 if(vertices.length<=180&&vertices.length*blocks.length<250000)return matrix(title+' · incidence',blocks.map(b=>{const s=new Set(b);return vertices.map(v=>s.has(v)?1:0)}));
 return matrix(title+' · entries',blocks);
}
function cluster(title,ids,size){
 const mask=new Uint8Array(size);for(const i of ids)mask[i]=1;
 return word(title,mask);
}
function cut(o,edges){
 const groups=[[],[]],points=[];
 o.side.forEach((side,i)=>groups[side].push(i));
 groups.forEach((list,side)=>list.forEach((v,i)=>{
  const t=((i+.5)/list.length-.5)*PI*.88;
  points[v]=[(side?1:-1)*(.36+.89*cos(t)),sin(t)];
 }));
 const step=max(1,ceil(edges.length/410));
 return scene('Vertex partition · sampled cut edges in gold',g=>{
  const focus=floor(g.phase*o.side.length);
  edges.forEach(([a,b],i)=>{
   const hot=a===focus||b===focus;
   if(hot||i%step===0){
    const crosses=o.side[a]!==o.side[b];
    g.line(points[a],points[b],crosses?gold:blue,hot ? .95 : crosses ? .13 : .4,hot?1.4:.77);
   }
  });
  points.forEach(([x,y],i)=>g.dot(x,y,i===focus?gold:o.side[i]?aqua:ice,i===focus?3:.8,i/o.side.length));
 },1.35);
}
function wiring(o,n){
 const lines=seq(n,i=>[i]),w=seq(n);
 for(const i of o.swaps){
  [w[i],w[i+1]]=[w[i+1],w[i]];
  w.forEach((v,j)=>lines[v].push(j));
 }
 return scene('Adjacent swaps · preference wiring',g=>{
  for(const [k,p]of lines.entries()){
   const lit=k===floor(g.phase*n);
   g.path(p.map((y,i)=>[(i/(p.length-1)-.5)*2.98,(y/(n-1)-.5)*1.88]),lit?gold:blue,lit?1:.8,lit?2:1);
  }
 },1.56);
}
function squarePacking(o){
 const poses=o.squares.map(row=>{
   const [x,y,t]=row.map(rat),angle=2*Math.atan(t);
   return {x,y,angle,r:(abs(cos(angle))+abs(sin(angle)))/2};
 });
 const side=max(...poses.map(p=>max(p.x,p.y)+p.r));
 const faces=poses.map(({x,y,angle})=>{
   const u=2*x/side-1,v=1-2*y/side;
   const a=cos(angle)*.948/side,b=sin(angle)*.948/side;
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([i,j])=>[u+i*a-j*b,v-i*b-j*a]);
   const band=min(4,max(0,floor(5*(.5+.34*u+.37*v+.08*sin(4*u-3*v)))));
   return [corners,['#ffe5b2','#f6bb9f','#db9ba7','#9a98cb','#80adf5'][band]];
 });
 return scene('Unit squares · marks show matching orientations',g=>{
  g.border(-1,-1,2,2,ice);
  for(const [points,col] of faces)g.squareFace(points,col);
  const focus=poses[Math.floor(g.phase*poses.length)].angle;
  faces.forEach(([p],i)=>{
    const d=poses[i].angle-focus;
    if(abs(sin(2*d))<.005){
      const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
      g.line(mid(p[0],p[1]),mid(p[2],p[3]),'#24395c',.81,1.65);
    }
  });
  g.path(faces[floor(g.phase*faces.length)][0],ice,1,2.5);
 });
}
function localProjection(t,o){
 const f=t.f,n=+t.id.split('-')[1],ins=t.instance||{};
 const dots=(title,p,links=[])=>scene(title,g=>{
  links.forEach(([i,j],h)=>g.line(p[i],p[j],h===floor(g.phase*links.length)?gold:blue,.65,1.3));
  dotPlot(g,p,[],p.length<150?2.5:1.6);
 });
 const board=(title,p)=>
   dots(title,fit(p.map(([a,b])=>[Number(a),-Number(b)])));
 switch(f){
 case 'DG25':return cloud('Grid vertices · oblique lines excluded',o.points);
 case 'DG28':{
  const h=new Set(),v=new Set(),p=o.origins.map(([x,y],i)=>{
    const a=x+i+1,b=y+i+1;
    for(let j=0;j<=i;j++){
     h.add([x+j,y].join());h.add([x+j,b].join());
     v.add([x,y+j].join());v.add([a,y+j].join());
    }
    return [[x,y],[a,y],[a,b],[x,b],[x,y]];
  });
  const points=p.flat(),ox=min(...points.map(z=>z[0])),oy=min(...points.map(z=>z[1]));
  const w=max(...points.map(z=>z[0]))-ox,b=max(...points.map(z=>z[1]))-oy,l=2/max(w,b);
  const pos=([x,y])=>[(x-ox-w/2)*l,(y-oy-b/2)*l];
  const cells=Array.from(h,z=>z.split(',').map(Number)).filter(([x,y])=>h.has([x,y+1].join())&&v.has([x,y].join())&&v.has([x+1,y].join()));
  return scene('Square outlines · enclosed unit cells',g=>{
   for(const cell of cells)g.box(...pos(cell),l,l,aqua,.38);
   p.forEach((r,i)=>g.path(r.map(pos),i===floor(g.phase*n)?gold:ice,.87,i===floor(g.phase*n)?2:.75));
  });
 }
 case 'DG27':{
  const occupied=new Set(o.points.map(p=>p.join()));
  const pos=([x,y])=>[2*x/(n-1)-1,1-2*y/(n-1)],p=o.points.map(pos),almost=[];
  for(let d=4;d<n;d++)for(let x=0;x+d<n;x++)for(let y=0;y+d<n;y++){
   const corners=[[x,y],[x+d,y],[x+d,y+d],[x,y+d]];
   const used=corners.filter(c=>occupied.has(c.join()));
   if(used.length===3)almost.push([used.map(pos),pos(corners.find(c=>!occupied.has(c.join())))]);
  }
  return scene('Three occupied corners · open ring marks the missing fourth',g=>{
   dotPlot(g,p,[],1.35);
   if(!almost.length)return;
   const [active,[x,y]]=almost[(floor(1.2*g.t)*53)%almost.length];
   dotPlot(g,active,[gold,gold,gold],2.5);
   g.ring(x,y,.037,aqua,1,1.5);
  });
 }
 case 'DG26':return board('Torus · fundamental cell',o.points);
 case 'GX15':return matrix('Cycle vertices in order · eleven bits',o.cycle.map(z=>bits(z,11)));
 case 'EL01':{
   const u=new Set(o.literals);
   return matrix('Variable states · two signs or unset',seq(40,i=>seq(50,j=>u.has(100*i+2*j)?2:u.has(100*i+2*j+1)?1:0)),true);
 }
 case 'SP19':{
  const c=o.centers.map(row=>row.map(x=>2*x/o.den-1));
  const rr=min(...c.flatMap(([x,y,z],i)=>c.slice(i+1).map(([u,v,w])=>hypot(x-u,y-v,z-w)/2)));
  return scene('Equal balls · orthographic projection',g=>{
   const co=cos(.24*g.t),si=sin(.24*g.t),proj=([x,y,z])=>[(co*x+si*z)*.57, (.89*y+.456*(co*z-si*x))*.57,(.89*(co*z-si*x)-.456*y)];
   const vertices=seq(8,i=>proj([0,1,2].map(j=>i>>j&1?1:-1)));
   vertices.forEach((p,i)=>{for(const h of [1,2,4])if(i&h)g.line(p,vertices[i^h],ice,.48,.9)});
   c.map(row=>proj(row.map(x=>x/(1+rr)))).sort((a,b)=>a[2]-b[2]).forEach(([x,y,z],i)=>g.ring(x,y,.57*rr/(1+rr),i===floor(g.phase*n)?gold:aqua,.56+.23*z));
  });
 }
 case 'GO08':{
  const seed=['...####...','...#..#...','...#..#...','####..####','#........#','#........#','####..####','...#..#...','...#..#...','...####...'].flatMap((s,y)=>Array.from(s,(c,x)=>c==='#'?[[x,y]]:[]).flat());
  const pts=fit(seed.concat(o.moves.flatMap(([x,y,i])=>{const [u,v]=[[1,0],[0,1],[1,1],[1,-1]][i];return [[x,y],[x+4*u,y+4*v]]})));
  return scene('Morpion · segment order',g=>{
   pts.slice(0,seed.length).forEach(([x,y])=>g.dot(x,y,ice,1.7));
   for(let j=0;j<o.moves.length;j++){
    const i=seed.length+2*j,l=floor(g.phase*o.moves.length);
    g.line(pts[i],pts[i+1],j===l?gold:tint(o.moves[j][2]),j<=l?.94:.25,j===l?2.1:1.2);
   }
  });
 }
 case 'GO05':{
  const a=fit(o.ones.concat(o.moves).map(([x,y])=>[x,-y]));
  return scene('Stones · initial seeds and placement order',g=>{
   const n=o.ones.length,h=n+floor(g.phase*o.moves.length);
   a.forEach(([x,y],i)=>g.dot(x,y,i<n?gold:i<=h?aqua:blue,i===h?3.7:2.25,i/a.length,i>h?.39:1));
  });
 }
 case 'CT22':return scene('Rulers · time from first pulse',g=>{
  const peak=max(...o.marks.map(row=>row.at(-1)));
  o.marks.forEach((row,i)=>{
   const y=1.6*((i+.5)/n-.5);
   g.line([-1,y],[2*row.at(-1)/peak-1,y],blue,.36,.7);
   row.forEach(u=>g.dot(2*u/peak-1,y,i===floor(g.phase*n)?gold:aqua,1.8,u/peak));
  });
 });
 case 'CG01':{
  const c=o.points.map(([x,y])=>[x/o.den,y/o.den]);
  let radius=0;
  const inspect=(x,y)=>{if(x>=0&&x<=1&&y>=0&&y<=1)radius=max(radius,min(...c.map(([a,b])=>hypot(x-a,y-b))))};
  for(const i of [0,1])for(const j of [0,1])inspect(i,j);
  for(const [x,y]of c)for(const [u,v]of c){
    const a=u-x,b=v-y,d=(u*u+v*v-x*x-y*y)/2;
    for(const i of [0,1]){if(a)inspect((d-b*i)/a,i);if(b)inspect(i,(d-a*i)/b)}
    for(const [r,s]of c){
     const e=r-x,h=s-y,k=(r*r+s*s-x*x-y*y)/2,det=a*h-b*e;
     if(det)inspect((h*d-b*k)/det,(a*k-e*d)/det);
    }
  }
  const q=2/(1+2*radius);
  return scene('Covering disks · square boundary',g=>{
   g.border(-q/2,-q/2,q,q,ice);
   c.forEach(([x,y],i)=>g.ring((x-.5)*q,(y-.5)*q,radius*q,i===floor(g.phase*n)?gold:aqua,.86));
  });
 }
 case 'FA05':return matrix('Bilinear form · signed coefficients',o.matrix);
 case 'DG19':{
   const point=(a,b)=>(a+b*sqrt(3))/o.den;
   const corners=[[0,0],[0,-1],[1,-1],[1,0],[0,0]];
   const p=fit(corners.concat(o.segments.flatMap(([a,b,c,d,e,h,i,j])=>[[point(a,b),-point(c,d)],[point(e,h),-point(i,j)]])));
   return scene('Line barrier · unit square',g=>{
    g.path(p.slice(0,5),ice,.58,1);
    for(let i=0;i<o.segments.length;i++){
      const a=p[5+2*i],b=p[6+2*i],c=i===floor(g.phase*o.segments.length)?gold:aqua;
      g.line(a,b,c,.93,2);g.dot(...a,c,1.6,0);g.dot(...b,c,1.6,0);
    }
   });
 }
 case 'GO04':case 'GO06':return grid(f,n,o,ins);
 case 'AC19':return word('Colour classes in integer order',o.colors,true);
 case 'CT23':case 'CT24':return matrix('Rows of codewords',o.words,true);
 case 'AN11':return matrix('Signed weights',o.rows);
 case 'ME03':return matrix('Weighings by coin group',o.rows);
 case 'EE06':return cloud('Signal vectors · first three coordinates',o.points.map(row=>row.slice(0,3)));
 case 'EE04':return ruler('Sensor locations',o.marks);
 case 'EE08':return matrix('Lookup table fan-in · rows by gate',o.luts.map(([ids])=>seq(n+1+o.luts.length,j=>+ids.some(x=>abs(x)===j))));
 case 'OR16':{
  const m=Array.from({length:6},()=>Array(6).fill(0));
  for(const i of o.slots){
   const a=ins.labels[i].match(/D(\d+),P(\d+)/);
   if(a){const j=+a[2];m[a[1]][j]=(m[a[1]][j]||0)+1}
  }
  return matrix('Scheduled lectures by day and period',m);
 }
 case 'CD06':return matrix('Latin square · symbol by cell',o.square,true);
 case 'NA08':return cloud('Spherical interpolation · 100 nodes',o.nodes.map(([u,v,d,s])=>[2*u*d,2*v*d,s*(d*d-u*u-v*v)]),[],[],true);
 case 'NA05':return matrix('Stage weights · earlier Euler steps',o.mix);
 case 'NA09':return cloud('Pyramid nodes · projected positions',o.nodes.map(row=>row.slice(0,3).map(Number)));
 case 'AN10':return board('Mass positions · one period',o.atoms);
 case 'AN05':return board('Points in the complex plane',o.points);
 case 'SP17':return cloud('Antipodal pairs · rotating projection',o.pairs.flatMap(v=>[v,v.map(x=>-x)]),[],[],true);
 case 'SP18':return matrix('Orthogonal projector diagonals · one row per plane',o.bases.map(([x,y])=>{
    const a=norm(x),dot=a.reduce((v,p,i)=>v+p*y[i],0),b=norm(y.map((v,i)=>v-dot*a[i]));
    return a.map((p,i)=>p*p+b[i]*b[i]);
 }));
 case 'SP15':return cloud('Unit vectors · first three coordinates',o.directions.map(x=>norm(x).slice(0,3)));
 case 'PK22':case 'PK06':{
   const c=f==='PK06'?o.centers.map(([u,v])=>[u/o.radius,v/o.radius]):o.centers.map(([u,v])=>[(u+v/2)/o.den,sqrt(3)*v/(2*o.den)]);
   const rad=f==='PK06'?0:min(...c.flatMap(([x,y],i)=>c.slice(i+1).map(([u,v])=>hypot(x-u,y-v)/2)));
   return scene('Circular packing · relative radii',g=>{
    g.ring(0,0,1,ice,.8);
    c.forEach(([x,y],i)=>{
     const color=i===floor(g.phase*c.length)?gold:blue;
     g.ring(x/(1+rad),y/(1+rad),rad?rad/(1+rad):(i+1)*1e14/o.radius,color,.94);
     g.dot(x/(1+rad),y/(1+rad),color,1.6,i/c.length);
    });
   });
 }
 case 'PK28':return scene('Unit circles · equilateral boundary',g=>{
  const h=sqrt(3)/2;g.path([[-1,h],[0,-h],[1,h],[-1,h]],ice,.8,1.1);
  o.points.forEach(([x,y],i)=>g.ring(2*x/o.side-1,h-2*y/o.side,2e42/o.side,i===floor(g.phase*o.points.length)?gold:blue,.96));
 });
 case 'PH06':return cloud('Catenoid · projected charges',o.points.map(([a,b,h])=>{
   const z=max(-.4*Math.acosh(2.5),min(.4*Math.acosh(2.5),h/1e10)),r=.4*Math.cosh(z/.4)/hypot(a,b);
   return [r*a,z,r*b];
 }));
 case 'SC03':return word('Forbidden ranks by triple',o.rules,true);
 case 'SC04':return matrix('Preference lists · left and right sides',o.left.concat(o.right),true);
 case 'AC05':case 'NX01':return ruler('Integer positions',o.elements);
 case 'EC02':return dots('Anchored discrepancy · point set',o.points.map(([x,y])=>[2*x/o.divisor-1,1-2*y/o.divisor]));
 case 'DG22':{
  const p=fit(o.points.map(([x,y])=>[x,-y])),idx=new Map(o.points.map((u,i)=>[u.join(),i])),triples=[];
  for(const [i,[x,y]] of o.points.entries())for(const [j,[a,b]] of o.points.entries()){
   if(i===j)continue;
   const k=idx.get([x+y-b,y+a-x].join());
   if(k!==undefined)triples.push([i,j,k]);
  }
  return scene('Isosceles right triangles · one at a time',g=>{
   if(triples.length){
    const [i,j,k]=triples[(floor(g.t*1.4)*131)%triples.length];
    g.path([p[i],p[j],p[k],p[i]],gold,1,1.7);
    const mark=h=>p[i].map((x,c)=>x+.16*(p[h][c]-x)),a=mark(j),b=mark(k);
    g.path([a,a.map((x,c)=>x+b[c]-p[i][c]),b],aqua,1,1.1);
    dotPlot(g,p,seq(p.length,h=>h===i?gold:(h===j||h===k)?aqua:ice),2.15);
   }else dotPlot(g,p);
  });
 }
 case 'DG11':{
  const p=fit(o.points.map(([x,y])=>[x,-y]));
  return scene('Distinct radii around a selected point',g=>{
   if(!p.length)return;
   const i=floor(.7*g.t)%p.length,[x,y]=p[i];
   const radii=p.filter((_,j)=>j!==i).map(([u,v])=>hypot(u-x,v-y)).sort((a,b)=>a-b);
   for(const r of radii.slice(0,3))g.ring(x,y,r,aqua,.65,.9);
   dotPlot(g,p,seq(p.length,j=>i===j?gold:ice),2.3);
  });
 }
 case 'DG23':return matrix('Binary cube coordinates',o.points.map(x=>bits(x,n)));
 case 'DS16':return matrix('Block membership',o.blocks.map(row=>seq(n,i=>+row.includes(i))));
 case 'DT14':return word('Permutation supersequence',o.word,true);
 case 'DS09':return matrix('Group of each player by round',o.rounds.map(round=>seq(n,i=>round.findIndex(row=>row.includes(i)))),true);
 case 'ET01':return dots('Metro layout · station links',fit(o.stations.map(([x,y])=>[x,-y])),ins.edges);
 case 'ET02':return bars('Toll per arc',o.tolls);
 case 'ET03':return word('Regions by vertex index',o.groups,true);
 case 'GX08':return graph('Broadcast tree · source zero',n,o.schedules[0].flat(),[],true);
 case 'DG24':return matrix('Grid colors',o.grid,true);
 case 'PR10':return matrix('Relative orders · one order per row',o.orders,true);
 case 'ET04':return matrix('Waiting time by ship and section',o.waits);
 case 'ET08':return matrix('Selected slots by group',o.slots.map(row=>seq(25,j=>+row.includes(j))));
 case 'ET06':return matrix('Freight volume · depots by destination',o.flow);
 case 'ET05':return word('Production line by job',o.assignment.map(v=>v[0]),true);
 case 'PK29':{
   const squares=o.squares.map(([x,y,d,u,v,h])=>[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b])=>[x/d+(a*u-b*v)/(2*h),y/d+(a*v+b*u)/(2*h)]));
   const radius=max(...squares.flat().map(([x,y])=>hypot(x,y)));
   return scene('Unit squares · enclosing circle',g=>{
    g.ring(0,0,1,ice,.9);
    squares.forEach((z,i)=>g.path(z.map(([x,y])=>[x/radius,y/radius]),i===floor(g.phase*squares.length)?gold:blue,.95,1.45));
   });
 }
 default:throw Error('Missing local view '+t.id);
 }
}

// Constraint views. Never synthesize search history from unrelated results.
function constraintView(task,o){
 const f=task.f, at=(a,g)=>a[floor(g.phase*a.length)],step=(g,m)=>floor(g.t*1.4)%m;
 const polar=(i,n,r=1,x=0,y=0)=>[x+r*sin(tau*i/n),y-r*cos(tau*i/n)];
 const row=(i,n,w=2.62)=>w*((i+.5)/n-.5);
 const pair=(a,g)=>{const i=step(g,a.length);return [a[i],a[(i+ceil(a.length*.37))%a.length]]};
 const hot=(g,p,c=gold,r=3.3)=>g.dot(...p,c,r,g.phase);
 const band=(g,a,y,n,i,c)=>{const dx=2.7/n;for(let j=0;j<n;j++)g.box(row(j,n,2.7)-.39*dx,y-.09,.78*dx,.18,i===j?gold:c||[blue,peach,aqua][+a[j]],i===j?1:.82)};
 const words=o.words||o.codewords;
 switch(f){
 case 'DG03':case 'DG16':{
  const points=fit(o.points),scale=max(1,...points.map(p=>hypot(...p))),m=points.length;
  if(m<4)break;
  const tetra=f==='DG03';
  return scene(tetra?'Spatial lattice · four points span a tetrahedron':'Sphere test · five points lifted by squared radius',g=>{
   const angle=.45*g.t+.56,c=cos(angle),s=sin(angle);
   const p=points.map(([x,y,z])=>[(x*c+s*z)/scale,(.81*y+.58*(z*c-s*x))/scale]);
   const k=step(g,m),v=seq(min(tetra?4:5,m),i=>(k+floor(i*m/min(m,tetra?4:5)))%m);
   if(tetra){
    v.forEach((u,i)=>v.slice(i+1).forEach(b=>g.line(p[u],p[b],i?blue:gold,.94,2.1)));
    p.forEach((q,i)=>g.dot(...q,v.includes(i)?gold:ice,v.includes(i)?3:1.6,i/m));
   }else{
    const radii=o.points.map(p=>p.reduce((a,b)=>a+b*b,0)),peak=max(1,...radii);
    p.forEach(([x,y],i)=>{
     const u=[x,y*.57+.36],q=[x,u[1]-radii[i]/peak*.84];
     g.dot(...u,blue,1.8,i/m,.84);
     if(v.includes(i)){g.line(u,q,aqua,.94,2);g.dot(...q,gold,3.2,i/m)}
    });
   }
  });
 }
 case 'DG15':{
  const m=+task.id.split('-')[1],pages=[[],[],[]];let j=0;
  for(let u=0;u<m;u++)for(let v=u+1;v<m;v++)pages[o.pages[j++]].push([u,v]);
  return scene('Three book pages · gold edges share a spine vertex',g=>{
   const k=step(g,m);
   pages.forEach((edges,i)=>{
    const y=.63*(i-1)+.23;
    g.line([-1.4,y],[1.4,y],ice,.54);
    for(const [a,b] of edges){
     const lit=a===k||b===k;
     g.arc([row(a,m),y],[row(b,m),y],y-1.02*(b-a)/m,lit?gold:[blue,aqua,violet][i],lit?.98:.26);
    }
    hot(g,[row(k,m),y],gold,2.2);
   });
  },1.46);
 }
 case 'GX08':{
  const calls=o.schedules[0],nodes=new Map([[0,[0,0]]]);
  calls.forEach((r,i)=>r.forEach(([a,b],j)=>nodes.set(b,polar(j+.19*i,r.length,(i+1)/calls.length))));
  return scene('Broadcast from vertex zero · one ring per round',g=>{
   const k=floor(g.phase*calls.length);
   calls.forEach((r,i)=>r.forEach(([u,v],j)=>{
    const p=nodes.get(u),q=nodes.get(v);
    g.line(p,q,i===k?gold:blue,i>k?.13:.79,i===k?2:1.1);
    g.dot(...q,i===k?gold:i<k?aqua:blue,2,j/r.length,i>k?.4:1);
   }));hot(g,[0,0],ice);
  });
 }
 case 'DS09':{
  const rounds=o.rounds||o.construction;
  return scene('Social golfers · follow one player through successive groupings',g=>{
   const groups=rounds[step(g,rounds.length)],b=min(...rounds[0].flat());
   groups.forEach((group,i)=>{
    const x=row(i%5,5,2.83),y=floor(i/5)*.86-.42;
    g.ring(x,y,.25,group.includes(b)?gold:blue,.6);
    group.forEach((j,k)=>g.dot(...polar(k,group.length,.21,x,y),j===b?gold:tint(j),j===b?4.8:2.9,i/groups.length));
   });
  },1.49);
 }
 case 'GX15':{
  const a=o.cycle;
  if(!a.length)break;
  const dims=task.id.endsWith("-311")?11:+task.id.split("-")[1];
  const flips=a.map((x,i)=>Math.log2(x^a[(i+1)%a.length]));
  return scene('Successive bit flips · height identifies the changed bit',g=>{
   const k=floor(8*g.t)%a.length,v=seq(21,i=>[row(i,21),.89-flips[(i+k)%a.length]*1.78/(dims-1)]);
   for(let j=0;j<dims;j++)g.line([-1.35,.89-.178*j],[1.35,.89-.178*j],blue,.19);
   g.path(v,blue,.8,1.5);v.forEach((p,i)=>g.dot(...p,i===10?gold:aqua,i===10?4:2.3,i/21));
  },1.42);
 }

 case 'AC05':{
  let s=[0];for(const v of o.elements)s=s.concat(s.map(x=>x+Number(v)));
  const bins=Array(64).fill(0),maximum=s.at(-1);
  s.forEach(x=>bins[min(63,floor(x*64/maximum))]++);
  const peak=max(...bins);
  return scene('All subset sums · counts in equal-width intervals',g=>{
   bins.forEach((v,i)=>{let h=v/peak*1.66;g.box(row(i,64)-.017,.84-h,.034,h,abs(i/64-g.phase)<.05?gold:i<32?blue:aqua,.9)});
   g.line([-1.36,.87],[1.36,.87]);
  },1.44);
 }
 case 'AC12':{
  const a=o.elements.map(Number);
  const sets=[(x,y)=>x+y,(x,y)=>x*y].map(op=>{
   const counts=new Map();a.forEach((x,i)=>a.slice(i).forEach(y=>{let z=op(x,y);counts.set(z,1+(counts.get(z)||0))}));
   const keys=[...counts.keys()].sort((x,y)=>x-y);
   return {p:keys.map(k=>counts.get(k)),keys,op};
  });
  const peak=max(...sets.flatMap(q=>q.p));
  return scene('Distinct sums above · products below · height counts pairs',g=>{
   const k=step(g,a.length);
   sets.forEach(({p,keys,op},i)=>{
    const pick=new Set(a.map(x=>op(a[k],x)));
    p.forEach((v,j)=>{const x=row(j,p.length),d=i?1:-1;g.line([x,d*.11],[x,d*(.11+.88*v/peak)],pick.has(keys[j])?gold:i?aqua:blue,.95,1.4)});
   });
   a.forEach((v,i)=>g.dot(row(i,a.length),0,i===k?gold:ice,i===k?3:1.3,i/a.length));
  },1.4);
 }
 case 'NT05':{
  const rings=[5,7,11,13,17,19,23].map(p=>{const a=Array(p).fill(0);for(const v of o.offsets)a[(v%p+p)%p]++;return a});
  return scene('One ring per prime · empty residue classes in gold',g=>{
   rings.forEach((a,i)=>a.forEach((v,j)=>{
    const p=polar(j,a.length,.18+.135*i);
    if(!v)g.ring(...p,.047,gold,1);
    else g.dot(...p,i===floor(g.phase*7)?ice:blue,1.8+v*a.length/o.offsets.length,j/a.length,.95);
   }));
  });
 }
 case 'EE04':{
  const a=o.marks.slice().sort((x,y)=>x-y),m=a.at(-1);
  const pairs=Array(m+1).fill(null),cnt=Array(m+1).fill(0);
  a.forEach((x,i)=>a.slice(i+1).forEach(y=>{pairs[y-x]=[x,y];cnt[y-x]++}));
  const pos=x=>2.6*x/m-1.3,peak=max(...cnt);
  return scene('Sensor positions above · multiplicity of each spacing below',g=>{
   const d=1+floor(g.phase*m),[x,y]=pairs[d];
   g.line([-1.3,-.29],[1.3,-.29]);a.forEach(v=>g.line([pos(v),-.41],[pos(v),-.2],ice,.74,1.4));
   g.path([[pos(x),-.43],[pos(x),-.72],[pos(y),-.72],[pos(y),-.43]],gold,1,2);
   for(let i=1;i<=m;i+=ceil(m/180))g.line([pos(i),.78],[pos(i),.66-.58*sqrt(cnt[i]/peak)],aqua,.72,1.3);
   g.line([pos(d),.07],[pos(d),.85],gold,1,2.5);
  },1.42);
 }
 case 'EG06':{
  const adj=seq(o.n,()=>[]);o.edges.forEach(([a,b])=>{adj[a].push(b);adj[b].push(a)});
  return scene('Distance from a vertex · one hop in teal, two in blue',g=>{
   const root=floor(g.t*.65)%o.n,near=adj[root],seen=new Set([root,...near]),mid=[];
   near.forEach((v,i)=>{
    const p=polar(i,near.length,.43);mid.push(p);g.line([0,0],p,aqua,.75,1.3);
    const children=adj[v].filter(w=>{if(seen.has(w))return false;seen.add(w);return true});
    children.forEach((w,j)=>{
     const q=polar(i+(j+.5)/children.length-.5,near.length,.95);
     g.line(p,q,blue,.58);g.dot(...q,ice,1.7,w/o.n);
    });
   });
   mid.forEach((p,i)=>g.dot(...p,aqua,3.5,i/near.length));hot(g,[0,0],gold,5);
  });
 }
 case 'EG08':{
  const a=o.matrix,n=a.length;
  return scene('Three selected rows · shared columns in gold',g=>{
   const k=step(g,n),ix=[k,(k+1)%n,(k+floor(n*.56))%n];
   for(let j=0;j<n;j++){
    const y=row(j,n,1.94),common=ix.every(i=>+a[i][j]);
    g.dot(-1,y,ix.includes(j)?gold:blue,2,j/n);g.dot(1,y,common?gold:ice,2,j/n);
    ix.forEach((i,r)=>{if(+a[i][j])g.line([-1,row(i,n,1.94)],[1,y],common?gold:[blue,aqua,peach][r],.9,1.6)});
   }
  },1.14);
 }
 case 'EG23':{
  const m=(1+sqrt(1+8*o.colors.length))/2,a=seq(m,()=>[]);let z=0;
  for(let i=0;i<m;i++)for(let j=i+1;j<m;j++)a[i][j]=a[j][i]=o.colors[z++];
  if(m<3)return graph('Edge colors',m,m===2?[[0,1,tint(a[0][1])]]:[]);
  return scene('Edge colors incident to a vertex · one triangle highlighted',g=>{
   const k=step(g,m),p=seq(m,i=>polar(i,m,.96));
   p.forEach((q,i)=>{if(i!==k)g.line(p[k],q,tint(a[i][k]),.44,1);g.dot(...q,i===k?gold:ice,1.5,i/m)});
   const v=[k,(k+floor(m/3))%m,(k+floor(2*m/3))%m];
   v.forEach((i,r)=>{const j=v[(r+1)%3];g.line(p[i],p[j],tint(a[i][j]),1,4.5);hot(g,p[i],ice)});
  });
 }
 case 'EG24':{
  const a=o.triples,u=[...new Set(a.flat())],p=new Map(u.map((v,i)=>[v,polar(i,u.length,.91)]));
  if(!a.length)break;
  return scene('Each triangle is one triple · shared labels light up',g=>{
   const v=a[step(g,a.length)];
   a.forEach(r=>{if(r.includes(v[0]))g.path([...r,r[0]].map(i=>p.get(i)),blue,.48,1.3)});
   g.path([...v,v[0]].map(i=>p.get(i)),gold,1,2.6);
   u.forEach((x,i)=>g.dot(...p.get(x),v.includes(x)?gold:ice,3,i/u.length));
  });
 }
 case 'EG25':{
  const a=o.rows;
  return scene('Tournament · wins to the right, losses to the left',g=>{
   const k=step(g,a.length);
   [0,1].forEach(d=>{
    const v=seq(a.length).filter(j=>j!==k&&+a[k][j]===d);
    v.forEach((j,i)=>{
     const p=[(d?1:-1)*(.96+.23*cos(PI*row(i,v.length,1))),row(i,v.length,1.9)],c=d?aqua:peach;
     g.line([0,0],p,c,.55,1.5);g.dot(...p,c,2.7,i/v.length);
     g.dot(...p.map(x=>x*(d?g.phase:1-g.phase)),ice,1.6);
    });
   });hot(g,[0,0],gold,5);
  },1.32);
 }
 case 'CT14':{
  if(words.length<3)break;
  return scene('Three words · all three symbols occur in the marked columns',g=>{
   const k=step(g,words.length),a=[0,1,2].map(i=>words[(k+i)%words.length]),n=a[0].length;
   a.forEach((s,i)=>band(g,s,(i-1)*.46,n,-1));
   for(let i=0;i<n;i++)if(new Set(a.map(s=>s[i])).size===3){
    const x=row(i,n,2.7);g.border(x-1.35/n,-.68,2.7/n,1.36,gold);hot(g,[x,-.81],gold,2);
   }
  },1.45);
 }
 case 'CT15':{
  if(!words.length)break;
  const n=words[0].length;
  const views=seq(min(10,words.length),i=>{
   const s=words[floor(i*words.length/min(10,words.length))],counts=Array(n+1).fill(0);
   words.forEach(t=>{let d=0;for(let j=0;j<n;j++)d+=+(t[j]!==s[j]);counts[d]++});return [s,counts];
  });
  return scene('Hamming distances from one word · first positive distance in gold',g=>{
   const [s,a]=views[step(g,views.length)],m=max(...a),first=a.findIndex((v,j)=>j&&v);
   a.forEach((v,j)=>{const x=row(j,n+1),h=1.23*sqrt(v/m);if(v)g.box(x-.95/(n+1),.43-h,1.9/(n+1),h,j===first?gold:blue,.95);g.dot(x,.46,j===first?gold:ice,1.3,j/n)});
   band(g,s,.83,n,-1);
  },1.43);
 }
 case 'CT16':{
  if(!words.length)break;
  return scene('Five 7-cycles · gold chords separate the selected pair',g=>{
   const [a,b]=pair(words,g);
   seq(5).forEach(i=>{
    const x=(i<3?i-1:i-3.5)*.94,y=i<3?-.46:.46,p=seq(7,j=>polar(j,7,.35,x,y));
    g.path([...p,p[0]],blue,.85,1.5);dotPlot(g,p,[],1.8);
    const d=abs(+a[i]-b[i]);g.line(p[a[i]],p[b[i]],d>=2&&d<=5?gold:blue,1,3.2);
    hot(g,p[a[i]],aqua);hot(g,p[b[i]],peach);
   });
  },1.45);
 }
 case 'CT18':{
  if(!o.ids.length||!task.instance)break;
  const groups=o.ids.map(i=>task.instance[i]);
  return scene('Selected subspaces · seven contained planes per group, ordered by ID',g=>{
   const k=step(g,groups.length),v=groups[k],len=max(...groups.flat())+1;
   for(let i=0;i<groups.length;i++)for(const id of groups[i]){
    const p=polar(id,len,.98);g.line(p,polar(id,len,.84),blue,.52,.8);
   }
   v.forEach((id,i)=>{const p=polar(id,len,.92);g.line([0,0],p,aqua,.8,1.4);hot(g,p,gold)});
   hot(g,[0,0],ice,4);
  });
 }
 case 'CT19':{
  if(!o.ids.length||!task.params)break;
  const {matches:n,outcomes:r,misses:d}=task.params;
  const v=o.ids.map(x=>bits(x,n,r));
  let last=-1,b;
  return scene('Predictions by match · tickets within the allowed misses of one ticket',g=>{
   const k=step(g,v.length),a=v[k];
   if(k!==last){last=k;b=v.map(s=>{let h=0;for(let j=0;j<n;j++)h+=+(s[j]!==a[j]);return [s,h]}).sort((x,y)=>x[1]-y[1]).slice(0,7)}
   b.forEach(([s,h],i)=>{const y=row(i,7,1.9);band(g,s,y,n,-1);if(h<=d)g.line([-1.46,y-.08],[-1.46,y+.08],gold,1,3.2)});
  },1.56);
 }
 case 'CT20':{
  if(!o.ids.length)break;
  const a=o.ids.map(i=>bits(i,11));
  return scene('Single dropout · change one lit bit to zero',g=>{
   const s=a[step(g,a.length)];
   const v=seq(s.length).filter(i=>s[i]==='1'),d=v[floor(g.phase*v.length)];
   seq(s.length).forEach(i=>{
    const x=row(i,s.length),on=s[i]==='1';
    g.line([x,-.48],[x,.48],i===d?gold:blue,i===d?1:.45,i===d?2:1);
    for(const y of [-.52,.52])if(on&&(y<0||i!==d))g.dot(x,y,i===d?gold:aqua,4.4,i/s.length);else g.ring(x,y,.067,blue,.9);
    if(i===d)hot(g,[x,g.phase-.5]);
   });
  },1.42);
 }
 case 'CT23':{
  if(!words.length)return scene('Empty code · no pulses',g=>g.line([-1,0],[1,0]));
  return scene('Two equal-weight pulse trains · differing positions in gold',g=>{
   const [a,b]=pair(words,g);
   [a,b].forEach((s,i)=>{
    const y=i?.19:-.19,d=i?1:-1;g.line([-1.38,y],[1.38,y]);
    Array.from(s,(v,j)=>{const x=row(j,a.length);
     if(v==='1'){g.line([x,y],[x,y+.58*d],i?aqua:blue,1,2.6);g.dot(x,y+.58*d,ice,2,j/a.length)}
     if(i===0&&a[j]!==b[j])g.dot(x,0,gold,2.25,j/a.length);
    });
   });
  },1.5);
 }
 case 'CT24':{
  if(!words.length)break;
  const paths=words.map((a,i)=>{
   const b=words[(i+1)%words.length],n=a.length,d=seq(n+1,i=>seq(n+1,j=>i+j));
   for(let i=1;i<=n;i++)for(let j=1;j<=n;j++)d[i][j]=min(1+d[i-1][j],1+d[i][j-1],d[i-1][j-1]+(a[i-1]!==b[j-1]));
   let x=n,y=n,p=[[n,n]];
   while(x||y){if(x&&y&&d[x][y]===d[x-1][y-1]+(a[x-1]!==b[y-1])){x--;y--}else if(x&&d[x][y]===d[x-1][y]+1)x--;else y--;p.push([x,y])}
   return [a,b,p.reverse()];
  });
  return scene('Shortest edit path between two words · matches in teal',g=>{
   const [a,b,p]=paths[step(g,paths.length)],xy=([i,j])=>[i*.19-.76,j*.19-.76];
   for(let i=0;i<=9;i++){g.line(xy([0,i]),xy([9,i]),blue,.3);g.line(xy([i,0]),xy([i,9]),blue,.3)}
   for(let j=0;j<9;j++){g.dot(j*.19-.67,-.96,tint(+a[j]),3.6);g.dot(-.96,j*.19-.67,tint(+b[j]),3.6)}
   p.slice(1).forEach(([x,y],i)=>{const [u,v]=p[i];g.line(xy([u,v]),xy([x,y]),x!==u&&y!==v&&a[u]===b[v]?aqua:gold,1,3.5)});
   hot(g,xy(at(p,g)),ice);
  });
 }
 }
}

function viewA(task,o){
 const id=task.id;
 if(id==='YA01-30'){
  const d=2/o.m, w=3/o.end;
  return scene('Machine rows · gold follows the operations in progress',g=>{
   for(const [m,j,t,l] of o.bars)g.box(-1.5+t*w,-1+d*(m+.08),l*w*.96,d*.84,t<=g.phase*o.end&&g.phase*o.end<t+l?gold:tint(j),.82);
   const x=3*g.phase-1.5;g.line([x,-1],[x,1],ice,.95,1.36)
  },1.5)
 }
 if(id==='YA02-256'){
  const a=new Set(o.pixels);
  return scene('One periodic tile · gold marks the selected pixels in a moving column',g=>{
   const j=floor(g.phase*16);
   for(let t=0;t<256;t++)g.box((t%16-7.94)/8,(floor(t/16)-7.94)/8,.11,.11,a.has(t)?(t%16===j?gold:aqua):blue,a.has(t)?.95:t%16===j?.4:.13)
  })
 }
 if(id==='YA03-100000'){
  const lines=o.lines.map(l=>[[l[0]/850,l[1]/850],[l[2]/850,l[3]/850]]);
  return scene('Tour detail · all route segments in the central 1,700 by 1,700 window',g=>{
   const x=2*g.phase-1;
   for(const [p,q] of lines){const on=min(p[0],q[0])<=x+.08&&max(p[0],q[0])>=x-.08;g.line(p,q,on?gold:blue,on?.99:.73,on?1.7:.92)}
   g.border(-1,-1,2,2,blue)
  })
 }
 if(id==='YA04-60'){
  const P=seq(60,j=>[sin(tau*j/60),-cos(tau*j/60)]);
  return scene('Rotation system · gold follows one face boundary in a circular schematic',g=>{
   const k=floor(g.phase*o.faces.length);
   const walk=(a,c,v,w)=>a.forEach((x,i)=>g.line(P[x],P[a[(i+1)%a.length]],c,v,w));
   o.faces.forEach(a=>walk(a,blue,.13,.78));
   P.forEach(([x,y])=>g.dot(x,y,ice,1.1));
   const f=o.faces[k];walk(f,gold,.98,1.8);f.forEach(i=>g.dot(...P[i],gold,2.2))
  })
 }
 if(id==='YA05-548'){
  const a=o.throughput,b=o.load,s=max(...a)||1;
  return scene('Account turnover above · fraction of each resource used below',g=>{
   const draw=(v,y,d)=>v.forEach((h,i)=>{
    const x=-1.5+3*i/v.length,u=d<0?sqrt(h/s):h;
    g.line([x,y],[x,y+d*u],abs(i/v.length-g.phase)<.045?gold:d<0?aqua:blue,.85,.94)
   });
   draw(a,-.04,-.94);draw(b,.04,.94);
   g.line([-1.5,0],[1.5,0],ice,.6);
   const x=3*g.phase-1.5;g.line([x,-.99],[x,.99],gold,.67)
  },1.5)
 }
 if(id==='YA06-1000'){
  const p=fit(o.points);
  return scene('Time-window routes · one complete depot round trip in gold',g=>{
   const j=floor(g.phase*o.routes.length);
   o.routes.forEach((l,k)=>g.path([0,...l,0].map(v=>p[v]),tint(k),.39,.77));
   g.path([0,...o.routes[j],0].map(v=>p[v]),gold,1,1.75);
   o.routes[j].forEach(v=>g.dot(...p[v],ice,2.06));g.dot(...p[0],gold,3.65)
  })
 }
 if(id==='YA07-40'){
  const p=fit(o.points);
  return scene('Complete straight-line graph · gold highlights incident edges',g=>{
   const j=floor(g.phase*p.length);
   p.forEach((u,i)=>p.slice(i+1).forEach(v=>g.line(u,v,blue,.08,.62)));
   p.forEach(v=>g.line(v,p[j],gold,.7,1.15));dotPlot(g,p,[],1.44)
  })
 }
 if(id==='YA08-18'){
  return scene('One row per team · home in aqua, away in blue, gold marks repeated venues',g=>{
   const j=floor(g.phase*34);
   o.calendar.forEach((a,t)=>a.forEach((h,v)=>{
    const x=(v-17)/10.5,y=(t-9)/9;
    g.box(x,y,.085,.1,v===j?ice:h?aqua:blue,v===j?1:h?.88:.43);
    if(v&&a[v-1]===h)g.box(x+.018,y+.027,.049,.045,gold,.96)
   }))
  },1.63)
 }
 if(id==='YA09-40'){
  const data=o.polys.flat(),a=fit(data),c=seq(40,j=>a.slice(4*j,4*j+4));
  return scene('Unit square orientations · gold follows one tile at a time',g=>{
   c.forEach((p,i)=>{
    const on=i===floor(40*g.phase);
    g.squareFace(p,on?gold:abs(p[1][0]-p[0][0])>.002&&abs(p[1][1]-p[0][1])>.002?aqua:blue);
    g.path([...p,p[0]],'#13293d',.96,1.23)
   });g.border(-1,-1,2,2,ice)
  })
 }
 return null;
}

function viewB(task,o){
 const k=task.id;
 if(k==='CD06-11'){
  const n=11,u=2/n;
  return scene('Latin square · outlined corners form a two-symbol subsquare',g=>{
   const c=o.cycles[floor(g.phase*o.cycles.length)];
   o.a.forEach((row,i)=>row.forEach((x,j)=>{
    const hot=c&&(c[0]===i||c[1]===i)&&(c[2]===j||c[3]===j);
    g.box(-1+(j+.05)*u,-1+(i+.05)*u,.9*u,.9*u,x===10?'#c5eda4':tint(x),hot?1:c?.47:.8)
   }));
   if(c){
    const [a,b,x,y]=c;
    g.border(-1+(x+.5)*u,-1+(a+.5)*u,(y-x)*u,(b-a)*u,ice);
    for(const i of [a,b])for(const j of [x,y])g.border(-1+j*u,-1+i*u,u,u,gold)
   }
  })
 }
 if(k==='YB01-453'||k==='EG23-336'){
  const hyper=k==='YB01-453',u=2/o.m;
  return scene(hyper?'Triple colors · each frame fixes one vertex and maps the remaining pairs':'A vertex and its incident edges · colors follow the submitted coloring',g=>{
   const a=o.links[floor(g.phase*o.links.length)];
   if(!hyper){const z=-1+floor(g.phase*o.m)*u;g.border(z,-1,u,2,ice);g.border(-1,z,2,u,ice)}
   for(let i=0,t=0;i<o.m;i++){
    g.box(-1+i*u,-1+i*u,.86*u,.86*u,ice,.23);
    for(let j=i+1;j<o.m;j++){
     const x=a[t++];if(x<0)continue;
     const hue=[peach,aqua,blue][x],alpha=hyper?(x===2?.5:.96):(i===floor(o.m*g.phase)||j===floor(o.m*g.phase)?1:x===2?.27:.45);
     for(const [p,q]of [[i,j],[j,i]])g.box(-1+p*u,-1+q*u,.91*u,.91*u,hue,alpha)
    }
   }
  })
 }
 if(k==='YB02-7'||k==='YB02-11'){
  return scene('Cube sums · log-scaled endpoints. Gold adds and coral subtracts to the common line',g=>{
   const unit=max(1e-14,o.sum*.1),x=r=>-1.34+2.68*Math.log1p(r/unit)/Math.log1p(1/unit),h=2/o.y.length;
   g.line([x(o.sum),-1],[x(o.sum),1],ice,.83,1);
   o.y.forEach((b,j)=>{
    const y=-1+(j+.5)*h,hot=floor(g.phase*o.y.length)===j;
    g.line([x(0),y-.09*h],[x(b),y-.09*h],blue,hot?1:.7,3.9);
    g.line([x(b),y-.09*h],[x(b),y+.09*h],ice,.8);
    g.line([x(b),y+.09*h],[x(o.sum),y+.09*h],b>o.sum?peach:gold,hot?1:.88,3.4);
    g.dot(x(o.sum),y+.09*h,ice,1.9,j/o.y.length)
   })
  },1.45)
 }
 if(k==='YB03-75'){
  return scene('Queen cover · gold traces the row, column and diagonals of one queen',g=>{
   const p=t=>(t-37)/37.5,[r,c]=o.queens[floor(g.phase*o.queens.length)];
   for(const i of seq(16,j=>j*2/15-1)){
    g.line([i,-1],[i,1],blue,.15);g.line([-1,i],[1,i],blue,.15)
   }
   for(const [x,y]of [[1,0],[0,1],[1,1],[1,-1]]){
    const end=s=>{let i=c,j=r;while(i+s*x>=0&&i+s*x<=74&&j+s*y>=0&&j+s*y<=74){i+=s*x;j+=s*y}return [p(i),p(j)]};
    g.line(end(-1),end(1),gold,.78,1.2)
   }
   o.queens.forEach(([i,j],t)=>g.dot(p(j),p(i),r===i&&c===j?gold:ice,2,t/o.queens.length))
  })
 }
 if(k==='CT24-12'||k==='YB04-1056'){
  const tern=k==='YB04-1056',w=tern?10:12,banks=ceil(o.words.length/54),rows=ceil(o.words.length/banks),sx=2.94/banks,dx=sx/(w+2),dy=2/rows;
  return scene(tern?'Each stripe is a codeword · bright cells distinguish the two nonzero symbols':'One string per stripe · blank tails show shorter words, gold marks the empty string',g=>{
   o.words.forEach((s,i)=>{
    const x=-1.47+floor(i/rows)*sx,y=-1+i%rows*dy+dy*.08,h=floor(g.phase*o.words.length)===i;
    if(!s.length)g.box(x,y,dx*.8,dy*.8,gold,.98);
    for(let j=0;j<s.length;j++)g.box(x+j*dx,y,dx*.9,dy*.84,s[j]==='2'?peach:s[j]==='1'?aqua:blue,h?1:s[j]==='0'?.27:.92);
    if(h)g.border(x-.01,y-.01,w*dx+.02,.84*dy+.02,ice)
   })
  },1.51)
 }
 if(k==='YB05-9'){
  return scene('Letter-count triangle · each corner is a constant word, larger dots show fuller layers',g=>{
   const point=(x,y)=>[(x-y)/8,1.65*(x+y)/9-.9];
   for(let x=0;x<=9;x++){
    g.line(point(x,0),point(x,9-x),blue,.23);
    g.line(point(0,x),point(9-x,x),blue,.23);
    g.line(point(x,0),point(0,x),blue,.23)
   }
   o.layers.forEach(([x,y,f],i)=>g.dot(...point(x,y),f===1?gold:f?aqua:blue,1+4.2*sqrt(f),i/o.layers.length,f?.99:.44))
  },1.2)
 }
 if(k==='YB06-11'){
  const pos=seq(66,i=>{const r=floor((sqrt(8*i+1)-1)/2),c=i-r*(r+1)/2;return [(2*c-r)/9,(r-5)*sqrt(3)/9]});
  const state=new Set(seq(66));state.delete(o.vacancy);
  const frames=[];
  o.moves.forEach((path,j)=>{
   const trail=[path[0]];
   for(const b of path.slice(1)){
    const a=trail[trail.length-1],mid=pos.findIndex(([x,y])=>abs(2*x-pos[a][0]-pos[b][0])+abs(2*y-pos[a][1]-pos[b][1])<1e-7);
    frames.push({occupied:[...state],trail:[...trail],a,b,mid});
    state.delete(a);state.delete(mid);state.add(b);trail.push(b)
   }
  });
  return scene('One peg per move · gold follows the current sweep, coral marks the next capture',g=>{
   const time=g.phase*(frames.length+3),f=frames[floor(time)];
   pos.forEach(([x,y])=>g.ring(x,y,.047,blue,.31));
   if(!f){for(const i of state)g.dot(...pos[i],gold,4.2);return}
   const t=time%1;
   if(f.trail.length>1)g.path(f.trail.map(i=>pos[i]),gold,.74,1.6);
   f.occupied.forEach(i=>{if(i!==f.a)g.dot(...pos[i],i===f.mid?peach:aqua,2.8,.5,i===f.mid&&t>.5?.34:.83)});
   const v=pos[f.a].map((x,i)=>x+(pos[f.b][i]-x)*t);
   g.line(pos[f.a],v,gold,.9,1.5);g.dot(...v,gold,4.1)
  },1.25)
 }
 return null
}

function viewC(task,o){
 const key=task.id;
 if(key==='EE08-128'){
  const m=max(...o.levels),cols=seq(m+1,()=>[]),P=[];
  o.levels.forEach((d,j)=>cols[d].push(j));
  cols.forEach((group,d)=>group.forEach((a,i)=>P[a]=[2.82*(d/m-.5),1.96*((i+.5)/group.length-.5)]));
  const outputs=new Set(o.outputs);
  return scene('Priority circuit · columns by logic depth, output gates in gold',g=>{
   const u=1+floor(g.phase*m);
   o.edges.forEach(([a,b])=>g.line(P[a],P[b],o.levels[b]===u?aqua:blue,o.levels[b]===u?.89:.18,.78));
   o.levels.forEach((d,i)=>g.dot(...P[i],outputs.has(i)?gold:d===u?aqua:d?ice:blue,d===0?.55:outputs.has(i)?2.2:min(1.8,55/cols[d].length),d/m))
  },1.52)
 }
 if(key==='YC07-28'){
  const P=seq(28,j=>[.95*cos(tau*j/28),.95*sin(tau*j/28)]);
  return scene('Halving graph in index order · gold endpoints leave 13 blue and 13 coral points',g=>{
   const [u,v,s]=o.cuts[floor(g.phase*o.cuts.length)];
   for(const [a,b]of o.cuts)g.line(P[a],P[b],ice,.19,.8);
   g.line(P[u],P[v],gold,1,1.9);
   P.forEach(([x,y],i)=>g.dot(x,y,i===u||i===v?gold:(s>>i)&1?blue:peach,i===u||i===v?3.6:2.7,i/28));
  })
 }
 if(key==='DX30-11'){
  const [a,b]=extent(o.frames.flat().map(p=>p[0])),[c,d]=extent(o.frames.flat().map(p=>p[1]));
  const h=1.94/max(b-a+1,d-c+1);
  return scene('All eleven Life phases · newly live cells in gold',g=>{
   const j=floor((g.t*3)%11),past=new Set(o.frames[(j+10)%11].map(String));
   o.frames[j].forEach(([x,y])=>g.box((x-(a+b)/2-.46)*h,(y-(c+d)/2-.46)*h,.92*h,.92*h,past.has(String([x,y]))?aqua:gold,.95))
  })
 }
 if(key==='YC05-10'){
  const P=(i,j)=>[2.84*(j/(o.rows.length-1)-.5),.21*(i-4.5)];
  return scene('One worst input · '+o.total+' swaps · each color follows one value',g=>{
   const u=g.phase*(o.rows.length-1),at=floor(u),frac=u-at;
   for(let i=0;i<10;i++)g.line(P(i,0),P(i,o.rows.length-1),ice,.1);
   for(let j=0;j<o.rows.length-1;j++)o.rows[j].forEach((n,i)=>{
    const a=P(i,j),b=P(o.rows[j+1].indexOf(n),j+1);
    g.line(a,b,tint(n),j===at?1:.56,j===at?1.8:1);
    if(j===at)g.dot(a[0]+frac*(b[0]-a[0]),a[1]+frac*(b[1]-a[1]),tint(n),3.3);
   })
  },1.52)
 }
 if(key==='AC30-12'){
  const h=max(...o.rulers.flat());
  return scene('Twelve rulers · a highlighted pair marks one unique distance',g=>{
   const k=floor(g.phase*336),id=floor(k/28);
   o.rulers.forEach((row,j)=>{
    const y=(j-5.5)*.17,X=v=>-1.4+2.8*v/h;
    g.line([X(0),y],[X(row[7]),y],blue,.35);
    row.forEach(x=>g.line([X(x),y-.043],[X(x),y+.043],j===id?ice:aqua,.95,1.6));
    if(j===id){
     let r=0;
     for(let a=0;a<8;a++)for(let b=0;b<a;b++)if(r++===k%28){
      g.line([X(row[a]),y],[X(row[b]),y],gold,1,2.7);
      for(const i of [a,b])g.dot(X(row[i]),y,gold,3);
     }
    }
   })
  },1.5)
 }
 if(key==='DX31-10'){
  return scene('The same cell across AB, AC and BC · blue once, gold repeated, dark missing',g=>{
   const s=.101;
   o.hits.forEach((T,j)=>T.forEach((v,i)=>{
    const x=1.1*(j-1)+s*(i%10-5),y=s*(floor(i/10)-5);
    g.box(x,y,s*.9,s*.9,v===1?blue:v?gold:ice,v===1?.74:v?.99:.12)
   }))
   const pts=o.walk[floor(g.phase*100)].map((i,j)=>[1.1*(j-1)+s*(i%10-4.55),s*(floor(i/10)-4.55)]);
   g.path(pts,ice,.8,1.1);pts.forEach(([x,y])=>g.ring(x,y,.08,ice,1))
  },1.68)
 }
 if(['YC01-15','YC02-10','ZS03-13'].includes(key)){
  const n=o.rows.length,m=o.rows[0].length;
  return scene('Tests by row · selected columns at left, pattern frequencies at right',g=>{
   const a=floor(g.phase*m),counts=Array(o.q**o.t).fill(0);
   const step=1.32/m,dy=1.94/n;
   o.rows.forEach((row,i)=>{
    let h=0;
    for(let j=0;j<o.t;j++)h=h*o.q+Number(row[(j+a)%m]);
    counts[h]++;
    for(let j=0;j<m;j++)g.box(-1.46+j*step,i*dy-.97,step*.92,dy*.83,tint(+row[j]),(j-a+m)%m<o.t?1:.25)
   });
   const w=ceil(sqrt(counts.length)),s=1.29/w,z=max(...counts);
   counts.forEach((v,i)=>g.box(.12+(i%w)*s,(floor(i/w)-w/2)*s,s*.86,s*.86,v===1?gold:aqua,.42+.58*v/z))
  },1.52)
 }
 if(key==='YC04-78')return cloud('Morse cluster · links at 90–110% of equilibrium separation',o.points,o.edges,o.points.map(()=>peach));
 if(key==='YC03-743'||key==='YC06-31'){
  const cap=key==='YC06-31',P=o.points,loops=[];
  function cross([a,b,c],[x,y,z]){return [b*z-c*y,c*x-a*z,a*y-b*x]}
  if(cap)for(const p of P){
   const u=norm(cross(p,abs(p[2])>.9?[0,1,0]:[0,0,1])),v=cross(p,u),r=sqrt(max(0,1-o.h**2));
   loops.push(seq(37,j=>p.map((x,i)=>o.h*x+r*(cos(tau*j/36)*u[i]+sin(tau*j/36)*v[i]))))
  }
  return scene(cap?'Equal caps at the covering radius · front-facing arcs':'743 repelling charges · front hemisphere',g=>{
   const a=.29*g.t,rot=([x,y,z])=>[cos(a)*x+sin(a)*z,y,z*cos(a)-x*sin(a)];
   g.ring(0,0,1,blue,.65);
   for(const L of loops){
    const R=L.map(rot);
    for(let j=1;j<R.length;j++)if(R[j-1][2]+R[j][2]>0)g.line(R[j-1],R[j],aqua,.66,.83)
   }
   P.forEach((p,i)=>{
    const [x,y,z]=rot(p);
    if(z>=0)g.dot(x,y,cap?gold:ice,cap?2.6:1.24,i/P.length,.48+.5*z)
   })
  })
 }
 return null
}

function viewD(task,o){
 const f=task.f;
 const loop=(n)=>seq(n,i=>[cos(tau*i/n-PI/2),sin(tau*i/n-PI/2)]);
 if(f==='YD01')return scene('The disks use the verified separation. Gold follows the rows of centers.',g=>{
  g.border(-1,-1,2,2);o.p.forEach(([x,y],i)=>{const hit=abs(y+1-2*g.phase)<.18;
   g.ring(x,y,o.r,hit?gold:blue,hit?1:.88);g.dot(x,y,hit?gold:aqua,1.3,i/o.p.length);
  })
 });
 if(f==='DT13')return scene('A moving window through the word. Gold marks a full permutation of seven symbols.',g=>{
  const n=o.word.length,offset=floor((n-120)*g.phase),a=o.word.slice(offset,offset+120);
  for(let j=0;j<120;j++){
   let x=-1.02+(j%15)*.145,y=-.84+floor(j/15)*.24;
   g.box(x-.057,y-.09,.114,.18,tint(+a[j]-1),.94);
   if(new Set(o.word.slice(offset+j,offset+j+7)).size===7)g.line([x-.053,y+.111],[x+.053,y+.111],gold,.95,1.5)
  }
 });
 if(f==='DG10'){
  const p=fit(o.points);
  return scene('A crossing in the point set · magnified at right',g=>{
   const [u,v,w,z]=o.c[floor(g.t*1.65)%o.c.length],ids=[u,v,w,z];
   const whole=p.map(([x,y])=>[x*.69-.86,y*.69]);
   const zoom=fit(ids.map(j=>o.points[j])).map(([x,y])=>[x*.72+.86,y*.72]);
   dotPlot(g,whole,[],1.55);
   g.border(.1,-.76,1.52,1.52,blue);
   for(const q of [ids.map(j=>whole[j]),zoom]){
    for(const [a,b,c] of [[0,1,gold],[2,3,aqua]]){
     g.line(q[a],q[b],c,1,1.9);
     for(const j of [a,b])g.dot(...q[j],c,2.7,j/4);
    }
   }
  },1.67)
 }
 if(f==='DG12')return scene('Occupied grid cells. The wave scans the 75 columns.',g=>{
  g.border(-1,-1,2,2);const x=g.phase*2-1;g.line([x,-1],[x,1],blue,.52);
  o.points.forEach(([a,b])=>g.dot(a/37-1,b/37-1,abs(a/74-g.phase)<.065?gold:ice,1.45,a/74))
 });
 if(f==='PR02')return scene('All 2,048 hat patterns · wins in blue, losses in coral',g=>{
  o.win.forEach((v,j)=>{let u=(j%64)/64;g.box(-1.28+u*2.56,-.64+.04*floor(j/64),.035,.035,v?blue:peach,abs(u-g.phase)<.045?1:v?.48:.96)})
 },1.29);
 if(f==='EG10'||f==='GX10'){
  let p=loop(f==='EG10'?27:32);
  return scene(f==='EG10'?'Triples through a highlighted vertex':'An induced four-vertex path in the graph',g=>{
    if(f==='EG10'){
     let h=floor(g.t*2)%27;
     p=seq(27,j=>j===h?[0,0]:[cos(tau*((j-h+26)%27)/26),sin(tau*((j-h+26)%27)/26)]);

     for(const e of o.edges)if(e.includes(h)){
      const [a,b]=e.filter(j=>j!==h);g.line(p[a],p[b],blue,.39);g.line(p[h],p[b],aqua,.12)
     }
     dotPlot(g,p);g.dot(...p[h],gold,4)
    }else{
     o.edges.forEach(([a,b])=>g.line(p[a],p[b],blue,.19,.75));dotPlot(g,p);
     if(o.paths.length){let a=o.paths[floor(o.paths.length*g.phase)];g.path(a.map(j=>p[j]),gold,1,2);a.forEach(j=>g.dot(...p[j],gold,3))}
    }
  })
 }
 if(f==='CS01')return scene('Earned reward in 40 consecutive groups · gaps in coral',g=>{
   const n=o.v.length,cap=max(...o.potential);
   for(let j=0;j<n;j++){const x=-1.14+2.28*j/n,h=o.v[j]*1.6/cap,m=o.potential[j]*1.6/cap;
    g.box(x,.82-m,.046,m,peach,.8);g.box(x,.82-h,.046,h,j===floor(g.phase*n)?gold:aqua,.95)
   }
   const h=floor(g.phase*n);g.line([-1.12+2.28*h/n,-.94],[-1.12+2.28*h/n,.91],ice,.9)
 },1.18);
 if(f==='OR11')return scene('Each column of ten dots shows ten assignments. Color marks the selected agent.',g=>{
   o.agent.forEach((a,j)=>{const h=abs(a/20-g.phase)<.046;g.dot((floor(j/10)-9.5)*.119,(j%10-4.5)*.19,h?ice:tint(a),h?3.7:2.5,a/20)})
 },1.22);
 if(f==='OR12'||f==='EC01')return scene(f==='OR12'?'Selected mining blocks per period · relative to the busiest period':'Harvest volumes for six periods · relative to the largest volume',g=>{
  const n=o.v.length,scale=max(...o.v,1);g.line([-1,.85],[1,.85],ice);
  o.v.forEach((v,j)=>{const x=-1+2*(j+.5)/n,h=1.6*v/scale;g.box(x-.62/n,.85-h,1.24/n,h,j===floor(n*g.phase)?gold:j%2?aqua:blue,.92);g.dot(x,.85-h,ice,2.2,j/n)})
 });
 if(f==='EG08')return scene('Occupied entries · a pair of rows highlights their common ones',g=>{
  const j=floor(28*g.phase),l=(j+1)%28;
  o.matrix.forEach((r,i)=>r.forEach((b,q)=>{if(b)g.box(q/14-1,i/14-1,.062,.062,i===j||i===l?o.matrix[j][q]&&o.matrix[l][q]?gold:aqua:blue,.97)}))
 });
 return null;
}

function local10(task,o){
 const f=task.f;
 if(f==='GX08'){
  const m=o.schedules.length,rounds=o.schedules[0],seen=[0],level=Array(m).fill(0),p=[];
  p[0]=[-1.39,0];
  rounds.forEach((calls,i)=>{calls.forEach(([a,b],j)=>{level[b]=i+1;seen.push(b);p[b]=[-1.39+2.78*(i+1)/rounds.length,2*((j+.5)/calls.length-.5)]})});
  return scene('Six-round broadcast from vertex zero · columns show when each vertex first hears',g=>{
   const active=1+floor(g.phase*rounds.length);
   rounds.forEach((calls,i)=>calls.forEach(([a,b])=>g.line(p[a],p[b],i+1===active?gold:blue,i+1<=active?.83:.22,1.22)));
   seen.forEach(j=>g.dot(...p[j],level[j]===active?gold:level[j]<=active?ice:blue,2.5,level[j]/7))
  },1.55)
 }
 if(f==='DG31')return cloud('Rotating cube · colors distinguish the eight original z layers',o.points,[],o.points.map(p=>tint(p[2])));
 if(f==='EG22'){
  // Center column is an independent set because a triangle is forbidden.
  const n=o.rows.length;
  const slices=seq(n,i=>{
   const near=[],far=[];
   for(let j=0;j<n;j++)if(j!==i)(+o.rows[i][j]?near:far).push(j);
   const points=[];points[i]=[-1.22,0];
   for(const [rows,x] of [[near,-.42],[far,.7]]){
    const cols=max(1,Math.ceil(rows.length/15)),height=Math.ceil(rows.length/cols);
    rows.forEach((v,k)=>{points[v]=[x+.26*(floor(k/height)-(cols-1)/2),1.92*((k%height)/max(1,height-1)-.5)]});
   }
   return {points,near,far};
  });
  return scene('Triangle-free graph · the gold vertex has no edges between its turquoise neighbors',g=>{
   const i=floor(g.t*1.5)%n,{points,near,far}=slices[i];
   for(const a of near){
    g.line(points[i],points[a],gold,.9,1.2);
    for(const b of far)if(+o.rows[a][b])g.line(points[a],points[b],blue,.23,.7);
   }
   for(const b of far)g.dot(...points[b],ice,1.65,b/n);
   for(const a of near)g.dot(...points[a],aqua,2.65,a/n);
   g.dot(...points[i],gold,4.2);
  },1.36);
 }
 if(f==='GO08'){
  const xy=[[1,0],[0,1],[1,1],[1,-1]],dots=[];
  [0,1,2,3,4,5,6,7,8,9].forEach(i=>{for(let j=0;j<10;j++)if(((i===3||i===6)&&(j<=3||j>=6))||((j===3||j===6)&&(i<=3||i>=6))||((i===0||i===9)&&j>=3&&j<=6)||((j===0||j===9)&&i>=3&&i<=6))dots.push([i,j])});
  const strips=o.moves.map(([x,y,d])=>seq(5,j=>[x+j*xy[d][0],y+j*xy[d][1]]));
  const pts=fit([...dots,...strips.flat()]);
  return scene('5T · follow the submitted moves from the 36 starting dots',g=>{
   const count=min(strips.length,1+floor(g.phase*strips.length*1.22));
   for(let i=0;i<count;i++){const at=dots.length+5*i;g.line(pts[at],pts[at+4],i===count-1?gold:blue,i===count-1?1:.52,i===count-1?2:1)}
   for(let j=0;j<dots.length+5*count;j++)g.dot(...pts[j],j<dots.length?aqua:j>=dots.length+5*(count-1)?gold:ice,1.6);
  });
 }
 if(f==='ZS01'){
  const pos=i=>1.92*(i/23-.5);
  return scene('Sorting network · gold marks one simultaneous layer',g=>{
   for(let j=0;j<24;j++)g.line([-1.5,pos(j)],[1.5,pos(j)],blue,.33);
   o.layers.forEach((v,i)=>v.forEach(([a,b],j)=>{
    const x=3*((i+.17+.66*(j+.5)/v.length)/o.layers.length-.5),lit=i===floor(g.phase*o.layers.length);
    g.line([x,pos(a)],[x,pos(b)],lit?gold:blue,lit?1:.47,lit?1.4:.7);
    for(const h of [a,b])g.dot(x,pos(h),lit?gold:ice,lit?1.8:1.04,i/o.layers.length)
   }))
  },1.55)
 }
 if(f==='ZS02'){
  const dis=2/9;
  return scene('Each dot marks an indispensable clue · matching digits share a color',g=>{
   for(let j=0;j<=9;j++){const x=-1+j*dis;for(let i of [0,1])g.line(i?[x,-1]:[-1,x],i?[x,1]:[1,x],blue,j%3?.32:.85,j%3?.6:1.3)}
   o.cells.forEach((n,j)=>{if(n)g.dot(-1+(j%9+.5)*dis,-1+(floor(j/9)+.5)*dis,n===floor(g.phase*9)+1?gold:tint(n-1),5,(n-1)/9)})
  })
 }
 if(f==='ZO03'){
  const boxes=o.corners.map(([r,c],i)=>[c/31-1,r/31-1,o.size[i][1]/31,o.size[i][0]/31]);
  const mid=boxes.map(([x,y,w,h])=>[x+w/2,y+h/2]);
  return scene('Rectangle contacts and dependencies · highlights follow the graph',g=>{
   const hot=floor(g.phase*boxes.length);
   boxes.forEach(([x,y,w,h],i)=>{g.box(x,y,w,h,i===hot?gold:tint(i),i===hot?.95:.48);g.border(x,y,w,h,ice)});
   for(let [a,b] of o.edges)g.line(mid[a],mid[b],a===hot||b===hot?gold:ice,a===hot||b===hot?1:.18);
  })
 }
 if(f==='ZO01'){
  const s=2/45;
  return scene('One square per requirement · brightness tracks coverage multiplicity',g=>{
   o.hits.forEach((v,i)=>g.box(i%45*s-1,floor(i/45)*s-1,s*.86,s*.86,abs(i%45/45-g.phase)<.03?gold:v>1?aqua:blue,min(.98,.5+v*.12)))
  })
 }
 if(f==='ZO02'){
  const a=o.trips.slice().sort((a,b)=>a.length-b.length),d=2/a.length;
  const h=1.9/max(...a.map(x=>x.length));
  return scene('One column per selected service plan · one cell per passenger request',g=>{
   a.forEach((p,i)=>p.forEach((id,j)=>g.box(-1+i*d,.94-(j+1)*h,.9*d,.95*h,abs(i/a.length-g.phase)<.028?gold:tint(id),.85)))
  })
 }
 if(f==='ZO04'){
  const levels=o.levels,m=levels.length,step=2/(m+1);
  return scene('Routes through vertex zero · columns are topological layers after removing the hub',g=>{
   const a=floor(g.phase*m);
   levels.forEach((n,i)=>{const y=1.72*Math.sqrt(n/max(...levels));g.line([(i+1)*step-1,y/2],[(i+1)*step-1,-y/2],a===i?gold:blue,.87,min(5,step*65))});
   for(let j of o.start)g.dot((j+1)*step-1,-.96,aqua,1.75,j/m);
   for(let j of o.end)g.dot((j+1)*step-1,.96,peach,1.75,j/m)
  })
 }
 if(f==='GX30'){
  const {steps,order}=o;let level=Array(order).fill(-1),q=[0];level[0]=0;
  for(const j of q)for(let s of steps)for(let v of [(j+s)%order,(j-s+order)%order])if(level[v]<0){level[v]=level[j]+1;q.push(v)}
  return scene('Three-hop coverage · every point is one residue, grouped by distance',g=>{
   const v=floor(g.phase*3)+1;
   level.forEach((a,j)=>{const b=j*tau/order;g.dot(a*cos(b)/3,a*sin(b)/3,a===v?gold:tint(a),a===1?2:1.25,j/order)})
  })
 }
 if(f==='DS30'||f==='DS15'){
  const a=f==='DS30'?o.edges.map(e=>seq(16,i=>+e.includes(i))):o.array;
  const s=2/a.length;
  return scene(f==='DS30'?'Incidence view · five highlighted vertices in each row':'Each row is a test · blue and white represent the two settings',g=>{
   a.forEach((v,j)=>v.forEach((b,i)=>g.box(i/8-1,s*j-1,.111,s*.87,abs(j/a.length-g.phase)<.012&&b?gold:b?ice:blue,b?.9:.16)))
  })
 }
 if(f==='ZD01'){
  const a=[o.left,o.right].map(b=>b.map(Number).sort((x,y)=>y-x)),scale=max(...a.flat());
  return scene('Equal eleventh-power sums · mirrored bars show the bases before exponentiation',g=>{
   g.line([-1,0],[1,0],ice,.53);
   a.forEach((v,j)=>v.forEach((n,i)=>{const h=n/scale*.93;g.box(i*2/v.length-1,j?0:-h,1.86/v.length,h,i===floor(v.length*g.phase)?gold:j?aqua:blue,.88)}))
  })
 }
 if(f==='AC16'||f==='ZD02'){
  const a=o.colors,N=max(...a)+1;
  return scene(f==='AC16'?'Sum-free coloring · each column corresponds to an integer':'Twelve Sidon sets · horizontal marks in each row have distinct positive differences',g=>{
   for(let i=0;i<N;i++)g.line([-1.28,2*(i+.5)/N-1],[1.28,2*(i+.5)/N-1],blue,.24);
   a.forEach((v,i)=>{const x=(i/a.length-.5)*2.56,y=2*(v+.5)/N-1;g.line([x,y-.56/N],[x,y+.56/N],v===floor(g.phase*N)?gold:tint(v),.93,f==='AC16'?1.1:1.8)})
  },1.32)
 }
}

function local8(task,o){
 const f=task.f;
 if(f==='DG18'){
  const m=new Map;
  for(const w of o.points){
   const a=w.split('0').length-1,c=w.split('2').length-1;
   const k=11*a+c; m.set(k,(m.get(k)||0)+1)
  }
  return scene('Ten-coordinate layers · bubble area follows population',g=>{
   for(let i=0;i<=10;i++)for(let j=0;j<=10-i;j++){
    const n=m.get(i*11+j)||0, x=(j-i)*.106,y=(i+j)*.18-.9;
    if(!n)g.dot(x,y,blue,1,0,.37);
    else g.dot(x,y,n<=12?gold:ice,Math.max(2.2,Math.sqrt(n)*.19),(10-i-j)/11);
   }
  })
 }
 if(f==='DX32'){
  const a=o.stages,all=a.flat(),[x0,x1]=extent(all.map(p=>p[0])),[y0,y1]=extent(all.map(p=>p[1])),s=2/Math.max(x1-x0+2,y1-y0+2);
  return scene('Life · six verified updates shift the pattern up one cell',g=>{
   const i=floor(g.phase*7)%7;
   for(const [x,y] of a[i])g.box((x-(x0+x1+1)/2)*s,(y-(y0+y1+1)/2)*s,.92*s,.92*s,i===6?gold:ice,.95)
  })
 }
 if(f==='OR36'){
  const w=o.finish,span=max(...w,20000),v=w.map((y,i)=>[(i/799)*2.2-1.1,.9-1.8*y/span]);
  return scene('Completion times · gold marks the common due date',g=>{
   const y=.9-18000/span;g.line([-1.1,y],[1.1,y],gold,.9,1.5);g.path(v,ice,.9,2);
   g.dot(...v[floor(g.phase*v.length)%v.length],gold,3)
  })
 }
 return null;
}
const currentViews = {
 'AC06-212': viewD,
 'AC16-6': local10,
 'AC30-12': viewC,
 'CD06-11': viewB,
 'CS01-25124': viewD,
 'CT24-12': viewB,
 'DG10-69': viewD,
 'DG12-75': viewD,
 'DG18-10': local8,
 'DG31-8': local10,
 'DS15-16': local10,
 'DS30-16': local10,
 'DT13-7': viewD,
 'DX30-11': viewC,
 'DX31-10': viewC,
 'DX32-6': local8,
 'EC01-6': viewD,
 'EE08-128': viewC,
 'EG08-28': viewD,
 'EG10-27': viewD,
 'EG22-312': local10,
 'EG23-336': viewB,
 'GO08-51': local10,
 'GX08-37': local10,
 'GX10-32': viewD,
 'GX30-16': local10,
 'OR12-11': viewD,
 'OR36-800': local8,
 'PR02-11': viewD,
 'YA01-30': viewA,
 'YA02-256': viewA,
 'YA03-100000': viewA,
 'YA04-60': viewA,
 'YA06-1000': viewA,
 'YA08-18': viewA,
 'YA09-40': viewA,
 'YB01-453': viewB,
 'YB02-11': viewB,
 'YB02-7': viewB,
 'YB03-75': viewB,
 'YB04-1056': viewB,
 'YB05-9': viewB,
 'YB06-11': viewB,
 'YC02-10': viewC,
 'YC03-743': viewC,
 'YC04-78': viewC,
 'YC05-10': viewC,
 'YC06-31': viewC,
 'YC07-28': viewC,
 'YD01-92': viewD,
 'ZD01-11': local10,
 'ZD02-12': local10,
 'ZO01-2000': local10,
 'ZO02-551': local10,
 'ZO03-31': local10,
 'ZO04-358': local10,
 'ZS01-24': local10,
 'ZS02-9': local10,
 'ZS03-13': viewC,
};
function routes400(task,o){
 const id=task.id;
 if(id==='XA02-33'){
  const d=2/Math.max(...o.boxes.map(([x,y,a,b])=>max(x+a,y+b)));
  return scene('Packed circuit blocks · gold follows one block',g=>{
   o.boxes.forEach(([x,y,a,b],j)=>g.box(-1+x*d,-1+y*d,a*d-.005,b*d-.005,j===floor(g.phase*33)?gold:tint(j),.85));
   g.border(-1,-1,2,2,ice)
  })
 }
 if(id==='XA03-200')return scene('One column per job · gold tracks a single agent',g=>{
  o.agents.forEach((v,j)=>g.box(-1.6+j*.016,-1+v*.1,.015,.091,v===floor(20*g.phase)?gold:tint(v),.92))
 },1.68)
 if(/^XA0[4-9]-/.test(id))return scene('Routes by vehicle · white squares are depots',g=>{
  const p=o.points;const x=floor(g.phase*o.routes.length);
  p.forEach(([a,b],j)=>{if(j>=o.depots)g.dot(a,b,blue,1.14)});
  function path(r,c,v,w){for(let j=1;j<r.length;j++)g.line(p[r[j-1]],p[r[j]],c,v,w)}
  o.routes.forEach((r,j)=>path(r,tint(j),.58,1));
  if(o.routes.length){
   const r=o.routes[x];path(r,gold,.98,2.3);
   const q=p[r[floor(g.phase*r.length)]];g.dot(...q,ice,3,g.phase)
  }else{
   const q=p[floor(g.phase*p.length)];g.ring(...q,.08,gold,.9)
  }
  p.slice(0,o.depots).forEach(([a,b])=>g.box(a-.022,b-.022,.044,.044,ice,.98))
 },1.61)
 if(id==='XA10-100')return scene('Share of inventory used · one bar per product',g=>{
  o.levels.forEach((v,j)=>{g.box(-1.55+.1*j,-1,.08,2,blue,.23);g.box(-1.55+.1*j,1-2*v,.08,2*v,j===floor(31*g.phase)?gold:tint(j),.9)})
 },1.63)
 if(id==='XA11-548'){
  const a=o.throughput,b=o.load,s=max(...a)||1;
  return scene('Account turnover above · fraction of each resource used below',g=>{
   const draw=(v,y,d)=>v.forEach((h,i)=>{
    const x=-1.5+3*i/v.length,u=d<0?sqrt(h/s):h;
    g.line([x,y],[x,y+d*u],abs(i/v.length-g.phase)<.045?gold:d<0?aqua:blue,.85,.94)
   });
   draw(a,-.04,-.94);draw(b,.04,.94);
   g.line([-1.5,0],[1.5,0],ice,.6);
   const x=3*g.phase-1.5;g.line([x,-.99],[x,.99],gold,.67)
  },1.5)
 }
 if(/^XA1[23]-/.test(id))return scene('Columns follow the event list · vertical position gives clock phase',g=>{
  const y=j=>-1+2*(j+.5)/o.period;
  const h=floor(g.phase*o.period);
  for(let j=0;j<o.period;j++)g.line([-1.54,y(j)],[1.54,y(j)],h===j?gold:blue,h===j?.72:.21,.65);
  o.times.forEach((v,j)=>g.dot(-1.54+3.08*j/o.times.length,y(v),h===v?gold:tint(v),h===v?2.25:1.15));
 },1.63)
 if(id==='XA14-1024')return scene('Integer levels · 32 columns in input order',g=>{
  o.levels.forEach((x,j)=>g.box((j%32-16)/16,(floor(j/32)-16)/16,.061,.061,floor(32*g.phase)===j%32?gold:aqua,.08+.92*x/255))
 })
 if(id==='XA17-100')return scene('Machines by row · job sequence from left to right',g=>{
  const d=3/o.makespan;
  for(const [a,h,v,j]of o.bars)g.box(-1.5+a*d,-1+h*.1,v*d,.085,j===floor(100*g.phase)?gold:tint(j),.85)
 },1.6)
 if(id==='XA18-35')return scene('Local time across jobs · color by day',g=>{
  for(const [j,[a,d,c]] of o.bars.entries())g.box(-1.5+a*.005,-1+j/17.5,d*.005,.05,c===floor(g.phase*8)?gold:tint(c),.86)
 },1.6)
 return null;
}

function finite400(task,o){
 const f=task.id.split('-')[0];
 if(f==='XB01')return scene('Point pairs grouped by length · shortest through longest',g=>{
   for(const [a,b] of o.layers[floor(g.phase*o.layers.length)])g.line(o.points[a],o.points[b],aqua,.75,1.7);
   o.points.forEach(([x,y],i)=>g.dot(x,y,gold,3,i/o.points.length))
 });
 if(f==='XB02'){
   const h=2/Math.ceil(o.centers.length/4);
   return scene('Thirteen bits per center · gold marks the current selection',g=>{
    o.centers.forEach((m,i)=>{
     const x=-1.48+.75*(i%4),y=-1+h*floor(i/4);
     for(let j=0;j<13;j++)g.box(x+j*.052,y,.047,h*.85,m>>j&1?floor(g.phase*o.centers.length)===i?gold:aqua:blue,m>>j&1?.9:.24)
    })
   },1.53)
 }
 if(f==='XB03'||f==='XB04'||f==='XB18'){
   const n=Number(task.id.split('-')[1]),points=seq(n,i=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)]);
   return scene('One vertex and its neighbors · all remaining edges are dimmed',g=>{
    const h=floor(g.phase*n),hot=new Set();
    o.edges.forEach(([a,b])=>{
     const on=a===h||b===h;
     if(on){hot.add(a);hot.add(b)}
     g.line(points[a],points[b],on?aqua:blue,on?.95:.22,on?1.4:.7)
    });
    points.forEach((p,i)=>g.dot(...p,i===h?gold:hot.has(i)?aqua:ice,i===h?4:2,i/n))
   })
 }
 if(f==='XB17'||f==='XB05'||f==='XB10'||f==='XB11'){
   const d=o.marks,stamps=f==='XB11',ruler=f==='XB05'||f==='XB17',n=d.length;
   return scene(ruler?'Marks · a gold segment spans each chosen pair':stamps?'Denominations · group boundaries show gaps in the scale':'Forty-seven values · the two highlighted inputs contribute a sum and a product',g=>{
    const x=v=>2.7*v-1.35,i=floor(g.phase*(n-1)),j=(i+1+floor(g.phase*(n-1)))%n;
    g.line([x(0),0],[x(1),0],ice,.5,1);
    d.forEach((v,t)=>{let hot=t===i||t===j;g.line([x(v),-.37],[x(v),hot?.48:.25],hot?gold:aqua,hot?1:.72,hot?2.5:1.2)});
    g.line([x(d[i]),.48],[x(d[j]),.48],gold,.85,2)
   },1.43)
 }
 if(f==='XB06'||f==='XB07'){
   const poly=f==='XB06',a=o.rects,u=2/o.height;
   return scene(poly?'One color highlighted · every other color must touch it':'Each rectangle has a distinct shape · gold follows the area ranking',g=>{
    const h=floor(g.phase*(poly?25:a.length));
    a.forEach(([x,y,w,z,v],i)=>{
     const hot=poly?h===v:h===i;
     g.box(x*u-1,y*u-1,u*w*.97,u*z*.97,hot?gold:'hsl('+((v*137.5)%360)+',58%,65%)',hot?1:.69);
     if(hot)g.border(x*u-1,y*u-1,u*w,u*z,ice)
    })
   })
 }
 if(f==='XB08'||f==='XB09'){
   const ap=f==='XB08',n=ap?65:23;
   return scene(ap?'Hexagonal board · highlighted points share a row':'Cell labels · one label class in gold',g=>{
    for(const [x,y,v]of o.nodes){
     const hot=ap?floor(g.phase*129)-64===y:floor(g.phase*7)+1===v;
     g.dot((x+.5*y)/n,Math.sqrt(3)*.5*y/n,hot?gold:ap?aqua:tint(v),hot?2.4:ap?1.4:1.9,.5,hot?1:.7)
    }
   })
 }
 if(f==='XB12'){
   return scene('First forty reversals · gold shows how many cards will flip',g=>{
    const a=o.steps[floor(g.phase*o.steps.length)];
    a.forEach((t,i)=>g.box(-1.28+i*.063,.9-1.8*t/41,.052,1.8*t/41,i<a[0]?gold:aqua,.89))
   },1.35)
 }
 if(f==='XB13'){
   return scene('Signed powers · bar lengths relative to the largest absolute term',g=>{
    g.line([0,-1],[0,1],ice,.73);
    o.fractions.forEach((v,i)=>g.box(Math.min(0,v),i/5.5-.97,Math.abs(v),.14,v<0?peach:aqua,floor(g.phase*11)===i?1:.67))
   })
 }
 if(f==='XB14'){
   const a=o.ops,n=a.length+1,p=j=>[Math.cos(2*Math.PI*j/n),Math.sin(2*Math.PI*j/n)];
   return scene('Operand links · blue adds, coral subtracts, gold multiplies',g=>{
    const h=floor(g.phase*(n-1));
    a.forEach(([f,i,j],t)=>{
     for(const r of [i,j])g.line(p(r),p(t+1),[blue,peach,gold][f],t===h?1:.26,t===h?2:1)
    });for(let i=0;i<n;i++)g.dot(...p(i),i===h+1?gold:ice,2,i/n)
   })
 }
 if(f==='XB15'){
   const p=o.points;
   return scene('Smallest enclosing disk · all 325 pair distances differ',g=>{
    const circle=i=>[Math.cos(i*Math.PI/64),Math.sin(i*Math.PI/64)];
    for(let i=0;i<128;i++)g.line(circle(i),circle(i+1),ice,.45);
    const h=floor(g.phase*p.length);
    for(const q of p)g.line(p[h],q,aqua,.41);
    p.forEach(([x,y],i)=>g.dot(x,y,h===i?gold:ice,h===i?4:2.6,i/p.length))
   })
 }
 if(f==='XB16'){
   const p=o.points;
   return scene('All slopes · selected pairs cover every unoccupied site',g=>{
    const [x,y]=p[floor(g.phase*p.length)];
    for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
     const on=p.some(([u,v])=>(u!==x||v!==y)&&(u-x)*(j-y)===(v-y)*(i-x));
     g.dot(i/10-1,j/10-1,on?aqua:ice,on?1.75:1,0,on?.94:.24)
    }
    for(const [u,v]of p)g.dot(u/10-1,v/10-1,u===x&&v===y?gold:peach,3,.5)
   })
 }
 if(f==='XB19'){
    const a=o.words,n=a[0].length;
    return scene('Sample words · gold marks one coordinate across the sample',g=>{
     const h=floor(g.phase*n);
     for(let i=0;i<a.length;i++)for(let j=0;j<n;j++){
       g.box(2.6*j/n-1.3,i*.1-1,2.46/n,.085,j===h?gold:[ice,blue,aqua,peach][+a[i][j]],j===h?.32+.2*(+a[i][j]):.8)
     }
    },1.38)
 }
 return null
}

function space400(task,o){
 const f=task.id.split('-')[0];
 if(['XC07','XC08','XC09','XC10','XC11'].includes(f))
  return cloud('Free cluster · links up to 1.18 × shortest separation',o.points,o.edges,o.points.map(()=>peach));
 if(['XC01','XC02','XC16'].includes(f)){
  const h=f==='XC02';
  return scene(h?'Four-ball · rotating 2D projection, fourth coordinate in color':'Balls · projected centers and front outlines',g=>{
   const a=g.t*.37,b=g.t*.21,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
   g.ring(0,0,1,blue,.82);
   o.disks.map(row=>{
    const [x,y,z,w]=row,t=h?w:0;
    return [ca*x+sa*z,cb*y+sb*t,ca*z-sa*x,cb*t-sb*y,row.at(-1)];
   }).sort((a,b)=>a[2]-b[2]).forEach(([x,y,z,t,r])=>{
    const color=h?(t>0?gold:blue):(z>0?aqua:blue);
    g.ring(x,y,r,color,.38+.36*z);g.dot(x,y,color,1.7,z);
   });
  })
 }
 if(['XC03','XC04','XC05','XC06'].includes(f)){
  const semi=f==='XC03',tri=f==='XC04';
  const outline=semi?seq(91,j=>[cos(j*PI/90),sin(j*PI/90)-.5]):tri?[[-1,-1],[-1,1],[1,-1]]:[[-1,-1],[1,-1],[1,1],[-1,1]];
  return scene('Disks · actual relative sizes and boundary',g=>{
   outline.forEach(([x,y],i)=>g.line([x,y],outline[(i+1)%outline.length],ice,.72,1));
   o.disks.forEach(([x,y,r],j)=>{
    const k=semi?1:2,c=j===floor(o.disks.length*g.phase)?gold:j%3?aqua:blue;
    g.ring(k*x-(tri?1:0),k*y-(tri?1:semi?.5:0),k*r,c,.93);
   })
  },semi?2:1)
 }
 if(f==='XC12'){
  const cutoff=max(...o.links.map(l=>l[2]))-.0002;
  return cloud('Tammes code · nearest arcs shown as chords',o.points,o.links.filter(p=>p[2]>=cutoff).map(([a,b])=>[a,b,gold]),o.points.map(()=>aqua),true)
 }
 if(['XC13','XC14','XC15'].includes(f)){
  const n=o.points.length,peak=max(...o.links.map(a=>a[2])),step=2/n;
  return scene(f==='XC13'?'Signed inner products · closest pairs in gold':'Absolute Gram matrix · largest coherence in gold',g=>{
   for(const [a,b,v] of o.links)for(const [i,j]of [[a,b],[b,a]]){
    const x=step*(i+.5)-1,y=step*(j+.5)-1;
    g.dot(x,y,v>=peak-1e-6?gold:v<0?peach:blue,62/n,i/n,.15+.85*abs(v));
   }
  })
 }
 if(f==='XC17')return scene('Reciprocal areas · largest disk first',g=>{
  g.ring(0,0,1,ice,.75);
  o.disks.forEach(([x,y,r],j)=>g.ring(x,y,r,j===floor(o.disks.length*g.phase)?gold:j%2?aqua:blue,.91));
 })
 if(f==='XC18'){
  const [l,r]=extent(o.points.map(x=>x[0])),[b,t]=extent(o.points.map(x=>x[1])),h=t-b+1,w=r-l+1,a=max(w,h),k=2/a;
  return scene('Free rectangle · unit diameter',g=>{
   const A=[[-w/a,-h/a],[w/a,-h/a],[w/a,h/a],[-w/a,h/a]];
   A.forEach((p,j)=>g.line(p,A[(j+1)%4],ice,.8,1));
   o.points.forEach(([x,y],j)=>g.ring((2*x-l-r)/a,(2*y-b-t)/a,k/2,j===floor(o.points.length*g.phase)?gold:aqua,.9));
  },min(2.1,w/h))
 }
 if(f==='XC19'){
  const m=max(...o.nodes.map(x=>x[2]));
  return scene('Interior quadrature · area scales with weight',g=>{
   const A=[[-1,-1],[1,-1],[-1,1]];
   A.forEach((p,j)=>g.line(p,A[(j+1)%3],ice,.75,1));
   o.nodes.forEach(([x,y,u],j)=>g.dot(2*x-1,2*y-1,u>m*.8?gold:aqua,sqrt(u/m)*4,j/o.nodes.length));
  })
 }
 if(f==='XC20'){
  const m=max(...o.nodes.map(x=>x[3]));
  return cloud('Cubature · largest weights in gold',o.nodes.map(p=>p.slice(0,3)),[],o.nodes.map(p=>p[3]>.7*m?gold:p[3]>.3*m?aqua:blue));
 }
 if(['XC21','XC22'].includes(f)){
  const A=fit(o.vertices),B=A.slice(1).concat([A[0]]),L=[];
  for(let i=0;i<A.length;i++)for(let j=0;j<i;j++)L.push([i,j,hypot(A[i][0]-A[j][0],A[i][1]-A[j][1])]);
  const m=max(...L.map(p=>p[2]));
  return scene('Boundary and diameters · active pairs in gold',g=>{
   for(const [i,j,x] of L)if(x>=m-1e-5)g.line(A[i],A[j],gold,.6,.9);
   A.forEach((p,i)=>{g.line(p,B[i],aqua,.86,1.35);g.dot(...p,ice,2.4,i/A.length)});
  })
 }
 if(f==='XC23'){
  const m=max(...o.freq.flat());
  return scene('Word counts by first and second symbols',g=>{
   o.freq.forEach((row,i)=>row.forEach((v,j)=>g.dot((i-5)/5.75,(j-5)/5.75,v===m?gold:blue,8*sqrt(v/m),i/11,.84)));
  })
 }
 if(f==='XC24'){
  const n=o.bars.at(-1)[0],m=max(...o.bars.map(p=>abs(p[1])));
  return scene('Signed coefficients by exponent',g=>{
   g.line([-1,0],[1,0],ice,.5,1);
   const x=2*g.phase-1;g.line([x,-.98],[x,.98],gold,.89,1.7);
   o.bars.forEach(([j,v])=>g.line([2*j/n-1,0],[2*j/n-1,.9*v/m],v>0?aqua:peach,.93,1.5));
  })
 }
 if(f==='XC25'){
  const m=max(...o.tiles),l=min(...o.tiles);
  return scene('Permutation windows · 400 consecutive blocks',g=>{
   o.tiles.forEach((v,i)=>g.dot(i%20/10-.95,floor(i/20)/10-.95,v===l?peach:v===m?gold:aqua,3.4,i/400,.25+.75*(v-l)/max(1,m-l)));
  })
 }
 return null
}


// A moving highlight selects an actual term, route, cell or time step.
// The geometry is fixed by the witness. Only Life and robot paths replay time.
function editionView(task,o){
 const f=task.f,n=Number(task.id.split('-')[1]),ins=task.instance;
 if(f.startsWith('XA'))return routes400(task,o);
 if(f.startsWith('XB')&&!['XB20','XB21','XB22','XB23'].includes(f))return finite400(task,o);
 if(f.startsWith('XC'))return space400(task,o);
 const grid=(a,w=ceil(sqrt(a.length)))=>seq(ceil(a.length/w),i=>a.slice(i*w,(i+1)*w));
 const numeric=a=>a.map(r=>Array.from(r,Number));
 const bright=(i,m,g)=>abs((i+.5)/m-g.phase)<max(.031,.5/m);
 function trace(title,rows){
  const curves=rows.map(r=>bins(r.map(Number),140)),peak=max(...curves.flat().map(abs),1e-30);
  return scene(title,g=>{
   const x=-1.42+2.84*g.phase;
   g.line([x,-.96],[x,.96],gold,.5);
   curves.forEach((row,k)=>{
    const p=row.map((v,i)=>[2.84*i/max(1,row.length-1)-1.42,.82*(1-2*v/peak)]);
    g.path(p,tint(k),.79,1.5);g.dot(...p[floor(g.phase*p.length)],ice,3);
   })
  },1.5);
 }
 function links(title,rows){
  const w=rows.length,h=rows[0].length;
  return scene(title,g=>{
   const hot=floor(g.phase*w);
   rows.forEach((r,i)=>{
    const p=r.map((v,j)=>[-1.3+2.6*j/max(1,h-1),.89-1.78*v/max(1,h-1)]);
    g.path(p,i===hot?gold:tint(i),i===hot?1:.25,i===hot?2:.75);
    if(i===hot)p.forEach(([x,y],j)=>g.dot(x,y,ice,2,j/p.length))
   })
  },1.4);
 }
 function located(title,pts,connect=false,tags=[]){
  const a=fit(pts.map(p=>p.slice(0,2).map(Number))),m=a.length;
  return scene(title,g=>{
   const h=floor(g.phase*m);
   if(connect)g.path(a,blue,.78,1);
   else if(m<=65)a.forEach((p,j)=>{if(j!==h)g.line(a[h],p,blue,.34)});
   a.forEach(([x,y],i)=>g.dot(x,y,i===h?gold:tags[i]||ice,m>150?1.5:2.8,i/m));
   g.ring(...a[h],.068,gold,.86)
  });
 }
 function tiles(title,blocks){
  const xmax=max(...blocks.map(([x,y,w])=>x+w)),ymax=max(...blocks.map(([x,y,w,h])=>y+h)),u=2/max(xmax,ymax);
  return scene(title,g=>{
   blocks.forEach(([x,y,w,h,j],i)=>{
    g.box(u*(x-xmax/2),u*(y-ymax/2),u*w*.972,u*h*.972,bright(i,blocks.length,g)?ice:tint(j??i),.83)
   })
  });
 }
 function field(title,pts){
  const x0=min(...pts.map(p=>p[0])),y0=min(...pts.map(p=>p[1]));
  return tiles(title,pts.map(([x,y,j])=>[x-x0,y-y0,1,1,j??0]))
 }
 function wiring(title,gates){
  const rows=gates.slice(0,150),ids=[...new Set(rows.flat())].sort((a,b)=>a-b);
  const y=v=>1.85*(ids.indexOf(v)/max(1,ids.length-1)-.5);
  return scene(title+(gates.length>150?' · first 150 connections':''),g=>{
   ids.forEach(v=>g.line([-1.45,y(v)],[1.45,y(v)],blue,.27,.65));
   rows.forEach(([a,b],i)=>{
    const x=-1.4+2.8*(i+.5)/rows.length,lit=bright(i,rows.length,g);
    g.line([x,y(a)],[x,y(b)],lit?gold:tint(i%3),lit?1:.65,lit?2:1);
    g.dot(x,y(a),lit?ice:blue,1.8,i/rows.length);g.ring(x,y(b),lit?.04:.026,lit?gold:ice,.93)
   })
  },1.55);
 }
 function stream(title,a){
  // Relative frequency of each symbol in sequential blocks.
  const c=[...new Set(a)].sort((x,y)=>x-y),m=min(92,a.length),blocks=seq(m,()=>Array(c.length).fill(0));
  a.forEach((x,i)=>blocks[floor(i*m/a.length)][c.indexOf(x)]++);
  return scene(title,g=>{
   blocks.forEach((b,i)=>{
    let y=.9;const sum=b.reduce((x,y)=>x+y);
    b.forEach((v,j)=>{const h=1.8*v/sum;y-=h;g.box(-1.4+i*2.8/m,y,2.56/m,h,tint(j),bright(i,m,g)?1:.69)});
   });const x=2.8*g.phase-1.4;g.line([x,-.96],[x,.96],ice,1,1.8)
  },1.5)
 }
 function life(title,start,count){
  const step=pts=>{
   const map=new Map(),set=new Set(pts.map(String));
   for(const [x,y]of pts)for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
    const k=i+','+j;if(i!==x||j!==y)map.set(k,(map.get(k)||0)+1);
   }
   return [...map].filter(([k,v])=>v===3||v===2&&set.has(k)).map(([k])=>k.split(',').map(Number))
  };
  if(f==='WC01'){
   const b=[[[1,0],[2,1],[0,2],[1,2],[2,2]]];
   for(let j=1;j<4;j++)b.push(step(b[j-1]));
   start=o.gliders.flatMap(([x,y,u,v,j])=>b[j].map(([a,c])=>[x+u*a,y+v*c]));
  }
  if(start.length>1100)return field('Initial cells',start);
  const states=[start];
  for(let i=1;i<=count&&states[i-1].length<1400;i++)states.push(step(states[i-1]));
  const all=states.flat(),[l,r]=extent(all.map(p=>p[0])),[b,t]=extent(all.map(p=>p[1])),d=2/max(r-l+1,t-b+1);
  return scene(title,g=>{
   const h=floor(g.phase*states.length);
   for(let j=max(0,h-2);j<=h;j++)for(const [x,y]of states[j]){
    if(d*g.r<1.5&&states[j].length<130)g.dot((x-(l+r)/2)*d,(y-(t+b)/2)*d,j===h?ice:blue,1.37,0,j===h?.96:.17);
    else g.box((x-(l+r+1)/2)*d,(y-(t+b+1)/2)*d,.95*d,.95*d,j===h?ice:blue,j===h?.96:.18)
   };
  })
 }
 switch(f){
 case 'WA01':return links('Preference lists · first side',o.left);
 case 'WA02':return stream('Ranking rules by triple',o.rules);
 case 'WA03':return matrix('Payoff tables · both players',o.A.map((r,i)=>r.concat(o.B[i])));
 case 'WA04':return matrix('Payoff differences',o.table||o.d0.concat(o.d1));
 case 'WA05':case 'WA06':case 'WA48':{
  const board=o.rows||o.grid,alphabet=[...new Set(board.join(''))];
  return matrix(f==='WA48'?'Letters on the board':'Occupied squares by piece',board.map(r=>Array.from(r,x=>x==='.'?0:alphabet.indexOf(x)+1)),f==='WA48')
 }
 case 'WA08':case 'WA09':case 'WA13':case 'WA29':case 'WA33':case 'WC07':case 'XD11':
  return field(({WA08:'Cell survival labels',WA09:'Congruent tile copies',WA13:'Occupied cells',WA29:'Adjacency pattern',WA33:'Tile orientations and seams',WC07:'Prescribed entries',XD11:'One periodic cell'})[f],o.cells);
 case 'WA12':return matrix('Replacement pairs · input and output',o.rules.map(([a,b])=>Array.from(a+' '+b,c=>c==='a'?1:c==='b'?-1:c==='c'?2:0)));
 case 'WA14':case 'WB30':case 'WB34':case 'WB36':return matrix('Design rows · factor levels',numeric(o.rows),f==='WB36'||f==='WA14');
 case 'WA15':return trace('Valuation profiles',o.rows);
 case 'WA16':return matrix('Entries by agent and item type',o.costs||o.values);
 case 'WA18':return matrix('Submitted metrics',o.metrics);
 case 'WA20':return scene('Matchings by round',g=>{
  const p=seq(n,i=>[cos(i*tau/n),sin(i*tau/n)]),k=floor(g.phase*o.rounds.length);
  o.rounds[k].forEach((a,j,r)=>{if(j%2)g.line(p[a],p[r[j-1]],tint(j),.93,1.7)});dotPlot(g,p)
 });
 case 'WA22':return graph('Terminals and shared links',o.vertices,o.edges.map(e=>e.slice(0,2)));
 case 'WA24':return trace('Valuations by agent',o.values||o.costs);
 case 'WA31':{
  const h=seq(n,()=>0),b=o.blocks.map(([x,d])=>{const y=h[x];h.fill(y+d,x,x+d);return [x,y,d,d]});
  return tiles('Support layers · bottom to top',b.map(([x,y,w])=>[x,h[0]-y-w,w,w]))
 }
 case 'WA35':return located('Initial deck · card by position',o.deck.map((v,i)=>[i,n-v]),true);
 case 'WA36':case 'WB07':case 'WB09':return matrix('Square entries by magnitude',numeric(o.board||o.square));
 case 'XD02':return matrix('Elevation · magic square',grid(o.square,n));
 case 'WB10':{
  const log=v=>{const text=String(v),s=text.slice(0,14);return text.length-s.length+Math.log10(Number(s))};
  return matrix('Magic square · log of base magnitude',o.bases.map(row=>row.map(v=>log(v)+1)))
 }
 case 'WA38':return graph('Tournament · outgoing wins',n,o.beats.flatMap((r,i)=>r.flatMap((v,j)=>v?[[i,j]]:[])),[],true);
 case 'WA39':return cloud('Queen positions · first three axes',o.points.map(p=>p.slice(0,3)),[],o.points.map(p=>tint(p[3])));
 case 'WA40':case 'XD01':{
  const a=o.tokens.map((v,i)=>{const x=abs(i%n-v%n),y=abs(floor(i/n)-floor(v/n));return hypot(min(x,n-x),min(y,n-y))});
  return matrix('Token displacement on the torus',grid(a,n))
 }
 case 'WA41':case 'XD06':case 'XD08':case 'XD09':return matrix('Board entries',grid(o.grid));
 case 'WA42':return bars('Base sequence',o.base);
 case 'WA44':return wiring('Comparators by layer',o.layers.flat());
 case 'WA45':return links('Cyclic preference lists · first group',o.preferences[0]);
 case 'WA47':return located('Consecutive sites along the path',o.path.map(x=>[x%n,floor(x/n)]),true);
 case 'WB01':return ruler('Exponents of binomial factors',o.powers);
 case 'WB02':case 'WB51':return trace('Two families of equal sums', [o.left,o.right]);
 case 'WB03':return bars('Bases of the powers',o.terms);
 case 'WB04':return bars('Polynomial coefficients',o.coeff);
 case 'WB05':return ruler('Denominators',o.denominators);
 case 'WB37':return bars('Dicke basis · occupied weights',(o.coeff||o.roots).map(row=>row.flat().some(x=>Number(x)!==0)?1:0));
 case 'WB11':case 'WB49':return located(f==='WB11'?'Roots in the complex plane':f==='WB37'?'Complex amplitudes':'Unit phases in sequence',(o.phase||o.roots).map(p=>f==='WB49'?norm(p.map(Number)):p.map(Number)),f==='WB49');
 case 'WB12':return bars('Coefficients in factor order',o.blocks.flatMap(b=>b[0]));
 case 'WB13':return trace('Quintuple components · block means',seq(5,j=>o.quintuples.map(r=>r[j])));
 case 'WB14':return stream('Colour frequency along the interval',[...o.colors]);
 case 'WB15':return matrix('Binary Sidon words',o.words.map(x=>bits(x,10)));
 case 'WB20':return matrix('Digital net generators',o.generators);
 case 'WB21':case 'WB22':return located('Lines through a selected point',o.points);
 case 'WB23':return bars('Factor multiplicities',o.factors.map(p=>p[0]));
 case 'WB25':return matrix('Nonzero entries by tensor slice',o.terms.map(t=>t.flat().map(v=>Number(v)!==0?1:0)));
 case 'WB26':return matrix('Runge–Kutta tableau',numeric(o.tableau));
 case 'WB28':{
  const [w,h]=o.tile,d=2/max(w,h);
  return scene('Periodic certificate · rectangle partition',g=>{
   for(const [l,r,b,t,k]of o.boxes)g.box((l-w/2)*d,(b-h/2)*d,(r-l)*d,(t-b)*d,tint(k),k?.78:.2);
   const x=(g.phase-.5)*w*d;g.line([x,-h*d/2],[x,h*d/2],gold,1,2)
  })
 }
 case 'WB32':return ruler('Taylor degree slots',o.slots);
 case 'WB38':return bars('Circulant first row',o.row);
 case 'WB40':case 'XB21':case 'WC26':return stream('One-bit frequency by position',[...o.bits]);
 case 'WB46':return matrix('Lattice generator rows',o.system);
 case 'WB50':return matrix('Coefficients of the linear forms',o.forms);
 case 'WB52':return matrix('Binary significand · most significant bit first',grid([...o.mantissa],12));


 case 'WC01':return life('Gliders · first generations',[],min(o.steps,140));
 case 'WC02':return stream('Cross-sections by member',o.areas);
 case 'WC03':return field('Floor plan · boxes and goals',[...o.cells.map(p=>[...p,0]),...o.boxes.map(j=>[...o.cells[j],3]),...o.goals.map(j=>[...o.cells[j],2])]);
 case 'WC08':return wiring('Division circuit · operand pairs',o.gates);
 case 'WC09':return life('Spaceship · generations',o.cells,25);
 case 'WC10':{
  const paths=o.paths.map((s,i)=>{
   let [x,y]=ins.starts[i],t=0;const a=[[0,x,y]];
   for(const [,delay,d]of s.matchAll(/(\d*)([NESW])/g)){
    t+=Number(delay)+1;x+=(d==='E')-(d==='W');y+=(d==='N')-(d==='S');a.push([t,x,y])
   }
   return a
  });
  const T=max(...paths.map(p=>p.at(-1)[0])),pts=paths.flat(),[l,r]=extent(pts.map(p=>p[1])),[b,t]=extent(pts.map(p=>p[2])),d=2/max(1,r-l,t-b);
  return scene('Simultaneous robot positions by tick',g=>{
   const tick=floor(g.phase*(T+1));
   paths.forEach((p,j)=>{
    let a=0,h=p.length;
    while(a+1<h){const mid=(a+h)>>1;if(p[mid][0]<=tick)a=mid;else h=mid}
    const [,x,y]=p[a];g.dot(d*(x-(r+l)/2),-d*(y-(t+b)/2),a===p.length-1?gold:tint(j%3),1.17,j/paths.length)
   })
  });
 }
 case 'WC12':return life('Emitter · opening generations',o.cells,min(120,o.period));
 case 'WC14':return stream('Assembly assignments · lane frequencies',o.placement.map(a=>a[1]));
 case 'WC15':return word('Frame material index',o.material,true);
 case 'WC16':return bars('Filter taps',o.taps);
 case 'WC17':return wiring('Thermal contacts · stream pairs',o.routes.map(p=>p.slice(0,2)));
 case 'WC18':return wiring('Arithmetic gates · source registers',o.gates.map(g=>g.slice(1,3)));
 case 'WC23':return field('Reflector · stationary cells',o.stator);
 case 'WC24':return matrix('Equipment installed by link',o.install);
 case 'WC25':return matrix('Pumping schedule in bits',o.on.map(x=>bits(x,16)));
 case 'WC27':return graph('Wireless links',n,o.links);
 case 'WC29':return wiring('Hamming encoder',o.gates);
 case 'WC31':return wiring('Source connections',o.edges.map(e=>e.slice(0,2)));
 case 'WC33':{
  const pts=fit(ins.points),h=ins.turbines;
  return scene('Collection cables · stations in gold',g=>{
   o.routes.forEach((r,i)=>g.path([i,...r].map(v=>pts[v]),bright(i,h,g)?gold:blue,.86,1.4));
   pts.slice(0,h+ins.stations).forEach(([x,y],i)=>g.dot(x,y,i<h?ice:gold,i<h?1.7:4,i/h))
  })
 }
 case 'WC34':return stream('Partition membership · share by vertex block',o.part);
 case 'WC35':return wiring('Swap sequence',o.swaps);
 case 'WD08':return cloud('Cubature nodes · three coordinates',o.nodes.map(p=>p.slice(0,3).map(Number)));
 case 'WE01':{
  const [l,r]=extent(o.hull.map(p=>p[0])),[b,t]=extent(o.hull.map(p=>p[1])),d=2/max(r-l,t-b);
  const project=a=>a.map(([x,y])=>[(x-(l+r)/2)*d,((t+b)/2-y)*d]);
  const pieces=o.pieces.map(project),outline=project([...o.hull,o.hull[0]]);
  return scene('Polygon packing · translated pieces',g=>{
   g.path(outline,ice,1,1);
   pieces.forEach((p,i)=>{g.squareFace(p,bright(i,pieces.length,g)?ice:tint(i));g.path([...p,p[0]],'#193763',.8,.75)})
  })
 }
 case 'WE02':return stream('Layer frequencies in edge order',o.colors);
 case 'WF02':return tiles('Dissection · square tiles',o.tiles.map(([x,y,d])=>[x,y,d,d]));
 case 'WH01':return links('Permutation components',o.terms.map(t=>t[1]));
 case 'WH03':return matrix('Allocation by period',o.positions.map(row=>row.map(v=>Number(v[0])-Number(v[1]))));
 case 'WK01':{
  const a=o.diagrams[0],m=a.length,p=a.map((_,i)=>[cos(tau*i/m),sin(tau*i/m)]);
  return scene('Knot projection · paired crossings in traversal order',g=>{
   g.ring(0,0,1,blue,.56);
   const h=floor(g.phase*m);
   a.forEach((v,i)=>{const j=a.indexOf(-v);if(v>0&&j>=0)g.line(p[i],p[j],h===i||h===j?gold:blue,h===i||h===j?1:.68,h===i||h===j?2.4:1)});
   p.forEach(([x,y],i)=>g.dot(x,y,i===h?gold:a[i]>0?ice:aqua,i===h?4:2,i/m))
  })
 }
 case 'WM01':return wiring('Operands in the arithmetic circuit',o.steps.map(p=>p.slice(-2)));
 case 'WQ01':return matrix('Two binary masks per generator',o.generators.map(v=>v.map(x=>bits(x,n)).join('')));
 case 'WQ02':return matrix('Stabilizer terms · first component',o.terms.map(p=>p[0]),true);
 case 'WQ03':return wiring('Entangling gates · control and target',o.gates.filter(g=>g[0]==='CX').map(p=>p.slice(1)));
 case 'WQ04':return wiring('Circuit events · paired indices',o.events.filter(p=>p.length>=3).map(p=>p.slice(1,3)));
 case 'WQ05':return stream('Module assignments in circuit order',o.module);
 case 'WV01':case 'WV02':{
  const p=o.points.map(r=>r.map(Number)),edges=[];
  p.forEach(([x,y,z],i)=>{
   const neighbors=[];
   for(let j=0;j<p.length;j++){
    if(i===j)continue;
    const q=p[j],d=(x-q[0])**2+(y-q[1])**2+(z-q[2])**2;
    if(neighbors.length===4&&neighbors[3][0]<=d)continue;
    neighbors.push([d,j]);neighbors.sort((a,b)=>a[0]-b[0]);if(neighbors.length>4)neighbors.pop()
   }
   for(const [,j]of neighbors)if(j>i)edges.push([i,j])
  });
  return cloud('Vertices · nearby pairs highlighted',p,edges)
 }
 case 'XB20':return ruler('Prime marks',o.primes);
 case 'XB22':return matrix('Clique membership · one clique per row',o.cliques.map(row=>seq(n,i=>Number(row.includes(i)))));
 case 'XB23':return matrix('Cutting planes · signed coefficients',o.planes);
 case 'XD03':return bars('Edge weights',o.weights);
 case 'XD04':return located('Placement order',o.positions,true);
 case 'XD05':return wiring('Left input combinations',o.left);
 case 'XD07':return ruler('Submitted set',o.numbers);
 case 'XD10':return scene('Peg jumps · order of play',g=>{
  const pos=i=>[(i%n+.5)*2/n-1,(floor(i/n)+.5)*2/n-1];
  seq(n*n).forEach(i=>g.dot(...pos(i),blue,1.25,i/(n*n),.5));
  o.moves.forEach(([a,b],i)=>g.line(pos(a),pos(b),bright(i,o.moves.length,g)?gold:aqua,.8,bright(i,o.moves.length,g)?3:1));
 });
 }
 return null;
}


function make(task,o){
 if(/^(W|X[ABCD])/.test(task.f)){const scene400=editionView(task,o);if(scene400)return scene400;}
 const specific=currentViews[task.id]?.(task,o);
 if(specific)return specific;
 const view=constraintView(task,o);
 if(view)return view;

 if(task.newLocal)return localProjection(task,o);
 const f=task.f,n=+String(task.id).split('-')[1]||+String(task.n).replace(/\D/g,''),ins=task.instance||{};
 switch(f){
  case 'AC05':case 'AC06':case 'AC12':return ruler('Elements · distance from selected mark',o.elements);
  case 'AC15':return ruler('Golomb marks',o.marks);
  case 'AC16':case 'AC18':return word('Colour classes in order',o.colors,true);
  case 'AC17':return ruler('Set elements',o.values);
  case 'AN01':return bars('Step function heights',o.construction);
  case 'AN03':return bars('Step function heights',o.heights);
  case 'AN04':return bars('Weight profile',o.weights);
  case 'AN05':return disk(o,false);
  case 'AN06':return word('Boolean truth table',o.table);
  case 'AN07':return bars('Atom masses by position index',o.atoms.map(v=>v[1]));
  case 'AN08':return bars('Polynomial coefficients u',o.u);
  case 'AX11':return word('Littlewood signs',o.signs||Array.from(hex(o.hex).slice(0,n),x=>+x*2-1));
  case 'BC01':return word('Truth table by input mask',o.truth);
  case 'CD06':return matrix('Latin square',o.square,true);
  case 'CD07':return matrix('Subset pairs · membership by mask',o.left.concat(o.right).map(x=>bits(x,n)));
  case 'CH01':case 'CH02':case 'CH03':case 'CH04':case 'EE06':return lattice(f,o);
  case 'CN02':case 'EE01':return network(f,n,o.comparators||o.gates);
  case 'CN03':{
   const mask=new Int8Array(n);o.ids.forEach(x=>mask[x>>1]=x%2?1:-1);
   return word('Variable assignments · false and true',mask);
  }
  case 'CS01':return cluster('Selected binary variables',o.ids,n);
  case 'CS02':return matrix('Letters × state transitions',o.letters,true);
  case 'CT09':return permutations(o,n);
  case 'CT14':case 'CT15':case 'CT16':case 'DG18':return matrix('Codeword symbols',o.codewords||o.words,true);
  case 'CT17':return bars('Partition sizes by prefix length',o.left);
  case 'CT18':return Array.isArray(ins)?matrix('Subspaces · contained plane IDs',o.ids.map(i=>ins[i])):ruler('Selected subspaces',o.ids);
  case 'CT19':return matrix('Prediction patterns',o.ids.map(i=>bits(i,task.params?.matches||7,task.params?.outcomes||3)),true);
  case 'CT20':case 'CT21':return matrix('Codeword bits',(o.ids||o.words).map(i=>bits(i,n)));
  case 'CT22':{
   const peak=max(...o.marks.flat());
   return scene('Pulse times by train',g=>o.marks.forEach((a,i)=>{
    const y=i*.38-.76;g.line([-1.4,y],[1.4,y],blue,.51);
    for(const x of a)g.dot(2.8*x/peak-1.4,y,tint(i),3,x/peak);
   }),1.47);
  }
  case 'DC03':case 'DG01':case 'DG07':case 'DG10':case 'DG11':case 'DG12':case 'DG17':case 'NX05':return plane(f,o,n);
  case 'DC05':return word('Discrepancy signs',Array.from(o.signs,x=>x==='+'?1:-1));
  case 'DG03':case 'DG16':return cloud('Spatial lattice points',o.points);
  case 'DG15':{
   const edges=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)edges.push([i,j,tint(o.pages[edges.length])]);
   return graph('Page assignments by edge',n,edges);
  }
  case 'DG20':{
    const pts=fit(o.points.map(row=>row.map(([a,b,c,d])=>(a+b*sqrt(3)+c*sqrt(11)+d*sqrt(33))/o.denominator)));
    return scene('Unit distances · exact contacts',g=>{
      const k=floor(g.phase*pts.length);
      for(const [i,j] of o.links)g.line(pts[i],pts[j],i===k||j===k?gold:blue,.7,1.1);
      dotPlot(g,pts);
    });
  }
  case 'DG21':{
    const pts=o.points.map(row=>row.map(x=>2*x/o.denominator-1)),m=pts.length;
    return scene('Triangle domain · selected triple',g=>{
      const corner=[[-1,-1],[1,-1],[-1,1]],k=floor(g.phase*m),u=[k,(k+floor(m/3))%m,(k+floor(2*m/3))%m];
      for(let i=0;i<3;i++){g.line(corner[i],corner[(i+1)%3],ice,.7);g.line(pts[u[i]],pts[u[(i+1)%3]],gold,.85)}
      dotPlot(g,pts);
    });
  }
  case 'DG19':{
   const pts=fit(o.segments.flatMap(([x,y,u,v])=>[[x,y],[u,v]]));
   return scene('Barrier segments',g=>{for(let i=0;i<pts.length;i+=2)g.line(pts[i],pts[i+1],tint(i>>1),1,2);dotPlot(g,pts)});
  }
  case 'DS02':case 'DS13':case 'EG10':case 'EG24':return incidence('Block system',o.blocks||o.edges||o.triples||o.construction);
    case 'DS14':case 'DS03': {
    if(!o.array.some(row=>row.includes(2)))return matrix('Binary covering array',o.array);
    const rows=o.array, k=rows[0].length;
    const ids=[];
    for(let a=0;a<k;a++)for(let b=a+1;b<k;b++)for(let c=b+1;c<k;c++)if(f==='DS14')ids.push([a,b,c]);else for(let d=c+1;d<k;d++)ids.push([a,b,c,d]);
    const blocks=ceil(rows.length/34),step=3.06/blocks,h=1.9/34,w=(step-.09)/k;
    return scene(f==='DS14'?'Three levels · highlighted triple covers all 27 patterns':'Three levels · highlighted quartet covers all 81 patterns',g=>{
      const columns=ids[floor(g.t*.85)%ids.length];
      rows.forEach((row,i)=>{
        const x=-1.48+floor(i/34)*step, y=-.94+(i%34)*h;
        row.forEach((v,j)=>g.box(x+j*w,y,w*.89,h*.89,[blue,peach,aqua][v],columns.includes(j)?.97:.23));
      });
    },1.56);
  }
  case 'GX20': {
    const p=o.path,m=p.length,cols=24,dx=2.92/(cols-1),dy=1.6/(n-1);
    return scene('One step per column · gold marks the bit that changes',g=>{
      const step=min(m-1,floor(g.t*6)%m),start=max(0,min(m-cols,step-7));
      for(let j=0;j<n;j++){
        const y=-.85+dy*j,bit=1<<(n-1-j);
        g.line([-1.48,y],[1.48,y],blue,.11,.7);
        let prev=null;
        for(let i=0;i<min(m,cols);i++){
          const k=start+i,x=-1.46+i*dx;
          const on=p[k]&bit, flip=k>0&&((p[k]^p[k-1])&bit);
          if(i&&on&&prev)g.line([x-dx,y],[x,y],aqua,.47,2);
          if(k===step)g.box(x-.05,y-.5*dy,.1,dy,blue,.12);
          g.dot(x,y,flip?gold:on?aqua:blue,flip?2.65:on?1.62:1,2,flip?1:on?.86:.4);
          if(k===step&&flip)g.ring(x,y,.052,gold,1);
          prev=on;
        }
      }
      g.line([-1.46,.925],[1.46,.925],blue,.28,1);
      g.line([-1.46,.925],[-1.46+2.92*step/max(1,m-1),.925],gold,.94,1.4);
      g.dot(-1.46+2.92*step/max(1,m-1),.925,gold,2.2,2);
    },1.55);
  }

  case 'DS09':return matrix('Groups by round and player',o.construction.map(r=>{const a=[];r.forEach((v,i)=>v.forEach(x=>a[x]=i));return a}),true);
  case 'DS11':return matrix('Signed determinant matrix',o.matrix);
  case 'DT13':case 'DT14':return word('Symbols in reading order',o.word,true);
  case 'EC01':return cluster('Chosen harvest options',o.plan,ins.options?.length||o.plan.reduce((z,x)=>max(z,x),0)+1);
  case 'EE02':return cluster('Selected product terms',o.ids,25200);
  case 'EE03':return cluster('Station channel choices',o.ids,17937);
  case 'EE04':return ruler('Sensor positions',o.sites);
  case 'EE05':return bars('Capacity and flow decisions',o.plan);
  case 'EE07':return bars('Fractional line loads',o.loads.map(x=>x/o.scale));
  case 'EG06':case 'GX10':return graph('Graph edges',o.n||n,o.edges);
  case 'EG07':case 'GX21':case 'GX16':case 'GX17':{
   const v=o.adj||o.adjacency||o.neighbors||o.out;
   return graph(o.out?'Arcs · outgoing focus':'Graph edges',v.length,v.flatMap((a,i)=>a.filter(j=>o.out||j>i).map(j=>[i,j])),[],!!o.out);
  }
  case 'EG08':return matrix('Zarankiewicz incidence matrix',o.matrix);
  case 'EG21':{
   const width=2**n,counts=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];
   return matrix('Hypercube edges · density per block',o.edge_masks.map(x=>{
    const bins=Array(64).fill(0),mask=x.padStart(width/4,'0');
    for(let j=0;j<mask.length;j++)bins[floor(j*64/mask.length)]+=counts[parseInt(mask[j],16)];
    return bins
   }));
  }
  case 'EG22':case 'EG25':case 'EG26':{
   const edges=[],rows=o.rows||o.matrix;
   if(f==='EG25')return matrix('Tournament adjacency',rows);
   rows.forEach((row,i)=>{for(let j=0;j<i;j++)if(+row[j])edges.push([i,j])});
   return graph(f==='EG26'?'Red-edge subgraph · selected neighbours':'Graph · selected neighbours',rows.length,edges);
  }
  case 'EG23':{
   const m=(1+sqrt(1+8*o.colors.length))/2;
   const a=seq(m,()=>Array(m).fill(NaN));
   let k=0;for(let i=0;i<m;i++)for(let j=i+1;j<m;j++)a[i][j]=a[j][i]=o.colors[k++]+1;
   return matrix('Edge colours by vertex pair',a,true);
  }
  case 'EN01':return bars('Timetable option levels',o.levels);
  case 'EN02':{
   const p=o.sites.map(a=>a.map(x=>x/1.3e13));
   return scene('Wind turbine sites',g=>{g.ring(0,0,1,blue,.6);dotPlot(g,p,[],3.5)});
  }
  case 'FA05':return matrix('Signed interaction coefficients',o.matrix);
  case 'FG05':return matrix('Ternary affine point vectors',o.points,true);
  case 'FG08':return matrix('Projective coordinate triples',o.points);
  case 'GD01':{
   const v=o.positions.map(([i,j],k)=>[j,i,...(ins.sizes?.[k]||[1,1]).slice().reverse()].map(x=>x/31));
   const p=v.map(([x,y,w,h])=>[x+w/2-1,y+h/2-1]);
   return scene('Symbols and centre links',g=>{
    for(const [i,j]of ins.edges||[])g.line(p[i],p[j],ice,.34);
    v.forEach(([x,y,w,h],i)=>g.border(x-1,y-1,w,h,tint(i)));
    dotPlot(g,p,[],1.4);
   });
  }
  case 'GO03':case 'GO04':case 'GO06':case 'GO07':case 'R42':return grid(f,n,o,ins);
  case 'GX08':return graph('Broadcast from vertex 0',n,o.schedules[0].flatMap((v,i)=>v.map(([a,b])=>[a,b,tint(i)])),[],true);
  case 'GX13':return matrix('Incident dimensions at each vertex',o.incident_masks.map(x=>bits(x,n)));
  case 'GX15':return matrix('Cycle in traversal order · vertex bits',o.cycle.map(x=>bits(x,11)));
  case 'GX19':return word('Vertex colour assignments',o.colors,true);
  case 'ME01':{
   const v=o.blocks.map(([x,h])=>[x/1e15,h]);
   const [a,b]=extent(v.map(p=>p[0])),m=max(...v.map(p=>p[1]))+1,s=min(2.8/(b-a+1),2/m);
   return scene('Block positions by level',g=>v.forEach(([x,h],i)=>g.box((x-(a+b+1)/2)*s,(m/2-h-1)*s,.97*s,.96*s,tint(i),.8+.14*sin(g.t+i))),1.48);
  }
  case 'ME02':return word('Member cross sections',o.areas);
  case 'ML01':return word('Classifier weights',o.w);
  case 'NA02':return matrix('Bilinear terms · input and output factors',o.terms.map(a=>a.flat()));
  case 'NA03':return matrix('Dual lattice basis',o.basis);
  case 'NA04':{
   const peak=max(...o.nodes.map(v=>v[2]));
   return scene('Cubature nodes · weight by marker size',g=>{g.border(-1,-1,2,2);o.nodes.forEach(([x,y,w],i)=>g.dot(x/1e18,y/1e18,aqua,6*sqrt(w/peak),i/o.nodes.length))});
  }
  case 'NA06':{
   const p=o.y.map((v,i)=>[2*i/(n-1)-1,2*v/(n-1)-1]);
   return scene('Latin hypercube points',g=>dotPlot(g,p,[],1.1));
  }
  case 'NA08':case 'SP15':case 'SP16':case 'PH01':case 'PH05':return shells(f,o);
  case 'NT05':return ruler('Tuple offsets',o.offsets);
  case 'OR02':return bars('Facility assignment by position',o.permutation);
  case 'OR04':return route(o,ins);
  case 'OR05':return ins.edges?cut(o,ins.edges):word('Cut partition',o.side);
  case 'OR06':return matrix('Demand pairs',o.pairs);
  case 'OR08':return matrix('Fractional edge assignments',o.x);
  case 'OR11':return word('Agent assignments',o.agent,true);
  case 'OR12':return cluster('Block-period flags',o.ids,12292);
  case 'OR13':return Array.isArray(ins)?matrix('Processing times in job order',o.order.map(i=>ins[i])):bars('Job order',o.order);
  case 'OR14':{
   const hours=new Float64Array(87621);
   for(const [i,h]of o.hours)hours[i]=h;
   return bars('Staffing hours by option',hours);
  }
  case 'OR15':return matrix('Fixtures · home (+) and away (−)',o.rounds.map(round=>{
   const row=Array(n);for(const [a,b]of round){row[a]=b+1;row[b]=-a-1}return row;
  }));
  case 'PH02':return word('Coupled spins',o.spin);
  case 'PH03':return matrix('Real and imaginary seed entries',o.seeds.flat().map(a=>a.flat()));
  case 'PH04':return matrix('Generator masks · X and Z',o.basis.map(([x,z])=>bits(x,n)+bits(z,n)));
  case 'PK24':return squarePacking(o);
  case 'PK22':return disk(o,true);
  case 'PK25':case 'PK27':return solids(o);
  case 'PR02':return matrix('Guessing policies · pass encoded as −1',o.strategy);
  case 'PR03':return matrix('Player responses in bits',[...o.alice,...o.bob].map(x=>bits(x,n)));
  case 'PR06':case 'PR09':return distribution(o);
  case 'PR07':return word('Named positions · A then B',[...o.A,...o.B],true);
  case 'PR08':{
   const rows=o.rows.map((row,i)=>Array.from({length:i+1},()=>NaN).concat(Array.from(row,Number)));
   return matrix('Pair colours · upper triangle',rows);
  }
  case 'SC01':return wiring(o,n);
  case 'SP02':return matrix('Kissing configuration · coordinates',o.directions);
  case 'SP14':return matrix('Periodic centre coordinates',o.centers);
  case 'SQ01':case 'SQ02':{
   const a=o.sequence;
   return bars('Aperiodic autocorrelation · positive lags',seq(a.length-1,i=>{let s=0;for(let j=i+1;j<a.length;j++)s+=a[j]*a[j-i-1];return s}));
  }
  default:return null;
 }
}
function drawWitness(ctx,rect,task,object,seconds=0){
 if(!task||!object||typeof object!=='object'||!(rect.w>0&&rect.h>0))return 'Awaiting construction';
 let entry=cache.get(object);
 if(!entry||task.id!==entry.id||entry.ins!==task.instance){
  entry={id:task.id,ins:task.instance,scene:make(task,object)};
  cache.set(object,entry);
 }
 if(!entry.scene)return 'No reviewed view';
 const {paint,title,ratio}=entry.scene,t=Number.isFinite(seconds)?max(0,seconds):0;
 const r=.443*min(rect.h,rect.w/ratio),s=max(.32,min(2,r/82)),phase=(t*.26)%1;
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(rect.x,rect.y,rect.w,rect.h);ctx.clip();
  ctx.translate(rect.x+rect.w/2,rect.y+rect.h/2);
  const opacity=ctx.globalAlpha;
  ctx.lineJoin='round';ctx.lineCap='round';
  const stroke=(color,a,w)=>{ctx.globalAlpha=opacity*a;ctx.lineWidth=max(.45,w*s);ctx.strokeStyle=color;ctx.stroke()};
  const g={r,t,phase,
   dot(x,y,color=ice,size=2,u=0,a=1){
    const rad=max(.55,size*s),hot=max(0,1-abs(phase-u)*12);
    if(size>=2.1||hot>.7&&size>=1.5){
     ctx.fillStyle=color;ctx.globalAlpha=opacity*(.13+.2*hot)*a;
     ctx.beginPath();ctx.arc(x*r,y*r,rad*(2.05+hot),0,tau);ctx.fill();
    }
    ctx.fillStyle=color;ctx.globalAlpha=opacity*a;
    ctx.beginPath();ctx.arc(x*r,y*r,rad*(1+.27*hot),0,tau);ctx.fill();
   },
   line(p,q,col=blue,a=.85,w=1){ctx.beginPath();ctx.moveTo(p[0]*r,p[1]*r);ctx.lineTo(q[0]*r,q[1]*r);stroke(col,a,w)},
   arc(p,q,y,col,a){ctx.beginPath();ctx.moveTo(p[0]*r,p[1]*r);ctx.quadraticCurveTo((p[0]+q[0])/2*r,y*r,q[0]*r,q[1]*r);stroke(col,a,1)},
   squareFace(points,col){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x*r,y*r);
    ctx.closePath();ctx.fillStyle=col;ctx.globalAlpha=.98*opacity;ctx.fill()
   },
   path(p,col,a,w){ctx.beginPath();for(const [x,y]of p)ctx.lineTo(r*x,r*y);stroke(col,a,w)},
   ring(x,y,radius,col,a){ctx.beginPath();ctx.arc(x*r,y*r,radius*r,0,tau);stroke(col,a,1)},
   border(x,y,w,h,col=blue){ctx.beginPath();ctx.rect(x*r,y*r,w*r,h*r);stroke(col,.72,1)},
   box(x,y,w,h,col,a){ctx.globalAlpha=a*opacity;ctx.fillStyle=col;ctx.fillRect(x*r,y*r,w*r,h*r)}
  };
  paint(g);
 }finally{ctx.restore()}
 return title;
}
window.drawWitness=drawWitness;
})();
