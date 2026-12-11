const COL = {on: '#eef3ff', off: 'rgba(180,200,240,.35)', line: 'rgba(170,190,230,.45)', hot: '#ff8a6b', a: '#9fd0ff', b: '#ffc98a'};
function fitCanvas(c) {
  const dpr = Math.min(2, devicePixelRatio || 1), r = c.getBoundingClientRect();
  c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {ctx, w: r.width, h: r.height};
}
function boxIn(aspect, x, y, w, h) { let H = h, W = H * aspect; if (W > w) { W = w; H = W / aspect; } return {ox: x + (w - W) / 2, oy: y + (h - H) / 2, W, H}; }
function drawEl(ctx, e, b, alpha, rs) {
  if (alpha <= .01) return;
  ctx.globalAlpha = Math.min(1, alpha);
  const X = v => b.ox + v * b.W, Y = v => b.oy + v * b.H, col = e.ink || COL[e.c] || COL.on;
  if (e.t === 'dot') {
    const r = Math.max(rs < .75 ? .9 : 1.4, e.r * b.H * (rs || 1)), x = X(e.x), y = Y(e.y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, col); g.addColorStop(.35, col); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = e.ink || '#fff'; ctx.beginPath(); ctx.arc(x, y, r * .5, 0, 6.2832); ctx.fill();
  } else if (e.t === 'circle') {
    ctx.strokeStyle = col; ctx.lineWidth = e.c === 'hot' ? 1.45 : 1.1;
    ctx.beginPath(); ctx.arc(X(e.x),Y(e.y),e.r*b.H,0,2*Math.PI); ctx.stroke();
  } else if (e.t === 'seg') {
    ctx.strokeStyle = col; ctx.lineWidth = e.c === 'hot' ? 1.5 : .9;
    ctx.beginPath(); ctx.moveTo(X(e.x1), Y(e.y1)); ctx.lineTo(X(e.x2), Y(e.y2)); ctx.stroke();
  } else if (e.t === 'arc') {
    const x1 = X(e.x1), x2 = X(e.x2);
    ctx.strokeStyle = col; ctx.lineWidth = e.c === 'hot' ? 2.2 : .9;
    ctx.beginPath(); ctx.ellipse((x1 + x2) / 2, Y(e.y), Math.max(.5, Math.abs(x2 - x1) / 2), Math.max(1, e.h * b.H), 0, Math.PI, 6.2832); ctx.stroke();
  } else if (e.t === 'cell') {
    ctx.fillStyle = e.c === 'off' ? 'rgba(180,200,240,.13)' : col;
    ctx.fillRect(X(e.x), Y(e.y), e.w * b.W, e.h * b.H);
  } else if (e.t === 'poly' && e.pts) {
    ctx.strokeStyle = COL[e.stroke] || COL.a; ctx.lineWidth = 1.3; ctx.beginPath();
    e.pts.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
const featuredIds = ['PK06', 'R22', 'SP06', 'GO04', 'PK15', 'R52', 'DG13', 'SP02', 'EG08', 'R11', 'AN01',
  'DS13', 'DG03', 'R62', 'R49', 'AC04'];
function skySlots(width, height, count) {
  const hero = document.getElementById('hero');
  const introBottom = hero.offsetTop + hero.offsetHeight;
  const bottom = height - 48;
  function row(left, right, top, end, number) {
    const step = (right - left) / number;
    const room = Math.max(1, end - top - 48);
    return Array.from({length:number}, (_,i) => ({
      x:left + i * step + 10, y:top + 4, w:step - 20, h:room
    }));
  }
  if (width <= 980) {
    const top = introBottom + 16;
    if (count <= 2) return row(10,width-10,top,bottom,count || 1);
    const columns = width >= 680 ? 3 : 2;
    const rows = Math.ceil(Math.min(count,6)/columns);
    const band = (bottom-top)/rows;
    return Array.from({length:rows},(_,i)=>row(10,width-10,top+i*band,top+(i+1)*band,
      Math.min(columns,count-i*columns))).flat();
  }
  const left = hero.offsetLeft + hero.offsetWidth + 20;
  const top = Math.max(76, height * .10);
  const lower = Math.max(introBottom + 20, height * .67);
  const middle = (top + lower) / 2;
  if (count <= 2) return [...row(left,width-16,top,middle,1), ...row(left,width-16,middle,lower,1)];
  const columns = width-left >= 590 ? 3 : 2;
  const slots = [...row(left,width-16,top,middle,columns), ...row(left,width-16,middle,lower,columns),
    ...row(16,width-16,lower,bottom,4)];
  if (columns === 3 && lower-introBottom >= 190) {
    slots.push(...row(hero.offsetLeft,left-40,introBottom+28,lower-8,1));
  }
  return slots;
}
function order(fam) {
  // Round 19 starts with greedy, then compares the other methods from worst to best.
  const archive = fam.frames.filter(frame => frame.archived);
  if (!archive.length) return fam.frames;
  const greedy = archive.find(frame => frame.stage === 'Archive G') || archive[0];
  const rest = archive.filter(frame => frame !== greedy).sort((a,b) =>
    fam.direction === 'max' ? a.num - b.num : b.num - a.num);
  return [greedy, ...rest, ...fam.frames.filter(frame => !frame.archived)];
}
function bandLight(v) { if (v == null) return '#b9c3da'; if (v < 40) return '#ff9a8f'; if (v < 50) return '#ffb27f'; if (v === 50) return '#f3c96b'; if (v <= 65) return '#7fe0e6'; return '#a9c6ff'; }
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); }
const skyRandom = hash('Math Witness sky');
const BG = Array.from({length: 420}, () => ({x: skyRandom(), y: Math.pow(skyRandom(), 1.3), r: skyRandom() * 1.1 + .25, tw: skyRandom() * 6.28}));
function drawSkyBackground(ctx,w,h,now) {
  for (const s of BG) {
    const a = (.36 + .32 * Math.sin(now / 1100 + s.tw)) * (1 - s.y * .55);
    ctx.fillStyle = `rgba(222,232,255,${a})`;
    ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 6.2832); ctx.fill();
  }
}
