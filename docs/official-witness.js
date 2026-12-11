/* Turn a verified public return value into Round 19 canvas primitives.
   The drawing describes one terminal object. Scores and objective values come from the feed. */
function officialConstruction(id, practice, direction, view, sharedRadius = 0) {
  if (!Number.isInteger(practice?.public_n) || practice.public_n <= 0 ||
      practice.objective == null || practice.witness == null) return null;
  const n = practice.public_n;
  const witness = practice.witness;
  const els = [];
  let aspect = 1;
  let note = '';
  let keyed = false;
  let showWitness = false;
  const pad = .07, usable = 1 - 2*pad;
  const pos = (i,count) => count <= 1 ? .5 : pad + usable*i/(count-1);
  const dot = (x,y,c='on',r=.014,k='p'+els.length) => els.push({t:'dot',k,x,y,r,c});
  const seg = (p,q,c='line',k='s'+els.length) => els.push({t:'seg',k,x1:p[0],y1:p[1],x2:q[0],y2:q[1],c});
  const cell = (x,y,w,h,c,k='m'+els.length) => els.push({t:'cell',k,x,y,w,h,c});
  const ring = i => {
    const angle = 2*Math.PI*i/n - Math.PI/2;
    return [.5+.42*Math.cos(angle), .5+.42*Math.sin(angle)];
  };
  const outline = (points,stroke) => els.push({t:'poly',k:'path'+els.length,pts:points,stroke});
  function disk(x,y,r,c) {
    outline(Array.from({length:41}, (_,i) => {
      const angle = i*Math.PI/20;
      return [x+r*Math.cos(angle),y+r*Math.sin(angle)];
    }),c);
  }
  const list = key => Array.isArray(witness) ? witness : witness[key];
  function scalar(v) {
    if (typeof v === 'number') return v;
    if (typeof v !== 'string' || !v.trim()) return NaN;
    const [a,b='1'] = v.split('/');
    return Number(a)/Number(b);
  }
  function polynomial(coeff, x) {
    return coeff.reduceRight((acc,c) => acc*x + scalar(c), 0);
  }
  function algebraicRoot() {
    if (!witness.minimal_polynomial) return null;
    let [lo,hi] = witness.isolating_interval.map(scalar);
    const p = x => polynomial(witness.minimal_polynomial,x);
    const sign = Math.sign(p(lo));
    if (!sign) return lo;
    if (!p(hi)) return hi;
    for (let i=0;i<64;i++) {
      const mid=(lo+hi)/2, val=p(mid);
      if (val===0) return mid;
      if (Math.sign(val)===sign) lo=mid;
      else hi=mid;
    }
    return (lo+hi)/2;
  }
  function fitPoints(points) {
    const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
    const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
    const span=Math.max(x1-x0,y1-y0,1e-15);
    return points.map(([x,y])=>[.5+usable*(x-(x0+x1)/2)/span,.5-usable*(y-(y0+y1)/2)/span]);
  }
  function subsets(values,lo,hi) {
    aspect=2.8;
    keyed=true;
    seg([pad,.55],[1-pad,.55]);
    // Match the k-th smallest element across the two completed constructions.
    const ordered = values.slice().sort((a,b)=>a-b);
    for (const [rank,x] of ordered.entries()) dot(pos(x-lo,hi-lo+1),.55,'on',.014,'rank'+rank);
  }
  function circularSet(indices) {
    keyed=true;
    const chosen=new Set(indices);
    if (id==='R52' || id==='DS13') {
      const counts=Array(n).fill(0);
      for (const a of chosen) for (const b of chosen) if (a!==b) counts[(b-a+n)%n]++;
      const most=Math.max(...counts);
      for (const a of chosen) for (const b of chosen) if (a<b) {
        seg(ring(a),ring(b),counts[b-a]===most?'hot':'line','chord'+a+'_'+b);
      }
    }
    for (let i=0;i<n;i++) {
      const on=chosen.has(i);
      dot(...ring(i),on?'on':'off',on?.019:.007,'residue'+i);
    }
  }
  function incidence(rows,columns) {
    aspect=Math.max(.65,Math.min(2.7,columns/Math.max(1,rows.length)));
    const h=usable/Math.max(1,rows.length), w=usable/columns;
    rows.forEach((row,r)=>{
      seg([pad,pad+(r+.5)*h],[1-pad,pad+(r+.5)*h],'off');
      for (const i of row) cell(pad+(i+.06)*w,pad+(r+.1)*h,.88*w,.8*h,'a');
    });
  }
  function signMatrix(matrix) {
    const rows=matrix.length, cols=matrix[0].length;
    keyed=true;
    aspect=Math.min(3,Math.max(.65,cols/rows));
    matrix.forEach((row,r)=>row.forEach((v,c)=>{
      cell(pad+usable*c/cols,pad+usable*r/rows,.92*usable/cols,.92*usable/rows,v>0?'a':'off','cell'+r+'_'+c);
    }));
  }
  function reviewedView() {
    if (view === 'points_2d') {
      const points = list('points');
      if (!Array.isArray(points) || !points.length ||
          !points.every(point => Array.isArray(point) && point.length === 2 &&
            point.every(value => Number.isFinite(scalar(value))))) return false;
      fitPoints(points.map(point => point.map(scalar))).forEach(point => dot(...point));
      note='亮点表示公开构造中的二维点，横纵轴采用相同尺度。';
      return true;
    }
    if (view === 'binary_matrix') {
      const matrix = list('matrix');
      const width = matrix?.[0]?.length;
      if (!Array.isArray(matrix) || !width ||
          !matrix.every(row => Array.isArray(row) && row.length === width && row.every(value => value === 0 || value === 1))) return false;
      signMatrix(matrix);
      note='按原行列排列，蓝格为 1，暗格为 0。';
      return true;
    }
    if (view === 'integer_set') {
      const values = list('elements');
      if (!Array.isArray(values) || !values.length || !values.every(Number.isSafeInteger)) return false;
      subsets(values,values.reduce((a,b)=>Math.min(a,b)),values.reduce((a,b)=>Math.max(a,b)));
      note='亮点按实际数值等比例排列。';
      return true;
    }
    return false;
  }
  function dataView() {
    const nodes = [];
    const stack = [{value:witness, parent:-1, depth:0}];
    while (stack.length && nodes.length < 48) {
      const node = stack.pop();
      const index = nodes.push(node)-1;
      if (node.value && typeof node.value === 'object') {
        const children = Object.values(node.value).slice(0,48);
        for (const value of children.reverse()) stack.push({value, parent:index, depth:node.depth+1});
      }
    }
    const maxDepth = Math.max(...nodes.map(node=>node.depth));
    const magnitude = value => typeof value === 'number' && Number.isFinite(value) ? Math.log1p(Math.abs(value)) : 0;
    const maxMagnitude = Math.max(1,...nodes.map(node=>magnitude(node.value)));
    const point = (node,index) => [pos(index,nodes.length),pos(node.depth,maxDepth+1)];
    nodes.forEach((node,index) => {
      if (node.parent >= 0) seg(point(nodes[node.parent],node.parent),point(node,index));
    });
    nodes.forEach((node,index) => {
      const {value} = node;
      const color = value && typeof value === 'object' ? 'a' : value < 0 && typeof value === 'number' ? 'hot' : 'on';
      dot(...point(node,index),color,.008+.012*magnitude(value)/maxMagnitude);
    });
    aspect=2.2;
    note='构造数据结构图。蓝点表示容器，连线表示包含关系。数值的绝对值越大，点越大，负数用珊瑚色。图中最多绘制 48 项，目标值取自完整构造。';
  }
  function boardPoint(label, side) {
    return [pos(label%side,side),pos(Math.floor(label/side),side)];
  }
  function retainedLattice(order) {
    const side=Math.ceil(Math.sqrt(n)), kept=new Set();
    if (id==='R62') {
      function gcd(a,b) { return b ? gcd(b,a%b) : Math.abs(a); }
      const slopes=new Set();
      for (const x of order) {
        const directions=new Set();
        for (const y of kept) {
          const dx=x%side-y%side, dy=Math.floor(x/side)-Math.floor(y/side);
          const factor=gcd(dx,dy)*(dx<0 || (!dx && dy<0) ? -1 : 1);
          directions.add((dx/factor)+','+(dy/factor));
        }
        if (directions.size!==kept.size || [...directions].some(k=>slopes.has(k))) continue;
        for (const key of directions) slopes.add(key);
        for (const y of kept) seg(boardPoint(x,side), boardPoint(y,side));
        kept.add(x);
      }
    } else {
      const forbidden=Array.from({length:n},()=>[]);
      for (let c=0;c<n;c++) {
        for (let d=1;c%side+d<side && c+d*side<n;d++) {
          const pattern=[c,c+d,c+d*side];
          if (id==='R54') {
            if (c%side<d || c<d*side) continue;
            pattern.push(c-d,c-d*side);
          }
          for (const site of pattern) forbidden[site].push(pattern.filter(i=>i!==site));
        }
      }
      for (const site of order) {
        if (!forbidden[site].some(pattern=>pattern.every(i=>kept.has(i)))) kept.add(site);
      }
    }
    if (kept.size!==scalar(practice.objective)) return false;
    for (let i=0;i<n;i++) dot(...boardPoint(i,side),kept.has(i)?'on':'off',kept.has(i)?.018:.007);
    note='按提交的排列应用题面接纳规则。亮点是最终保留的格点，暗点是未保留的格点。';
    if (id==='R62') note+='线段连接保留点，呈现其两两不同的无向方向。';
    return true;
  }
  function planar() {
    const root=algebraicRoot();
    const coord=v=>Array.isArray(v) ? polynomial(v,root) : scalar(v);
    const pts=list('points').map(p=>(Array.isArray(p) ? p : [p.x,p.y]).map(coord));
    const projected=id==='DG03' ? pts.map(([x,y,z])=>[(x-y)*Math.sqrt(3)/2,z-(x+y)/2]) : pts;
    const screen=id==='DC03' ? pts.map(([x,y])=>[pad+usable*x,1-pad-usable*y]) : fitPoints(projected);
    if (id==='DG07' && practice.unit_edges) {
      const edges=practice.unit_edges;
      if (edges.length!==Number(practice.objective) || edges.some(([i,j])=>
          !Number.isInteger(i) || !Number.isInteger(j) || i<0 || i>=j || j>=n)) {
        throw Error('单位边清单与已验证目标不符');
      }
      for (const [i,j] of edges) seg(screen[i],screen[j],'line','unit-'+i+'-'+j);
    }
    if (id==='DG13') {
      for (const [a,b,c] of witness.lines) {
        const incident = pts.map(([x,y],i)=>a*x+b*y===c?i:-1).filter(i=>i>=0);
        incident.sort((i,j)=>pts[i][0]-pts[j][0] || pts[i][1]-pts[j][1]);
        if (incident.length>=2) seg(screen[incident[0]],screen[incident[incident.length-1]]);
      }
    }
    screen.forEach(p=>dot(...p,'on',.006));
    note=id==='DG07' && practice.unit_edges ? n+' 个点，'+practice.unit_edges.length+' 条精确验证的单位边。' : id==='DG03' ? '每个亮点表示一个选中的整点。采用等轴投影，重合投影对应不同空间点。'
      : id==='DG13' ? '亮点表示所选整点，每条提交的直线在其最外侧两个关联点之间画出线段。'
      : '亮点表示所提交点集的平面坐标，横纵轴使用相同比例。';
  }
  function expressionTree() {
    const stack=[], nodes=[];
    for (const token of witness) {
      const node={token,children:[]};
      if (token!=='1') {
        if (!['+','*'].includes(token) || stack.length<2) return false;
        node.children=stack.splice(-2);
      }
      nodes.push(node); stack.push(node);
    }
    if (stack.length!==1) return false;
    let leaves=0, depth=0;
    for (const node of nodes) {
      node.x=node.children.length ? (node.children[0].x+node.children[1].x)/2 : leaves++;
    }
    const pending=[[stack[0],0]];
    while (pending.length) {
      const [node,level]=pending.pop();
      node.level=level; depth=Math.max(depth,level);
      node.children.forEach(child=>pending.push([child,level+1]));
    }
    const point=node=>[pos(node.x,leaves),pos(node.level,depth+1)];
    for (const node of nodes) node.children.forEach(child=>seg(point(node),point(child)));
    for (const node of nodes) dot(...point(node),node.token==='1'?'on':node.token==='+'?'a':'hot');
    aspect=1.6;
    note='从上往下读取表达式树。白点是常数 1，蓝点是加法，珊瑚色点是乘法。';
    return true;
  }
  // These IDs name published mathematical encodings, never example constructions.
  try {
    switch (id) {
      case 'AC04': case 'AC06': case 'AC11': case 'AC12': case 'AC13': case 'AC14':
      case 'R01': case 'R06': case 'R45': case 'R46': case 'AN02': {
        const xs=list('elements');
        const low=['AC04','AC11','AN02'].includes(id) ? 0 : 1;
        const high=id==='AN02' ? 2*n-1 : ['AC04','AC11','AC12'].includes(id) ? Math.max(...xs) : n;
        subsets(xs,low,high);
        showWitness=id==='R45';
        note='亮点标出所选整数，沿数轴按实际数值等比例排布。';
        break;
      }
      case 'AC03':
        subsets(witness.marks,0,n);
        showWitness=true;
        note='每个亮点是一根稀疏尺的刻度，按 0 到 n 等比例排列。';
        break;
      case 'PK11': case 'PK15': {
        const side=id==='PK11' ? scalar(witness.side) : 1;
        if (!Number.isFinite(side) || side <= 0 || !Array.isArray(witness.squares)) return null;
        const project=(x,y)=>[pad+usable*x/side,1-pad-usable*y/side];
        outline([[0,0],[side,0],[side,side],[0,side],[0,0]].map(([x,y])=>project(x,y)),'hot');
        for (const square of witness.squares) {
          const x=scalar(square.x), y=scalar(square.y), h=id==='PK11' ? 1 : scalar(square.side);
          const angle=2*Math.atan(scalar(square.t));
          const c=square.t == null ? scalar(square.cos) : Math.cos(angle);
          const s=square.t == null ? scalar(square.sin) : Math.sin(angle);
          if (![x,y,h,c,s].every(Number.isFinite) || h <= 0) return null;
          const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[-.5,-.5]];
          outline(corners.map(([u,v])=>project(x+h*(u*c-v*s),y+h*(u*s+v*c))),'a');
        }
        showWitness=true;
        note='珊瑚色为外框。蓝色正方形按公开构造的中心坐标、边长和旋转角绘制。';
        break;
      }
      case 'PK06': case 'PK16': {
        const radius=scalar(id==='PK06' ? witness.R : witness.radius);
        if (!(radius > 0)) return null;
        const disks=witness.centers.map(([x,y],i)=>[scalar(x),scalar(y),id==='PK06' ? i+1 : 1]);
        if (disks.some(row=>!row.every(Number.isFinite))) return null;
        const extent=Math.max(sharedRadius,radius,...disks.map(([x,y,r])=>Math.max(Math.abs(x),Math.abs(y))+r));
        const factor=.42/extent;
        if (id==='PK06') {
          els.push({t:'circle',k:'container',x:.5,y:.5,r:radius*factor,c:'hot'});
          for (const [x,y,r] of disks) {
            els.push({t:'circle',k:'radius-'+r,x:.5+x*factor,y:.5-y*factor,r:r*factor,c:'a'});
          }
        } else {
          disk(.5,.5,radius*factor,'hot');
          for (const [x,y,r] of disks) disk(.5+x*factor,.5-y*factor,r*factor,'a');
        }
        showWitness=true;
        note=id==='PK06' ? '珊瑚色为容器，蓝色圆盘按半径 1 到 n 及提交中心绘制。'
          : '珊瑚色为要覆盖的圆盘，蓝色为提交的单位圆盘。';
        break;
      }
      case 'EG06': case 'GO05': {
        const vertices=id==='EG06' ? witness.n : n;
        const edges=list('edges');
        if (!Number.isSafeInteger(vertices) || vertices < 1) return null;
        const point=i=>[.5+.42*Math.sin(2*Math.PI*i/vertices),.5-.42*Math.cos(2*Math.PI*i/vertices)];
        for (const [a,b] of edges) seg(point(a),point(b));
        for (let i=0;i<vertices;i++) dot(...point(i),'on',.009);
        showWitness=true;
        note='顶点按编号排在圆周，线段表示公开构造中的无向边。';
        break;
      }
      case 'SP05': case 'SP06': case 'SP08': {
        const scale=id==='SP05' ? 1 : 1e8;
        disk(.5,.5,.42,'line');
        for (const pair of witness.points) {
          const [u,v]=pair.map(value=>scalar(value)/scale);
          if (![u,v].every(Number.isFinite)) return null;
          const norm=u*u+v*v, factor=2/(1+norm);
          dot(.5+.42*u*factor,.5-.42*v*factor,norm<=1?'a':'b');
        }
        showWitness=true;
        note='先按题意将球极投影坐标还原成单位球面点，再沿 z 轴正投影。蓝点在北半球，金点在南半球。';
        break;
      }
      case 'SP02': case 'SP11': {
        const vectors=list(id==='SP02' ? 'directions' : 'lines').slice(0,24).map(row=>{
          const values=row.map(scalar), norm=Math.hypot(...values);
          return values.map(value=>value/norm);
        });
        if (!vectors.length || vectors.some(row=>!row.length || !row.every(Number.isFinite))) return null;
        vectors.forEach((u,i)=>vectors.forEach((v,j)=>{
          const inner=u.reduce((sum,value,k)=>sum+value*v[k],0);
          if (inner === 0) return;
          dot(pos(j,vectors.length),pos(i,vectors.length),i===j?'off':inner<0&&id==='SP02'?'hot':'a',
            .3*Math.abs(inner)/vectors.length);
        }));
        showWitness=true;
        note=id==='SP02' ? '最多展示前 24 个单位方向的内积矩阵，目标值取自完整构造。圆点大小表示内积绝对值，珊瑚色表示负内积。'
          : '最多展示前 24 条直线的夹角关系，目标值取自完整构造。圆点大小表示单位代表向量的内积绝对值。';
        break;
      }
      case 'R03': case 'DS13': case 'R52': {
        const xs=id==='R52'?list('signs').flatMap((v,i)=>v===1?[i]:[]):list('elements');
        circularSet(id==='R03'?xs.map(x=>x%n):xs);
        note='从顶部开始顺时针枚举模 n 的剩余类，亮点标出选中位置。';
        if (id==='R52' || id==='DS13') note+='弦连接所选点对，珊瑚色标记出现次数最多的非零差。';
        break;
      }
      case 'DC03': case 'DG03': case 'DG04': case 'DG06': case 'DG07':
      case 'DG08': case 'DG11': case 'DG13':
        planar(); break;
      case 'AN01': {
        const heights=list('coefficients').map(scalar), max=Math.max(...heights);
        keyed=true;
        aspect=2.5;
        heights.forEach((v,i)=>cell(pad+i*usable/n,1-pad-usable*v/max,usable/n,usable*v/max,'a','bin'+i));
        note='每个等宽区间上绘制所提交的非负高度，所有高度按同一尺度显示。';
        break;
      }
      case 'DS11': case 'EG08': case 'SQ08':
        signMatrix(list('matrix'));
        note=id==='EG08'?'矩阵按原行列排列，蓝格为 1，暗格为 0。':'按原顺序绘制符号，蓝格为 +1，暗格为 −1。';
        break;
      case 'SQ02': case 'R16': case 'R17': case 'R51': case 'R53':
        signMatrix([list('sequence')]);
        note='从左到右按下标排列符号，蓝格为 +1，暗格为 −1。';
        break;
      case 'R54': case 'R58': case 'R62':
        if (!retainedLattice(list('permutation'))) return null;
        break;
      case 'SQ04': case 'R32': case 'R22': {
        const values=list('permutation'), levels=id==='SQ04'?4:n;
        keyed=true;
        for (const [i,v] of values.entries()) dot(pos(i,values.length),1-pos(v,levels),'on',.011,'index'+i);
        aspect=2;
        note=id==='SQ04'?'横轴为序列下标，纵轴自下而上对应相位 1、i、−1、−i。':
          '从左到右按排列下标绘点，点的高度表示该位置的数值。';
        break;
      }
      case 'R42': case 'R43': case 'GO03': case 'GO04': {
        const side=id.startsWith('R')?Math.ceil(Math.sqrt(n)):n;
        if (id==='GO03') {
          for (const [r,c] of witness.white) dot(pos(c,n),pos(r,n),'a');
          for (const [r,c] of witness.black) dot(pos(c,n),pos(r,n),'b');
          note='列向右、行向下。蓝点表示白方皇后，金点表示黑方皇后。';
        } else {
          const pts=list('elements').map(v=>boardPoint(id==='GO04'?v:v-1,side));
          if (id==='GO04') pts.slice(1).forEach((p,i)=>seg(pts[i],p));
          pts.forEach(p=>dot(...p));
          note=id==='GO04'?'点表示访问过的格点，相邻线段按提交顺序连接马步。':'亮点表示所选的格点，横纵位置从题面的格点编号还原。';
        }
        break;
      }
      case 'DS02': case 'EG10':
        incidence(list('edges'),n);
        note='每行对应一个块或超边，每列对应一个顶点。蓝格表示该行包含该点。';
        break;
      case 'DS09': {
        const rounds=list('rounds');
        incidence(rounds.flat(),5*n);
        note='每行是一组五位球员，每列是一名球员。自上而下每 n 行组成一轮赛程。';
        break;
      }
      case 'EG07': {
        const adj=list('adjacency');
        for (let u=0;u<n;u++) for (const v of adj[u]) if (u<v) seg(ring(u),ring(v));
        for (let i=0;i<n;i++) dot(...ring(i));
        note='顶点按标签顺时针排布，线段表示邻接表中的无向边。';
        break;
      }
      case 'EG22': {
        const matchings=list('matchings');
        const w=usable/Math.max(n-1,1), h=usable/Math.max(matchings.length,1);
        matchings.forEach((matching,row)=>{
          const y=pad+(row+.75)*h;
          for (const [a,b] of matching) {
            els.push({t:'arc',k:'a'+els.length,x1:pad+a*w,x2:pad+b*w,y,h:.55*h*Math.abs(a-b)/Math.max(n-1,1),c:'a'});
            dot(pad+a*w,y,'on',.008); dot(pad+b*w,y,'on',.008);
          }
        });
        note='每行对应一种匹配，列位置是顶点编号。同一行中的弧连接属于该匹配的顶点对。';
        break;
      }
      case 'NT04':
        if (!expressionTree()) return null;
        break;
      case 'SP12': {
        const pts=list('points').map(row=>row.map(scalar));
        const vectors=pts.map(row=>{
          const norm=Math.hypot(...row);
          return row.map(x=>x/norm);
        });
        const w=usable/n;
        vectors.forEach((u,i)=>vectors.forEach((v,j)=>{
          let re=0, im=0;
          for (let k=0;k<3;k++) {re+=u[k]*v[k]+u[k+3]*v[k+3]; im+=u[k]*v[k+3]-u[k+3]*v[k];}
          const modulus=Math.hypot(re,im);
          if (modulus>0) dot(pos(j,n),pos(i,n),i===j?'off':'a',.32*w*modulus);
        }));
        note='第 i 行、第 j 列的圆点大小表示归一化复内积的模，对角线是每条直线与自身的比较。';
        break;
      }
      case 'CT09': {
        const rows=list('permutations');
        rows.forEach((row,i)=>row.forEach((v,j)=>dot(pos(j,n),pad+usable*(i+(n-v)/(n+1))/rows.length,'a',.008)));
        note='每条水平带对应一个排列，从左到右依次读取，带内高度表示元素值。';
        break;
      }
      default:
        showWitness = true;
        if (!reviewedView()) dataView();
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) return null;
    throw error;
  }
  if (!els.length || els.some(el=>Object.values(el).some(v=>typeof v==='number'&&!Number.isFinite(v)))) return null;
  const stage=practice.source==='sol_high' ? '官方 Sol' : practice.source;
  return {id,n,aspect,direction,objective:{zh:'公开目标值'},note:{zh:note},
    frames:[{stage,value:practice.objective,els,keyed,...(showWitness ? {witness} : {})}]};
}
