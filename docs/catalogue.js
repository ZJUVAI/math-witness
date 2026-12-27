'use strict';

// Families stay together even when two instances have different subject tags.
const atlasRegions = [
  ['DG R42 YA09 YC07', 'Discrete geometry', 'Place points in space or on a grid subject to distance, incidence and general-position constraints.'],
  ['EG YB01', 'Extremal graphs', 'Construct graphs that optimize an objective while avoiding a forbidden subgraph or coloring pattern.'],
  ['CT YB04', 'Codes and designs', 'Choose codewords to balance code size, separation and covering radius.'],
  ['NT YB02 ZD01', 'Number theory', 'Choose integers while leaving at least one residue class free for every prime.'],
  ['AC NX ZD02', 'Additive combinatorics', 'Construct sets with prescribed sums, differences or arithmetic progressions.'],
  ['AN FA', 'Analysis', 'Control peaks, correlations and inequalities using measures, polynomials and discrete functions.'],
  ['NA', 'Numerical analysis', 'Choose nodes and weights for integration or interpolation, or find a shorter formula for matrix multiplication.'],
  ['GO', 'Boards and graphs', 'Arrange pieces and trace paths on a board subject to attack and adjacency rules.'],
  ['GX GD YA04 YB03 ZO03 ZO04', 'Graph theory', 'Design sparse networks, color vertices and study how paths and cycles fit inside graphs.'],
  ['SQ AX', 'Sequences', 'Choose signs to control autocorrelation, sidelobes or the order of a polynomial zero.'],
  ['BC CN CS ML YA02', 'Algorithms and complexity', 'Construct Boolean functions, networks, short programs or classifiers under size and accuracy constraints.'],
  ['DS CD DX31 YC02 ZS02 ZS03', 'Combinatorial designs', 'Arrange blocks, groups or matrices to control intersections and balance coverage.'],
  ['SP YC06', 'Spheres and lines', 'Place points in high-dimensional space to maximize separation or control coverage.'],
  ['PK CG YD01', 'Packing and covering', 'Fit disks, squares, cubes and tetrahedra into containers or periodic cells as tightly as possible.'],
  ['SC', 'Social choice', 'Design preference systems and two-sided markets.'],
  ['PR YB06', 'Probability and games', 'Choose distributions and coordinate strategies when players have limited information.'],
  ['DC EC02', 'Discrepancy', 'Color elements or place points to minimize imbalance across specified subsets.'],
  ['DT', 'Orders and permutations', 'Write a short word that contains every permutation in the prescribed way.'],
  ['FG', 'Finite geometry', 'Arrange points over finite fields under restrictions on collinearity and completeness.'],
  ['PH03 PH04 PH05', 'Quantum information', 'Design measurements, quantum codes and configurations of directions with constrained overlaps.'],
  ['OR EC ET YA01 YA03 YA06 YA08 ZO01 ZO02', 'Operations research', 'Plan routes, assignments and schedules under capacity, cost and timing constraints.'],
  ['CH PH YC03 YC04', 'Chemical and physical systems', 'Place atoms or assign spins to minimize energy or maximize contacts.'],
  ['EE EL YC05 ZS01', 'Electrical engineering', 'Design logic circuits, signal constellations and communication networks with limited resources.'],
  ['DX', 'Discrete dynamics', 'Construct periodic and moving patterns under local rules on an infinite grid.'],
  ['EN ME', 'Energy and mechanics', 'Distribute loads and place turbines or supports to improve efficiency and stability.']
];

const familyTitles = {
 PR10:'Uniform orders', CT23:'Constant-weight codes', EE08:'Shared lookup tables', EE06:'Signal constellations',
  DG01:'Heilbronn triangles in a square', DG12:'No three in line', DG16:'Cospherical and coplanar fives',
  DG17:'Convex heptagons', DG18:'Moser cube', DG19:'Opaque square barrier', DG21:'Heilbronn triangles in a triangle', DG20:'Unit distances in the plane', DS14:'Strength-three covering arrays', GX21:'Regular graphs of prescribed girth',
  EG22:'Ramsey graphs', EG23:'Multicolor triangle avoidance', EG24:'Sunflower-free triples', EG25:'Transitive subtournaments',
  CT14:'Trifferent codes', CT15:'Distance-six binary codes', CT16:'Independent words on cycle powers',
  CT17:'Non-overlapping binary codes', CT18:'Constant-dimension codes', CT19:'Football pools',
  CT21:'Single-deletion codes', CT22:'Optical pulse trains',
  AC15:'Golomb rulers', AC16:'Sum-free partitions', AC17:'Small Sidon subsets', AC18:'Monochromatic progressions',
  AN03:'Minimum overlap', AN04:'Maximin overlap', AN05:'Complex power sums', AN06:'Fourier entropy',
  AN07:'Centered maximal inequality', FA05:'Vector and sign optimization', AX11:'Littlewood polynomials',
  BC01:'Boolean sensitivity', CD06:'Latin square intercalates', CD07:'Cancellative pairs',
  CS02:'Reset words', DC05:'Homogeneous discrepancy', DS03:'Strength-four covering arrays', GX20:'Induced paths in hypercubes', DS13:'Covering designs',
  EC01:'Forest harvest planning', EE01:'Median filter network', EE05:'Unsplittable traffic', EE06:'Signal constellations', EE07:'PCB line balancing',
  FG05:'Affine cap sets', FG08:'Complete projective arcs', GO07:'Induced board routes',
  GX08:'Broadcast networks', GX10:'Path inducibility', GX13:'Hypercube spanners', GX15:'Induced cube cycles',
  GX16:'High-girth cubic graphs', GX17:'Triangle-free digraphs',
  NA02:'Matrix multiplication', NA03:'Periodic cubature', NA04:'Positive square cubature', NA06:'Maximin Latin hypercubes',
  OR02:'Quadratic assignment', OR04:'Depot routing', OR05:'Maximum cut', OR06:'Ring demands',
  OR08:'TSP relaxation gap', OR11:'Overlapping quotas', OR12:'Open-pit scheduling', OR14:'Site staffing', OR15:'Double round robin',
  PH01:'Coulomb energy on a sphere', PH04:'One-error quantum codes', PH05:'Uncolourable directions',
  PK22:'Disk packing in a circle', PK24:'Squares in a square', PK25:'Periodic tetrahedron packing', PK27:'Rigid cube packing',
  PR03:'Parallel CHSH games', PR06:'Four-draw contest', PR07:'Two stacks of hats', PR08:'Monochromatic samples',
  PR09:'Sum and difference entropy', SC01:'Preference domains',
  SP14:'Periodic ball packing', SP16:'Spherical cap covering', SQ01:'Autocorrelation energy'
};

function mountCatalogue(){
  const areas = new Map(), byCode = new Map(), owners = new Map();
  for(const [codes,name,intro] of atlasRegions){
    const [id,...others]=codes.split(' ');
    areas.set(id,{id,name,intro});
    for(const code of [id,...others])byCode.set(code,id);
  }
  for(const t of challenge){
    if(owners.has(t.family||t.f))continue;
    const id=byCode.get(t.f)||byCode.get(t.f.replace(/\d+$/,''))||'field-'+encodeURIComponent(t.field);
    if(!areas.has(id))areas.set(id,{id,name:t.field,intro:''});
    owners.set(t.family||t.f,id);
  }
  const field=$('atlas-field'), index=$('atlas-index'), gallery=$('gallery'), table=$('atlasTable');
  const used=new Set(owners.values());
  for(const a of areas.values())if(used.has(a.id))field.add(new Option(a.name,a.id));
  const browse=$('browse-areas');
  browse.onclick=()=>browse.setAttribute('aria-expanded',browse.getAttribute('aria-expanded')!=='true');
  const title=t=>familyTitles[t.f]||t.title;
  function summary(rows){
    const count=families(rows);
    return count+(count===1?' family · ':' families · ')+rows.length+(rows.length===1?' instance':' instances');
  }
  const coverage=new Set(challenge.map(t=>owners.get(t.family||t.f)));
  for(const [n,text] of [[challenge.length,'Scored challenges'],[families(challenge),'Problem families'],[coverage.size,'Subject areas']]){
    const div=node('div','',$('stats'));node('dt',n,div);node('dd',text,div);
  }
  let cards=true;
  function showCards(box,a,groups){
    const side=node('div','',box);side.className='r-side';
    node('h3',a.name,side);
    if(a.intro)node('p',a.intro,side).className='r-intro';
    const counts=node('p','',side);counts.className='r-stats';
    node('b',groups.size,counts);
    const total=[...groups.values()].flat().length;
    counts.append(groups.size===1?' family · ':' families · ',total+(total===1?' instance':' instances'));
    const demo=[...groups.values()].flat().find(t=>['DG01-47','YA09-40','OR04-335','GO03-29','PK22-55'].includes(t.id));
    if(demo){
      const play=node('button','▶  '+demo.id+' · Watch search',side);
      play.className='watch-search';play.dataset.demo=demo.id;
    }
    const grid=node('ul','',box);grid.className='r-stars';grid.id='stars-'+a.id;
    for(const list of groups.values()){
      const t=list[0],star=node('li','',grid);star.className='star';
      viewer.card(star,t,null,null,title(t));
    }
  }

  function showTable(box,a,groups){
    node('h3',a.name,box);
    const scroll=node('div','',box);scroll.className='scroll';scroll.tabIndex=0;
    const grid=node('table','',scroll);grid.setAttribute('aria-label',a.name);
    const header=node('tr','',node('thead','',grid));
    for(const label of ['Problem','Instance','Grade','Search Base','Reference','Best verified','Bound','Bound gap','Sol · 10 min','Points'])node('th',label,header);
    const body=node('tbody','',grid);
    for(const list of groups.values()){
      let t=list[0];
      const row=node('tr','',body),cell=node('td','',row),instance=node('td','',row);
      node('button',t.f+'  '+title(t),cell);
      const meta=node('small','',cell);
      row.onclick=e=>{if(!e.target.closest('select'))openTask(t)};
      if(list.length>1){
        const select=node('select','',instance);
        select.setAttribute('aria-label',t.f+' instance');
        for(const item of list)select.add(new Option(item.id,item.id));
        select.onchange=()=>{t=lookup(select.value);update()};
      }else instance.textContent=t.id;
      function update(){
        meta.textContent=t.dir==='max'?'Maximize':'Minimize';
        while(row.cells.length>2)row.deleteCell(-1);
        for(const v of [t.grade,short(t.l),t.grade==='C'?'—':short(t.s),short(t.w),t.t?short(t.t):(t.id.startsWith('AC18')?'Symbolic':'Finite only'),t.room,short(t.x),t.points])node('td',v,row);
        if(t.group==='Challenge'&&t.result==='Above')referenceMark(row.cells[8]);
        else if(t.result==='Below')node('small','Below ref.',row.cells[8]);
      }
      row.refreshResult=()=>{if(row.isConnected)update()};
      update();
    }
  }
  function render(){
    const term=$('search').value.trim().toLowerCase();
    const rows=challenge.filter(t=>{
      const area=areas.get(owners.get(t.family||t.f));
      return (!field.value||area.id===field.value)&&[t.id,t.title,title(t),t.field,area.name].join(' ').toLowerCase().includes(term);
    }).sort((a,b)=>Number(coreIds.has(b.id))-Number(coreIds.has(a.id)));
    viewer.clear(gallery);table.replaceChildren();index.replaceChildren();
    gallery.hidden=!cards;table.hidden=cards;
    if(!cards)standings.catalog().catch(standings.catalogError);
    $('cards-mode').hidden=cards;$('table-mode').hidden=!cards;
    $('totals').textContent=summary(rows);
    $('range').textContent=rows.length?'':'No matches. Try another area or search term.';
    $('range').hidden=!!rows.length;
    browse.hidden=index.hidden=!rows.length;
    for(const a of areas.values()){
      const groups=new Map();
      for(const t of rows.filter(t=>owners.get(t.family||t.f)===a.id).sort((x,y)=>x.f.localeCompare(y.f))){
        if(!groups.has(t.family||t.f))groups.set(t.family||t.f,[]);
        groups.get(t.family||t.f).push(t);
      }
      if(!groups.size)continue;
      const box=node('div','',cards?gallery:table);
      box.className=cards?'region':'table-region';box.id='r-'+a.id;
      const link=node('a',a.name,index);link.href='#'+box.id;
      node('small',groups.size,link);
      if(cards)showCards(box,a,groups);
      else showTable(box,a,groups);
    }
  }
  field.onchange=render;$('search').oninput=render;
  $('cards-mode').onclick=()=>{cards=true;render()};
  $('table-mode').onclick=()=>{cards=false;render()};
  render();
}

// Only mounted family cards participate in lookahead. Profile entries use
// the same visible queue without fetching other submissions.
function createCardLoader(visible,load){
 // Near cards only warm the verified asset cache. Drawing and metadata
 // updates stay with the viewport observer, including on a standings change.
 const nearby=new Set(), waiting=new Set(), warming=new Set();
 const viewportLimit=16, aheadLimit=5;
 const allowAhead=location.protocol!=='file:'&&!navigator.connection?.saveData&&
   !['slow-2g','2g'].includes(navigator.connection?.effectiveType);
 let lastY=scrollY,down=true,started=false,scheduled=false,foreground=0;
 function schedule(){
  if(scheduled)return;
  scheduled=true;
  requestAnimationFrame(pump);
 }
 function pump(){
  scheduled=false;
  if(document.hidden)return;
  if(lastY!==scrollY){down=scrollY>lastY;lastY=scrollY}
  for(const el of waiting){
   if(foreground>=viewportLimit)break;
   waiting.delete(el);
   if(visible.has(el)&&el.isConnected)requestCard(el);
  }
  if(!started||!allowAhead||waiting.size||foreground>=viewportLimit||document.querySelector('dialog[open]')||
     !document.documentElement.dataset.standingsRevision||warming.size>=aheadLimit)return;
  const next=[];
  for(const el of nearby){
   if(!el.isConnected||visible.has(el)||warming.has(el)||el.warmRevision===el.task.revision)continue;
   const rect=el.getBoundingClientRect();
   const ahead=down?rect.top-innerHeight:-rect.bottom;
   next.push([ahead>=0?ahead:innerHeight*2+Math.abs(ahead),el]);
  }
  next.sort((a,b)=>a[0]-b[0]);
  for(const [,el] of next){
   if(warming.size>=aheadLimit)break;
   warm(el);
  }
 }
 async function warm(el){
  warming.add(el);
  try{
   const scene=await load(el.task,'leader',{background:true,needed:()=>
    nearby.has(el)&&!visible.has(el)&&el.isConnected&&!document.hidden&&!document.querySelector('dialog[open]')});
   if(scene)el.warmRevision=scene.task.revision;
  }catch{
   // A failed speculative fetch must not replace the card's caption or
   // spin in a retry loop. Normal viewport loading can try again.
   nearby.delete(el);
   if(!el.task.view)nearby.clear();
  }finally{warming.delete(el);schedule()}
 }
 function requestCard(el){
  const token=el.requestToken;
  const current=()=>el.requestToken===token&&visible.has(el);
  foreground++;
  load(el.task,el.entry||'leader',{needed:current}).then(scene=>{
   if(scene&&current()&&scene.task.revision===el.task.revision){
    visible.set(el,scene);
    el.warmRevision=scene.task.revision;
   }
  }).catch(()=>{
   if(current()&&!visible.get(el))el.lastChild.textContent='Unable to load · open to retry';
  }).finally(()=>{foreground--;schedule()});
 }
 function enqueue(el){
  el.requestToken={};
  visible.set(el,null);
  waiting.add(el);
  schedule();
 }
 const watch=new IntersectionObserver(es=>{
  for(const {target,isIntersecting} of es){
   if(!isIntersecting||!target.isConnected){
    visible.delete(target);waiting.delete(target);continue;
   }
   if(target.dataset.family)started=true;
   enqueue(target);
  }
 });
 const margin=Math.min(1600,Math.ceil(innerHeight*1.6));
 const approach=allowAhead?new IntersectionObserver(es=>{
  for(const {target,isIntersecting} of es){
   if(isIntersecting&&target.isConnected)nearby.add(target);
   else{nearby.delete(target);delete target.warmRevision}
  }
  if(started)schedule();
 },{rootMargin:margin+'px 0px'}):null;
 function prepareAtlas(){
  if(!allowAhead||started||document.hidden||document.querySelector('dialog[open]')||
     !document.documentElement.dataset.standingsRevision)return;
  started=true;
  if(!visible.size){
   // Prime just the first screen, even when it is far below the hero.
   const first=document.querySelectorAll('#gallery .constellation');
   for(let i=0;i<Math.min(first.length,innerWidth<760?8:16);i++)nearby.add(first[i]);
  }
  schedule();
 }
 if(allowAhead){
  const link=document.querySelector('a[href="#problems"]');
  for(const event of ['pointerenter','focus'])link?.addEventListener(event,prepareAtlas);
  // A direct leaderboard visit does not opt into construction downloads.
  function approaching(){
   if(!started&&$('gallery').getBoundingClientRect().top<innerHeight*2.5)prepareAtlas();
  }
  addEventListener('wheel',e=>{if(e.deltaY>0)approaching()},{passive:true});
  addEventListener('touchmove',approaching,{passive:true});
  addEventListener('keydown',e=>{if(['PageDown','ArrowDown',' '].includes(e.key))approaching()});
  document.addEventListener('close',schedule,true);
  // Let both opening animations finish downloading before idle work.
  addEventListener('coverbuffered',()=>{
   const idle=()=>{if(!location.hash&&scrollY===0)prepareAtlas()};
   if(window.requestIdleCallback)requestIdleCallback(idle);
   else setTimeout(idle,100);
  },{once:true});
 }
 document.addEventListener('visibilitychange',schedule);
 return {
  enqueue,
  observe(el){
   watch.observe(el);
   if(el.dataset.family)approach?.observe(el);
  },
  unobserve(el){
   watch.unobserve(el);approach?.unobserve(el);
   nearby.delete(el);waiting.delete(el);visible.delete(el);
  }
 };
}
