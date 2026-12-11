/* Turn a verified public return value into Round 19 canvas primitives.
   The drawing describes one terminal object. Scores and objective values come from the feed. */
function officialConstruction(id, practice, direction, view, sharedRadius = 0) {
  if (!Number.isInteger(practice?.public_n) || practice.public_n <= 0 ||
      practice.objective == null || practice.witness == null) return null;
  const n = practice.public_n;
  const payload = practice.witness;
  // A per-size JSON submission wraps a sequence or expression in an object.
  const witness = (Array.isArray(payload.construction) || typeof payload.construction === 'string') &&
    Object.keys(payload).length === 1
    ? payload.construction : payload;
  const els = [];
  let aspect = 1;
  let note = '';
  let keyed = false;
  let showWitness = false;
  let drawingKind = "family";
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
    const kind = typeof view === 'string' ? view : view?.kind;
    const fields = {points_2d:'points', path_2d:'points', binary_matrix:'matrix',
      sign_matrix:'matrix', integer_set:'elements', undirected_graph:'edges',
      numeric_sequence:'sequence', block_incidence:'blocks'};
    if (!Object.hasOwn(fields,kind)) return false;
    const field = view?.field ?? fields[kind];
    const rows = view?.field === undefined && Array.isArray(witness) ? witness
      : Object.hasOwn(payload,field) ? payload[field] : null;
    if (!Array.isArray(rows)) return false;

    // A bounded window keeps an unusually large valid witness usable in the atlas.
    // A cropped view always describes the window; the objective covers the full witness.
    const number = value => {
      if (typeof value==='number') return value;
      if (typeof value!=='string' || !/^-?\d+(?:\.\d+|\/[1-9]\d*)?$/.test(value)) return NaN;
      return scalar(value);
    };
    const shown = rows.slice(0,512);
    function windowNote(count) {
      return count < rows.length ? ' Showing the first '+count+' of '+rows.length+' entries.' : '';
    }
    if (kind === 'undirected_graph') {
      const vertices = witness.n ?? n;
      if (!Number.isSafeInteger(vertices) || vertices < 1) return false;
      const count = Math.min(vertices,128);
      const edges = rows.slice(0,1024);
      if (!edges.every(pair=>Array.isArray(pair) && pair.length===2 &&
            pair.every(i=>Number.isSafeInteger(i) && i>=0 && i<vertices) && pair[0]!==pair[1])) return false;
      const point=i=>[.5+.42*Math.sin(2*Math.PI*i/count),.5-.42*Math.cos(2*Math.PI*i/count)];
      for (const [a,b] of edges) if (a<count && b<count) seg(point(a),point(b));
      for (let i=0;i<count;i++) dot(...point(i),'on',.009);
      note='Vertices follow their labels around the circle. Segments are submitted undirected edges.';
      if (count<vertices || edges.length<rows.length)
        note+=' Showing vertices 0–'+(count-1)+' and their edges among the first '+edges.length+' of '+rows.length+' submitted edges.';
      return true;
    }
    if (!shown.length) return false;
    if (kind === 'points_2d' || kind === 'path_2d') {
      if (!shown.every(p=>Array.isArray(p) && p.length===2 && p.every(v=>Number.isFinite(number(v))))) return false;
      const points=fitPoints(shown.map(p=>p.map(number)));
      if (kind==='path_2d') for (let i=1;i<points.length;i++) seg(points[i-1],points[i]);
      for (const point of points) dot(...point);
      note='Both axes use the same scale.'+(kind==='path_2d' ? ' Segments connect consecutive submitted points.' : ' Each dot is a submitted point.')+windowNote(points.length);
      return true;
    }
    if (kind === 'binary_matrix' || kind === 'sign_matrix') {
      const matrix=rows.slice(0,64), width=matrix[0]?.length;
      const low=kind==='binary_matrix' ? 0 : -1;
      if (!width || !matrix.every(row=>Array.isArray(row) && row.length===width &&
          row.slice(0,64).every(v=>v===low || v===1))) return false;
      signMatrix(matrix.map(row=>row.slice(0,64)));
      note='Rows and columns follow the submitted order. Blue cells are 1 and dark cells are '+low+'.';
      if (width>64 || rows.length>64) note+=' Showing the top-left '+matrix.length+' × '+Math.min(width,64)+' of '+rows.length+' × '+width+' cells.';
      return true;
    }
    if (kind==='block_incidence') {
      const blocks=rows.slice(0,64), cols=Math.min(n,64);
      if (!blocks.every(block=>Array.isArray(block) && block.every(i=>Number.isSafeInteger(i) && i>=0 && i<n))) return false;
      incidence(blocks.map(block=>[...new Set(block.filter(i=>i<cols))]),cols);
      note='Rows are submitted blocks. A blue cell marks membership of the zero-indexed column.';
      if (n>64 || rows.length>64) note+=' Showing the top-left '+blocks.length+' × '+cols+' of '+rows.length+' × '+n+' positions.';
      return true;
    }
    if (kind==='integer_set') {
      if (!shown.every(Number.isSafeInteger)) return false;
      subsets(shown,Math.min(...shown),Math.max(...shown));
      note='Positions on the number line are proportional to the submitted values.'+windowNote(shown.length);
      return true;
    }
    const values=shown.map(number);
    if (!values.every(Number.isFinite)) return false;
    const lo=Math.min(...values), hi=Math.max(...values);
    const points=values.map((v,i)=>[pos(i,values.length),hi===lo ? .5 : 1-pad-usable*(v-lo)/(hi-lo)]);
    aspect=2.4;
    for (let i=1;i<points.length;i++) seg(points[i-1],points[i]);
    for (const point of points) dot(...point);
    note='The horizontal axis is the submitted index. Height is the value; adjacent samples are connected.'+windowNote(values.length);
    return true;
  }
  function dataView() {
    const nodes = [];
    const stack = [{value:witness, parent:-1, depth:0}];
    while (stack.length && nodes.length < 48) {
      const node = stack.pop();
      const index = nodes.push(node)-1;
      if (node.value && typeof node.value === 'object') {
        const children = [];
        for (const key in node.value) {
          if (Object.hasOwn(node.value,key)) children.push(node.value[key]);
          if (children.length===48) break;
        }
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
      const color = value && typeof value === 'object' ? 'a' : typeof value === 'number' && value < 0 ? 'hot' : 'on';
      dot(...point(node,index),color,.008+.012*magnitude(value)/maxMagnitude);
    });
    aspect=2.2;
    note='Blue nodes represent containers. Edges show containment. Larger dots indicate larger absolute values; coral marks negative values. The view shows up to 48 entries. The objective uses the entire construction.';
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
    note='The checker applies the acceptance rule in the submitted order. Bright points were retained and dim points were skipped.';
    if (id==='R62') note+='Line links to keep points in two distinct directions.';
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
        throw Error('The list of units does not match the verified target');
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
    note=id==='DG07' && practice.unit_edges ? n+' points and '+practice.unit_edges.length+' exactly verified unit-distance pairs.' : id==='DG03' ? 'Each bright dot shows a selected lattice point in isometric projection. Distinct points can have the same projection.'
      : id==='DG13' ? 'Bright dots are selected lattice points. Each submitted line segment connects its two outermost incident points.'
      : 'The submitted points use the same scale on both axes.';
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
    note='Read the expression tree from top to bottom. White represents the constant 1, blue addition and coral multiplication.';
    return true;
  }
  // These IDs name published mathematical encodings, never example constructions.
  try {
    // An explicit family contract selects the shared view. Historical families keep their specialized drawings.
    switch (view == null ? id : null) {
      case 'AC04': case 'AC06': case 'AC11': case 'AC12': case 'AC13': case 'AC14':
      case 'R01': case 'R06': case 'R45': case 'R46': case 'AN02': {
        const xs=list('elements');
        const low=['AC04','AC11','AN02'].includes(id) ? 0 : 1;
        const high=id==='AN02' ? 2*n-1 : ['AC04','AC11','AC12'].includes(id) ? Math.max(...xs) : n;
        subsets(xs,low,high);
        showWitness=id==='R45';
        note='The selected integers appear at their actual positions on the number line.';
        break;
      }
      case 'AC03':
        subsets(witness.marks,0,n);
        showWitness=true;
        note='Each point marks a position on the sparse ruler from 0 to n.';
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
        note='The coral outline is the container. Each blue square uses the submitted center, side length and rotation.';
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
        note=id==='PK06' ? 'The coral circle is the container. Blue disks use the submitted centers and radii 1 through n.'
          : 'Coral is the disk to cover, blue is the submitted unit disc.';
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
        note='Vertices are numbered around the circle. Lines are the undirected edges in the construction.';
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
        note='The view reconstructs the unit sphere from stereographic coordinates and projects along the z-axis. Blue points lie in the northern hemisphere and gold points in the southern hemisphere.';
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
        note=id==='SP02' ? 'The view shows the first 24 unit directions at most. Dot size gives the absolute inner product. Coral indicates a negative value. The objective uses all directions.'
          : 'The view shows up to 24 lines. Dot size gives the absolute inner product of their unit representative vectors. The objective uses all lines.';
        break;
      }
      case 'R03': case 'DS13': case 'R52': {
        const xs=id==='R52'?list('signs').flatMap((v,i)=>v===1?[i]:[]):list('elements');
        circularSet(id==='R03'?xs.map(x=>x%n):xs);
        note='Residues modulo n run clockwise from the top. Bright points mark selected residues.';
        if (id==='R52' || id==='DS13') note+='Sine link selected point pairs, most frequent non-zero differences in coral colour markers.';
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
        note='Each equal-width bin shows its submitted nonnegative height on a common scale.';
        break;
      }
      case 'DS11': case 'EG08': case 'SQ08':
        signMatrix(list('matrix'));
        note=id==='EG08'?'The matrix retains its row and column order. Blue is 1 and dark is 0.':'Symbols follow the submitted order. Blue is +1 and dark is −1.';
        break;
      case 'SQ02': case 'R16': case 'R17': case 'R51': case 'R53':
        signMatrix([list('sequence')]);
        note='Symbols run from left to right in index order. Blue is +1 and dark is −1.';
        break;
      case 'R54': case 'R58': case 'R62':
        if (!retainedLattice(list('permutation'))) return null;
        break;
      case 'SQ04': case 'R32': case 'R22': {
        const values=list('permutation'), levels=id==='SQ04'?4:n;
        keyed=true;
        for (const [i,v] of values.entries()) dot(pos(i,values.length),1-pos(v,levels),'on',.011,'index'+i);
        aspect=2;
        note=id==='SQ04'?'The horizontal axis is the sequence index. From bottom to top, the phases are 1, i, −1 and −i.':
          'Positions run from left to right. Height gives the value at each position.';
        break;
      }
      case 'R42': case 'R43': case 'GO03': case 'GO04': {
        const side=id.startsWith('R')?Math.ceil(Math.sqrt(n)):n;
        if (id==='GO03') {
          for (const [r,c] of witness.white) dot(pos(c,n),pos(r,n),'a');
          for (const [r,c] of witness.black) dot(pos(c,n),pos(r,n),'b');
          note='Columns run rightward and rows downward. Blue dots are white queens and gold dots are black queens.';
        } else {
          const pts=list('elements').map(v=>boardPoint(id==='GO04'?v:v-1,side));
          if (id==='GO04') pts.slice(1).forEach((p,i)=>seg(pts[i],p));
          pts.forEach(p=>dot(...p));
          note=id==='GO04'?'Point denotes the visited grid, and adjacent sections are connected to steps in the order of submission.':'Bright spot means the selected grid, with a horizontal position reverting from the top of the theme.';
        }
        break;
      }
      case 'DS02': case 'EG10':
        incidence(list('edges'),n);
        note='Rows are blocks or hyperedges and columns are vertices. A blue cell marks membership.';
        break;
      case 'DS09': {
        const rounds=list('rounds');
        incidence(rounds.flat(),5*n);
        note='Each row is a group of five players and each column a player. Every n consecutive rows make one round.';
        break;
      }
      case 'EG07': {
        const adj=list('adjacency');
        for (let u=0;u<n;u++) for (const v of adj[u]) if (u<v) seg(ring(u),ring(v));
        for (let i=0;i<n;i++) dot(...ring(i));
        note='Vertices run clockwise in label order. Lines show the undirected edges in the adjacency list.';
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
        note='Each row is a matching. Arcs join matched vertices, arranged by vertex number.';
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
        note='Dot size in row i and column j gives the magnitude of the normalized complex inner product. A diagonal entry compares a line with itself.';
        break;
      }
      case 'CT09': {
        const rows=list('permutations');
        rows.forEach((row,i)=>row.forEach((v,j)=>dot(pos(j,n),pad+usable*(i+(n-v)/(n+1))/rows.length,'a',.008)));
        note='Each horizontal band shows one permutation. Read it from left to right. Height gives the element value.';
        break;
      }
      default:
        showWitness = true;
        if (reviewedView()) {
          drawingKind=typeof view==='string' ? view : view.kind;
        } else {
          drawingKind="json_structure";
          dataView();
          note=(view ? 'The declared view does not fit this witness. ' : '')+'JSON structure view. '+note;
        }
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) return null;
    throw error;
  }
  if (!els.length || els.some(el=>Object.values(el).some(v=>typeof v==='number'&&!Number.isFinite(v)))) return null;
  const stage=practice.source==='sol_high' ? 'Official Sol' : practice.source;
  return {id,n,aspect,direction,drawingKind,objective:{zh:'Open Target Values'},note:{zh:note},
    frames:[{stage,value:practice.objective,els,keyed,...(showWitness ? {witness} : {})}]};
}
