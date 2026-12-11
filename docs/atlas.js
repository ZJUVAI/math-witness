(async () => {
'use strict';
const pilot = await loadAtlasSnapshot();
const sortedItems = atlas => atlas.items.slice().sort((a,b) => a.id.localeCompare(b.id,'en',{numeric:true}));
let D = publicAtlas(pilot, bandLight), F = D.frames;
let items = sortedItems(D), byId = new Map(items.map(it=>[it.id,it]));
const METHODS = {G: 'Randomized greedy', L: 'Local search', S: 'Structured construction', M: 'Multi-start search'};
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = motionPreference.matches;
motionPreference.addEventListener('change', event => { reduced = event.matches; });
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const SKY_INTRO_MS = 1700, SKY_STAGGER_MS = 140;
const FRAME_HOLD_MS = 1300, FRAME_TRANSITION_MS = 900;
const FRAME_INTERVAL_MS = FRAME_HOLD_MS + FRAME_TRANSITION_MS;
// Eight desktop stars finish assembling before the first shared beat starts.
const skyIntroStart = performance.now();
const atlasPlaybackStart = skyIntroStart + SKY_INTRO_MS + 7 * SKY_STAGGER_MS;
function playbackTiming(now, start = atlasPlaybackStart) {
  const elapsed = Math.max(0, now - start);
  const within = elapsed % FRAME_INTERVAL_MS;
  return {
    beat: Math.floor(elapsed / FRAME_INTERVAL_MS),
    transition: ease(Math.max(0, (within - FRAME_HOLD_MS) / FRAME_TRANSITION_MS))
  };
}
const fmt = v => v == null ? '—' : v.toFixed(2);
let configBoardIndex = 0, configCurveKey = null, configModal = null;
function band(v) { if (v == null) return 'var(--untested)'; if (v < 40) return 'var(--loss)'; if (v < 50) return 'var(--under)'; if (v === 50) return 'var(--tie)'; if (v <= 65) return 'var(--over)'; return 'var(--strong)'; }

/* ---------------- construction renderer ---------------- */
const COL = {on: '#eef3ff', off: 'rgba(180,200,240,.35)', line: 'rgba(170,190,230,.45)', hot: '#ff8a6b', a: '#9fd0ff', b: '#ffc98a'};
const NUMK = {dot: ['x', 'y', 'r'], seg: ['x1', 'y1', 'x2', 'y2'], arc: ['x1', 'x2', 'y', 'h'], cell: ['x', 'y', 'w', 'h']};
function order(fam) {
  // Round 19 starts with greedy, then compares the other methods from worst to best.
  const archive = fam.frames.filter(frame => frame.archived);
  if (!archive.length) return fam.frames;
  const greedy = archive.find(frame => frame.stage === 'Archive G') || archive[0];
  const rest = archive.filter(frame => frame !== greedy).sort((a,b) =>
    fam.direction === 'max' ? a.num - b.num : b.num - a.num);
  return [greedy, ...rest, ...fam.frames.filter(frame => !frame.archived)];
}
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
    const r = Math.max(1.4, e.r * b.H * (rs || 1)), x = X(e.x), y = Y(e.y);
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
function lerpEl(a, b, t) { const o = {...b}; for (const k of NUMK[b.t] || []) if (k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; }
const keyedFrames = new WeakMap();
function keyedElements(frame) {
  if (!keyedFrames.has(frame)) keyedFrames.set(frame,new Map(frame.els.map(e => [e.k,e])));
  return keyedFrames.get(frame);
}
function drawPlayback(ctx, seq, p, b, alpha, rs, now) {
  const A = seq[p.i], B = seq[p.next], t = p.t;
  if (A.ghostId) {
    ctx.save(); ctx.translate(b.ox,b.oy); ctx.globalAlpha = alpha;
    drawGhost(ctx,b.W,b.H,A.ghostId,now);
    ctx.restore();
    return;
  }
  if (p.trace < 1) {
    // Trace the published geometry in place when all available methods give the same picture.
    const last = Math.max(1,A.els.length-1);
    A.els.forEach((e,j) => drawEl(ctx,e,b,alpha*(.2+.8*Math.max(0,Math.min(1,3*p.trace-2*j/last))),rs));
    return;
  }
  if (t <= 0 || A === B) { for (const e of A.els) drawEl(ctx, e, b, alpha, rs); return; }
  const keyedComparison = A.keyed && B.keyed;
  if (!A.archived && !A.recorded && !keyedComparison) {
    // Independent witnesses can enumerate their points in different orders. Blend the two actual drawings.
    for (const e of A.els) drawEl(ctx,e,b,alpha*(1-t),rs);
    for (const e of B.els) drawEl(ctx,e,b,alpha*t,rs);
    return;
  }
  const am = keyedElements(A), bm = keyedElements(B);
  for (const [k, e] of am) if (!bm.has(k)) drawEl(ctx, e, b, alpha * (1 - t), rs);
  for (const [k, e] of bm) {
    const a = am.get(k), shape = a ? lerpEl(a,e,t) : e;
    if (keyedComparison && a && a.c !== e.c) {
      drawEl(ctx,{...shape,c:a.c,ink:a.ink},b,alpha*(1-t),rs);
      drawEl(ctx,shape,b,alpha*t,rs);
    } else drawEl(ctx,shape,b,a ? alpha : alpha*t,rs);
  }
}
function player(seq) {
  const indices = seq.map((_,index) => index);
  const archive = indices.filter(i => seq[i].archived);
  const recorded = indices.filter(i => seq[i].recorded);
  const first = seq.find(f => f.configuration_frame || f.official) || seq.find(f => f.reference_current) || seq.find(f => f.resultId);
  const current = indices.filter(i => {
    const f = seq[i];
    const included = f.configuration_frame || (first?.resultId ? f.resultId : f.official || f.reference_current);
    return included && f.public_n === first.public_n &&
      f.aspect === first.aspect && f.objective_label === first.objective_label && (f.configuration_frame || f.note === first.note);
  });
  const atlas = archive.length ? archive : current.length ? current : recorded.length ? recorded : [0];
  let group = atlas, matchingFrames, fixed = null;
  let start = atlasPlaybackStart;
  function useGroup(indices) {
    group = indices;
    const drawings = group.map(i => JSON.stringify(seq[i].els));
    matchingFrames = drawings.map((drawing, slot) => drawing === drawings[(slot + 1) % drawings.length]);
  }
  useGroup(atlas);
  return {
    seq,
    get first() { return group[0]; },
    get pinned() { return fixed; },
    restart(mode = 'recorded', firstBeat = 0) {
      const requested = mode === 'current' ? current : mode === 'recorded' ? recorded : atlas;
      useGroup(requested.length ? requested : atlas);
      start = mode === 'recorded' ? performance.now() : atlasPlaybackStart + firstBeat*FRAME_INTERVAL_MS;
      fixed = null;
    },
    resume() {
      if (fixed === null) return;
      if (!group.includes(fixed)) useGroup([archive,current,recorded].find(list => list.includes(fixed)) || atlas);
      start = atlasPlaybackStart;
      fixed = null;
    },
    pin(i) { fixed = i; },
    at(now) {
      if (fixed !== null || reduced) {
        const i = fixed ?? (seq[group[0]].official ? group[0] : group[group.length-1]);
        return {i,next:i,t:0,shown:i,trace:1};
      }
      const {beat, transition} = playbackTiming(now, start);
      const slot = beat % group.length;
      const i = group[slot], next = group[(slot + 1) % group.length];
      const t = i === next ? 0 : transition;
      const progress = matchingFrames[slot] && !seq[i].configuration_frame ? Math.abs(1 - 2 * transition) : 1;
      return {i,next,t,shown:t>.5?next:i,trace:progress};
    }
  };
}
const STAGE_NAME = s => ({G: 'Randomized greedy', L: 'Local search', S: 'Structure', M: 'Multi-start search'}[s] || s);

/* ---------------- 1. living sky ---------------- */
const sky = $('sky'), skyEl = document.querySelector('.sky');
let S = fitCanvas(sky);
const BG = Array.from({length: 420}, () => ({x: Math.random(), y: Math.pow(Math.random(), 1.3), r: Math.random() * 1.1 + .25, tw: Math.random() * 6.28}));
// Original hero selection, followed by other available public constructions and the rest of the atlas.
const featuredIds = ['R22', 'R11', 'DS13', 'DG03', 'R62', 'R52', 'R49', 'AC04'];
function tourOrder(ids) {
  const eligible = new Set(ids);
  const featured = featuredIds.filter(id => eligible.has(id) && F[id]);
  const active = pilot.config_feed?.family_id;
  return [...new Set([...(eligible.has(active) ? [active] : []), ...featured, ...ids.filter(id => F[id]), ...ids])];
}
function openForSubmission(it) { return Boolean(pilot.config_feed ? it.config : it.row.submission_url); }
function submissionStatus(it) { return it.config ? 'Open for JSON submissions' : it.history ? 'Archived protocol' : openForSubmission(it) ? 'Open for submissions' : 'Closed to submissions'; }
function animationStatus(it) {
  const frames = F[it.id]?.frames;
  if (!frames?.length) return 'Awaiting visualization';
  if (it.config) return 'Verified construction';
  if (frames.some(frame => frame.official)) return 'Verified official construction';
  return frames.some(frame => frame.recorded) ? 'Public example replay' : 'Public example construction';
}
let tour = tourOrder(items.map(it => it.id));
let skyOpener = null, skyScroll = null;
// Reserve the measured introduction and the space for each caption before placing drawings.
function skySlots(width, height, count) {
  const hero = $('hero');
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
    const middle = top + (bottom - top) * .34;
    if (count <= 2) return row(10,width-10,top,bottom,count || 1);
    const lower = (middle + bottom) / 2;
    return [...row(10,width-10,top,middle,1), ...row(10,width-10,middle,lower,2),
      ...row(10,width-10,lower,bottom,2)];
  }
  const left = hero.offsetLeft + hero.offsetWidth + 20;
  const top = Math.max(76, height * .10);
  const lower = Math.max(introBottom + 20, height * .67);
  const middle = (top + lower) / 2;
  if (count <= 2) return [...row(left,width-16,top,middle,1), ...row(left,width-16,middle,lower,1)];
  return [...row(left,width-16,top,middle,2), ...row(left,width-16,middle,lower,2),
    ...row(16,width-16,lower,bottom,4)];
}
function skyFamily(id) {
  return F[id] || {aspect:1, n:null, direction:byId.get(id).direction,
    objective:{zh:'Public example'},note:{zh:'The dotted line marks the position of this topic in the map, and public tectonic animation to be completed.'},
    frames:[{stage:'Unconstructed',value:'—',ghostId:id,els:[]}]};
}
const stars = new Map();   // id -> {seq, play, slot box, intro sources}
function layout() {
  S = fitCanvas(sky);
  const sl = skySlots(S.w, S.h, tour.length);
  const visible = tour.slice(0, sl.length);
  for (const id of stars.keys()) if (!visible.includes(id)) stars.delete(id);
  for (const [index, id] of visible.entries()) {
    const s = sl[index];
    const fam = skyFamily(id);
    const prev = stars.get(id);
    const sameFamily = prev?.fam === fam;
    const seq = sameFamily ? prev.seq : order(fam);
    const play = sameFamily ? prev.play : player(seq);
    const first = seq[play.first];
    const b = boxIn(first.aspect || fam.aspect, s.x, s.y, s.w, s.h);
    if (sameFamily) { prev.box = b; prev.slot = s; continue; }
    const src = new Map(); for (const e of first.els) if (e.t === 'dot') src.set(e.k, {x: Math.random(), y: Math.random() * .9});
    stars.set(id, {id, fam, seq, play, box:b, slot:s, src, intro:skyIntroStart + index * SKY_STAGGER_MS,
      drift:prev?.drift ?? Math.random() * 6.28});
  }
}
layout();

let focusDrawing = null;
const zoom = {id: null, t: 0, target: 0, from: null, play: null, seq: null, fam: null};
let hover = null, skyVisible = true, modalOpen = false;

function focusBox() {
  if (S.w > 980) return {x: S.w * .42, y: S.h * .14, w: S.w * .53, h: S.h * .66};
  // The mobile focus panel begins at 44svh; fit the whole construction above it.
  const top = Math.max(56, S.h * .08);
  const panelTop = Math.min(innerHeight, document.documentElement.clientHeight) * .44;
  return {x:S.w * .06, y:top, w:S.w * .88, h:Math.max(40, panelTop - top - 14)};
}
function lerpBox(a, b, t) { return {ox: a.ox + (b.ox - a.ox) * t, oy: a.oy + (b.oy - a.oy) * t, W: a.W + (b.W - a.W) * t, H: a.H + (b.H - a.H) * t}; }

function drawSky(now) {
  const {ctx, w, h} = S;
  ctx.clearRect(0, 0, w, h);
  for (const s of BG) {
    const a = (.36 + .32 * Math.sin((reduced ? 0 : now) / 1100 + s.tw)) * (1 - s.y * .55);
    ctx.fillStyle = `rgba(222,232,255,${a})`;
    ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 6.2832); ctx.fill();
  }
  const zt = ease(zoom.t);
  for (const st of stars.values()) {
    if (zt === 1) break;
    if (zoom.id === st.id && zt > 0) continue;
    const dim = 1 - zt;
    const dy = reduced ? 0 : Math.sin(now / 2600 + st.drift) * 4;
    const b = {...st.box, oy: st.box.oy + dy};
    const lit = hover === st.id;
    const intro = reduced ? 1 : Math.min(1, Math.max(0, (now - st.intro) / SKY_INTRO_MS));
    if (intro < 1 && !st.seq[st.play.first].ghostId) {
      const t = ease(intro), la = Math.max(0, (intro - .65) / .35);
      for (const e of st.seq[st.play.first].els) {
        if (e.t === 'dot') {
          const s0 = st.src.get(e.k), tx = b.ox + e.x * b.W, ty = b.oy + e.y * b.H;
          const sx = st.slot.x + s0.x * st.slot.w, sy = st.slot.y + s0.y * st.slot.h;
          const x = sx + (tx - sx) * t, y = sy + (ty - sy) * t;
          drawEl(ctx, {...e, x: (x - b.ox) / b.W, y: (y - b.oy) / b.H}, b, (.45 + .55 * t) * dim, .9);
        } else drawEl(ctx, e, b, la * dim * .9);
      }
      continue;
    }
    const p = st.play.at(now);
    if (lit && zt === 0) {
      ctx.save(); ctx.shadowColor = 'rgba(243,201,107,.55)'; ctx.shadowBlur = 18;
      drawPlayback(ctx, st.seq, p, b, 1, 1.15, now); ctx.restore();
    } else drawPlayback(ctx, st.seq, p, b, (lit ? 1 : .86) * dim, 1, now);
    // label
    if (zt < .6) {
      const it = byId.get(st.id), f = st.seq[p.shown];
      ctx.globalAlpha = (lit ? 1 : .62) * (1 - zt / .6);
      ctx.fillStyle = lit ? '#f3c96b' : 'rgba(230,238,255,.9)';
      ctx.font = `600 ${lit ? 13 : 12}px ${getComputedStyle(document.body).fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${st.id} · ${it.zh}`, b.ox + b.W / 2, b.oy + b.H + 20, st.slot.w);
      if (lit) {
        ctx.font = '12px ui-monospace,Menlo,monospace';
        ctx.fillStyle = 'rgba(238,243,255,.75)';
        const description = F[it.id] ? `${STAGE_NAME(f.stage)} · ${f.objective_label || st.fam.objective.zh} ${f.value}` : 'Awaiting visualization. View the definition';
        ctx.fillText(description, b.ox + b.W / 2, b.oy + b.H + 38, st.slot.w);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
  }
  if (zoom.id && zt > 0) {
    const p = zoom.play.at(now);
    const fb = focusBox(), target = boxIn(zoom.seq[p.shown].aspect || zoom.fam.aspect, fb.x, fb.y, fb.w, fb.h);
    const b = zoom.from ? lerpBox(zoom.from, target, zt) : {...target, oy: target.oy + (1 - zt) * 30};
    const scale = 1 + zt * .25;
    focusDrawing = {box:b, playback:p, scale, now};
    drawPlayback(ctx, zoom.seq, p, b, zoom.from ? 1 : zt, scale, now);
    syncFocusStage(p.shown);
  }
}

let last = performance.now();
function tick(now) {
  const dt = Math.max(0, Math.min(64, now - last)); last = now;
  if (zoom.t !== zoom.target) {
    const step = dt / (reduced ? 1 : 650);
    zoom.t = zoom.target > zoom.t ? Math.min(zoom.target, zoom.t + step) : Math.max(zoom.target, zoom.t - step);
    if (zoom.t === 0 && zoom.target === 0) zoom.id = null;
  }
  if (skyVisible && !modalOpen) drawSky(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
new IntersectionObserver(es => { skyVisible = es[0].isIntersecting; }).observe(skyEl);
new ResizeObserver(layout).observe($('hero'));
addEventListener('resize', () => { layout(); refitLive(); });

function hit(x, y) {
  for (const st of stars.values()) {
    const b = st.box, pad = 18;
    if (x >= b.ox - pad && x <= b.ox + b.W + pad && y >= b.oy - pad && y <= b.oy + b.H + pad + 24) return st.id;
  }
  return null;
}
sky.addEventListener('pointermove', e => {
  if (zoom.id) { sky.style.cursor = 'default'; return; }
  const r = sky.getBoundingClientRect(); hover = hit(e.clientX - r.left, e.clientY - r.top);
  sky.style.cursor = hover ? 'pointer' : 'default';
});
sky.addEventListener('pointerleave', () => { hover = null; });
// Test only the focused construction. Background stars and fading neighbors are decorative.
function onFocusedDrawing(x, y, padding) {
  if (!focusDrawing) return false;
  const {box,playback,scale,now} = focusDrawing;
  const frame = zoom.seq[playback.shown];
  const container = frame.els.find(e => e.t === 'circle' && e.k === 'container');
  if (container && Math.hypot(x-box.ox-container.x*box.W, y-box.oy-container.y*box.H) <= container.r*box.H+padding) return true;
  if (x < box.ox-padding || x > box.ox+box.W+padding || y < box.oy-padding || y > box.oy+box.H+padding) return false;

  // Replay the displayed frame into a fingertip-sized patch only when the user clicks.
  const patch = document.createElement('canvas');
  const side = 2*padding+1;
  patch.width = patch.height = side;
  const ctx = patch.getContext('2d');
  ctx.translate(padding-x, padding-y);
  drawPlayback(ctx,zoom.seq,playback,box,1,scale,now);
  return ctx.getImageData(0,0,side,side).data.some((v,i) => i%4 === 3 && v > 0);
}
sky.addEventListener('click', e => {
  const r = sky.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (zoom.id) {
    if (zoom.target && !onFocusedDrawing(x,y,e.pointerType === 'touch' ? 10 : 5)) unzoom();
    return;
  }
  const id = hit(x,y);
  if (id) zoomTo(id);
});
document.addEventListener('click', e => {
  if (zoom.target && !modalOpen && !e.target.closest('#sky,#focus,dialog,a,button,input,select,textarea,label,summary')) unzoom();
});

/* focus (zoomed) mode */
let focusStageShown = -1, focusPlayButton = null;
function zoomTo(id) {
  const it = byId.get(id);
  if (!it) return;
  const fam = skyFamily(id);
  if (!zoom.target) {
    skyOpener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement : document.querySelector('button[data-tour]');
    skyScroll = scrollY;
    if (S.w <= 980) skyEl.scrollIntoView({block:'start', behavior:'instant'});
  }
  selectFamily(id);
  const st = stars.get(id);
  zoom.from = zoom.id && zoom.id !== id ? null : (st ? {...st.box} : null);
  if (zoom.id && zoom.id !== id) { zoom.t = .0001; }
  focusDrawing = null;
  zoom.id = id; zoom.fam = fam; zoom.seq = order(fam); zoom.play = player(zoom.seq); zoom.target = 1;
  hover = null; skyEl.classList.add('zoomed');
  const idx = tour.indexOf(id);
  $('focus').hidden = false;
  $('focus').style.animation = 'none'; void $('focus').offsetWidth; $('focus').style.animation = '';
  $('focus-count').textContent = `${idx + 1} / ${tour.length}`;
  const statuses = [id, it.areaZh, submissionStatus(it), animationStatus(it)];
  if (it.config) statuses.push(configCoverageLabel(it.config));
  if (!it.history && !it.config && Number.isFinite(it.official?.score)) statuses.push('Official Sol ' + fmt(it.official.score));
  if (it.score != null) statuses.push('Community best ' + fmt(it.score));
  $('focus-meta').textContent = statuses.join(' · ');
  $('focus-title').textContent = it.zh;
  $('focus-en').textContent = it.en;
  $('focus-en').hidden = !it.en || it.en.trim() === it.zh.trim();
  $('focus-brief').textContent = it.briefZh;
  $('focus-stages').innerHTML = F[id] ? (zoom.seq.length > 1 ? '<button type="button" data-focus-play>Pause playback</button>' : '') +
    zoom.seq.map((f, i) => `<button type="button" data-st="${i}">${esc(STAGE_NAME(f.stage))} ${configObjective(f.value,false)}${f.best ? ' ★' : ''}</button>`).join('') : '';
  focusPlayButton = $('focus-stages').querySelector('[data-focus-play]');
  focusStageShown = -1;
  $('hero').inert = true;
  if (!$('focus').contains(document.activeElement)) $('focus').querySelector('[data-back]').focus({preventScroll:true});
}
function syncFocusStage(i) {
  if (focusPlayButton) {
    const action = reduced ? 'Reduced motion' : zoom.play.pinned === null ? 'Pause playback' : 'Resume playback';
    if (focusPlayButton.textContent !== action) focusPlayButton.textContent = action;
    if (focusPlayButton.disabled !== reduced) focusPlayButton.disabled = reduced;
  }
  if (i === focusStageShown) return; focusStageShown = i;
  const frame = zoom.seq[i], fam = zoom.fam;
  const n = frame.public_n ?? fam.n;
  $('focus-val').innerHTML = configObjective(frame.value,false);
  $('focus-note').textContent = frame.note?.zh || frame.note || fam.note.zh;
  $('focus-obj').textContent = n == null ? 'No public practice' : `${frame.objective_label || fam.objective.zh} · ${fam.direction === 'max' ? 'Maximize' : 'Minimize'} · Public size n = ${n}`;
  for (const b of $('focus-stages').querySelectorAll('[data-st]')) {
    const active = Number(b.dataset.st) === i;
    b.classList.toggle('on',active);
    b.setAttribute('aria-pressed',String(active));
  }
}
function unzoom() {
  if (!zoom.id) return;
  const st = stars.get(zoom.id);
  zoom.from = st ? {...st.box} : null; zoom.target = 0;
  if (zoom.t === 0) zoom.id = null;
  skyEl.classList.remove('zoomed'); $('focus').hidden = true;
  $('hero').inert = false;
  if (skyVisible && skyScroll != null && S.w <= 980) scrollTo({top:skyScroll, behavior:'instant'});
  if (skyOpener?.isConnected && skyVisible) skyOpener.focus({preventScroll:true});
  skyScroll = null;
}
function step(d) { const i = tour.indexOf(zoom.id); if (tour.length) zoomTo(tour[(i + d + tour.length) % tour.length]); }
$('focus').addEventListener('click', e => {
  if (e.target.closest('[data-back]')) unzoom();
  else if (e.target.closest('[data-prev]')) step(-1);
  else if (e.target.closest('[data-next]')) step(1);
  else if (e.target.closest('[data-open-focus]')) openModal(zoom.id);
  else if (e.target.closest('[data-focus-play]')) {
    if (zoom.play.pinned === null) zoom.play.pin(zoom.play.at(performance.now()).shown);
    else zoom.play.resume();
  }
  else { const b = e.target.closest('[data-st]'); if (b) zoom.play.pin(+b.dataset.st); }
});
document.querySelectorAll('[data-tour]').forEach(b => b.addEventListener('click', e => {
  e.preventDefault();
  if (!tour.length) return;
  skyEl.scrollIntoView({behavior: reduced ? 'auto' : 'smooth'});
  zoomTo(tour[0]);
}));
addEventListener('keydown', e => {
  if (!zoom.target || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') { unzoom(); return; }
  if (!$('focus').contains(e.target)) return;
  if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
});


document.addEventListener('atlas-filter', event => {
  tour = tourOrder(event.detail.filter(id => byId.has(id)));
  if (zoom.target && !tour.includes(zoom.id)) unzoom();
  for (const button of document.querySelectorAll('[data-tour]')) {
    button.setAttribute('aria-disabled', String(!tour.length));
    if (button instanceof HTMLButtonElement) button.disabled = !tour.length;
  }
  layout();
});

/* ---------------- 2. about ---------------- */
function renderAtlasStats() {
  $('n-fam').textContent = items.length;
  $('n-areas').textContent = D.areas.length;
  const stats = pilot.config_feed ? [[Object.keys(pilot.config_feeds || (pilot.config_feed ? {current:pilot.config_feed} : {})).length,'Families open for submissions'],[Object.keys(pilot.config_feeds || (pilot.config_feed ? {current:pilot.config_feed} : {})).length*5,'Public configurations']]
    : [[items.filter(it => F[it.id]).length,'A question group has been publicly constructed'], [items.filter(openForSubmission).length,'Families accepting submissions']];
  $('stats').innerHTML = [[items.length,'Problem families'], [D.areas.length,'Mathematical fields'], ...stats]
    .map(([value, label]) => `<div><dt>${value}</dt><dd>${label}</dd></div>`).join('');
  const trackLabels = {R:'Research candidates', A:'Algorithm benchmarks', C:'Replication controls', E:'Pause'};
  const trackColors = {R:'var(--strong)', A:'var(--over)', C:'var(--gold-d)', E:'var(--ink3)'};
  const tracks = Object.keys(trackLabels).map(key => ({key, count:items.filter(it=>it.row.track===key).length})).filter(t=>t.count);
  document.querySelector('.mix').hidden = !tracks.length;
  $('mix-bar').innerHTML = tracks.map(({key,count},i) =>
    `<span style="flex:${count};--c:${trackColors[key]};animation-delay:${i*.12}s"></span>`).join('');
  $('mix-legend').innerHTML = tracks.map(({key,count}) =>
    `<span><i style="--c:${trackColors[key]}"></i><b>${trackLabels[key]}</b>${count} families</span>`).join('');
}
if (pilot.config_feed) {
  configPilotCopy();
  if (typeof agentPicker !== "undefined") agentPicker.mount(pilot);
}
renderAtlasStats();
if (pilot.data_kind === 'ui_fixture') {
  $('data-notice').hidden = false;
  $('data-notice').textContent = '· Co-test data. Authors and model records are examples of fiction';
  document.querySelector('.foot .wrap').textContent = 'FnBench · Fiction test data';
}

/* ---------------- 3. published model and author results ---------------- */
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const chartColors = ['#c8911f', '#3b6fe0', '#1b9aa6', '#8a6bd1', '#e07b3c'];
const generationTitle = {historical:'Historical program Retrospect',current:'Current model runs',rerun:'Run again',expansion:'Expansion batch'};
const modelGroups = new Map();
let modelGroup, selectedModel = 0;
function configureModelGroups() {
  modelGroups.clear();
  const cohorts = pilot.official_feed?.model_leaderboard;
  const rows = cohorts ? cohorts.map(cohort => ({
    ...cohort, cohort_id:cohort.generation, model_version:cohort.model + ' · ' + cohort.effort,
    total:Object.keys(cohort.scores).length, coverage:Object.keys(cohort.scores).length
  })) : pilot.model_leaderboard.rows;
  for (const row of rows) {
    const key = row.data_kind === 'historical_reference' ? 'history' : row.cohort_id;
    if (!modelGroups.has(key)) modelGroups.set(key, []);
    modelGroups.get(key).push(row);
  }
  if (!modelGroups.has(modelGroup)) modelGroup = modelGroups.keys().next().value;
  if (!modelGroups.get(modelGroup)?.[selectedModel]) selectedModel = 0;
}
configureModelGroups();
let selectedProgram = null;
let curvePrograms = [];
let currentAuthorFamily = null;

function conditionText(row) {
  const c = row.conditions || {};
  const fields = [
    ['Budget generation', c.agent_wall_seconds, ' sec'], ['Operational budget', c.solver_cpu_seconds, ' CPU sec'],
    ['Memory', c.solver_memory_bytes == null ? null : c.solver_memory_bytes / 2**30, ' GiB'],
    ['Thread', c.solver_threads], ['Every question generated', c.generations_per_family, ' Numbers'],
    ['Seeds per torrent', c.seeds_per_tier], ['Develop tools', c.generation_tools],
    ['Development of networks', c.generation_network], ['Run the network', c.solver_network], ['Score', c.aggregation]
  ];
  return fields.filter(([,v]) => v != null).map(([k,v,unit='']) => k + ' ' + v + unit).join(' · ');
}

function renderBoard() {
  if (pilot.config_feed) return renderConfigModelBoard();
  const rows = modelGroups.get(modelGroup) || [];
  const keys = [...modelGroups.keys()];
  $('lb-scope').innerHTML = keys.map((key,i) => `<button type="button" data-group="${i}" aria-pressed="${key===modelGroup}">${generationTitle[key] || (key==='history'?'History Sol':'Granted under the same condition '+esc(key))}</button>`).join('');
  if (!rows.length) {
    $('lb-scope-note').textContent = 'No model empirical records issued.';
    $('lbt').replaceChildren();
    $('lb-heat').replaceChildren();
    $('heat-finding').textContent = 'Topic-by-issue accomplishments not yet available by area.';
    return;
  }
  const row = rows[0];
  const panelIds = pilot.official_feed?.model_leaderboard ? Object.keys(row.scores) : pilot.model_leaderboard.families;
  const columns = panelIds.length <= 6 ? panelIds : [];
  const condition = (row.protocol ? row.protocol + ' · ' : '') + conditionText(row);
  $('lb-scope-note').textContent = (modelGroup === 'history' && keys.length === 1 ? 'No formal approval of the same condition.' : '') + condition;
  if (pilot.official_feed?.model_leaderboard) $('lb-scope-note').textContent =
    (generationTitle[modelGroup] || modelGroup) + ' · Equivalent from this batch ' + panelIds.length + ' Study groups. See list below for achievements on a subject-by-issue basis, R22 Single Column of Control.';
  const familyHeaders = columns.map(id => `<th scope="col">${esc(id)}</th>`).join('');
  const body = rows.map((r,i) => {
    const scores = columns.map(id=>`<td class="num">${r.scores[id] == null ? 'Not measured' : fmt(r.scores[id])}</td>`).join('');
    const score = r.mean_score == null ? '—' : `<div class="bar"><span class="bar-track"><span class="bar-fill" style="width:${r.mean_score}%;--c:${band(r.mean_score)}"></span></span><b>${fmt(r.mean_score)}</b></div>`;
    return `<tr data-model="${i}" class="${selectedModel===i?'sel':''}"><td class="rk">${r.rank ?? '—'}</td>
      <td class="who"><button type="button" class="model-choice" aria-pressed="${selectedModel===i}"><span class="dot-c" style="--c:${chartColors[i%chartColors.length]}"></span>${esc(r.model)}</button><small>${esc(r.model_version)}</small></td>
      ${scores}<td class="num">${r.coverage} / ${r.total}</td><td>${score}</td></tr>`;
  }).join('');
  $('lbt').innerHTML = `<thead><tr><th>Name</th><th>Model and Version</th>${familyHeaders}<th>Number of topics covered</th><th>Total score (equivalent))</th></tr></thead><tbody>${body}</tbody>`;
  const panel = items.filter(item => panelIds.includes(item.id));
  const ranked = rows.map((entry,i) => {
    const areas = {};
    for (const area of D.areas) {
      const scores = panel.filter(item => item.area === area.key).map(item => entry.scores[item.id]).filter(Number.isFinite);
      if (scores.length) areas[area.key] = mean(scores);
    }
    return {key:i, name:esc(entry.model_version), color:chartColors[i%chartColors.length], areas};
  });
  renderHeat(ranked, panel);
  const current = rows[selectedModel];
  $('heat-finding').textContent = current.model_version + ' Measured ' + current.coverage + ' / ' + current.total + ' Question. Fields are divided according to the number of topics measured in this instalment.';
}

function publicBoardLink(url, label) {
  if (!url || !/^https:\/\//i.test(url)) return esc(label);
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}
function programName(result) { return result.pr_number ? 'PR #'+result.pr_number : result.result_id; }
function authorName(result) { return result.display_name || result.login || result.author_key; }
function officialMark(result) { return result.entry_kind === 'official_sol' || result.is_official_sol === true ? ' · Official Sol' : ''; }
function programDetails(result) {
  const tiers = result.tiers.map(t=>`Size ${t.tier} ${fmt(t.score)}`).join('　');
  const revision = result.head_sha ? ' · '+publicBoardLink(result.code_url, 'Submit '+result.head_sha.slice(0,10)) : '';
  return `<p class="lb-note"><b>${publicBoardLink(result.pr_url,programName(result))}${revision}</b> · ${fmt(result.score)} points<br>${tiers}</p>`;
}

function renderAuthors(id) {
  if (pilot.config_feed) return renderConfigAuthorBoard();
  const item = items.find(it => it.id === id) || items[0];
  if (!item) {
    $('author-board').textContent='No published title at this time.';
    $('lb-curve').replaceChildren();
    $('curve-finding').textContent='There is no fifth grade.';
    return;
  }
  $('author-family').value = item.id;
  const family = item.family, results = Object.values(family.results);
  const authors = family.author_leaderboard.map(entry => {
    const best = family.results[entry.best_result_id];
    const programs = entry.result_ids.map(key=>programDetails(family.results[key])).join('');
    return `<tr><td class="rk">${entry.rank}</td><td><details><summary>${esc(authorName(best)+officialMark(best))} · ${entry.result_ids.length} Programs</summary>${programs}</details></td><td>${publicBoardLink(best.pr_url,programName(best))}</td><td class="num">${fmt(entry.score)}</td></tr>`;
  }).join('');
  const emptyAuthorText = openForSubmission(item)
    ? 'Contributions not received for the time being. ' + publicBoardLink(item.row.submission_url,'View Input Guide')
    : 'The subject is not open for presentation.';
  const accepted = authors ? `<div class="lb-table-wrap"><table class="lbt"><thead><tr><th>Name</th><th>Author and All Inputs</th><th>Best personal procedure</th><th>Five-size mean</th></tr></thead><tbody>${authors}</tbody></table></div>` : `<p class="lb-note">${emptyAuthorText}</p>`;
  const pending = results.filter(r=>r.review_state==='evaluated');
  $('author-board').innerHTML = accepted + (pending.length ? '<h3>Assessment pending receipt</h3>'+pending.map(r=>`<div><strong>${esc(authorName(r)+officialMark(r))}</strong>${programDetails(r)}</div>`).join('') : '');
  if (currentAuthorFamily !== item.id) selectedProgram = null;
  currentAuthorFamily = item.id;
  curvePrograms = results.filter(r=>r.tiers.length===5).map((r,i)=>({
    key:r.result_id, name:esc(programName(r)), color:chartColors[i%chartColors.length],
    tiers:r.tiers.map(t=>t.score), state:r.review_state==='accepted'?'Received':'Assessment pending receipt'
  }));
  const model = item.official?.model;
  if (model?.tiers.length === 5) curvePrograms.unshift({
    key:'official-snapshot', name:'Official Sol', state:'Official evaluation',
    color:chartColors[curvePrograms.length % chartColors.length], tiers:model.tiers.map(t=>t.score)
  });
  if (!curvePrograms.some(r=>r.key===selectedProgram)) selectedProgram = curvePrograms[0]?.key;
  drawProgramCurve();
}

function drawProgramCurve() {
  const r = curvePrograms.find(row=>row.key===selectedProgram);
  if (!r) {
    $('lb-curve').replaceChildren();
    $('curve-finding').textContent = currentAuthorFamily + ' There is no procedure for five to measure results.';
    return;
  }
  renderCurve(curvePrograms);
  $('lb-curve').insertAdjacentHTML('afterbegin',`<div class="tabs">${curvePrograms.map((entry,i)=>`<button type="button" data-program="${i}" aria-pressed="${entry===r}">${entry.name}</button>`).join('')}</div>`);
  $('curve-finding').innerHTML = `${esc(currentAuthorFamily)} · ${r.name} (${r.state})Size 1 File with <b>${fmt(r.tiers[0])}</b> min, no 5 File with <b>${fmt(r.tiers[4])}</b> points.`;
}
function renderCurve(ranked) {
  const W = 900, H = 420, L = 48, R = W - 160, T = 24, B = H - 56;
  const X = i => L + i * (R - L) / 4, Y = v => B - Math.max(0, Math.min(100, v)) / 100 * (B - T);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="All the players are here 5 Average score on size of the tranche">`;
  for (const v of [0, 25, 75, 100]) s += `<line class="cv-axis" x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="cv-t" x="${L - 12}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  s += `<line class="cv-ref" x1="${L}" x2="${R}" y1="${Y(50)}" y2="${Y(50)}"/><text class="cv-t" x="${L - 12}" y="${Y(50) + 4}" text-anchor="end">50</text><text class="cv-reft" x="${L + 6}" y="${Y(50) - 8}">Reference Line</text>`;
  for (let i = 0; i < 5; i++) s += `<text class="cv-t" x="${X(i)}" y="${B + 26}" text-anchor="middle">Size ${i + 1}</text>`;
  s += `<text class="cv-t" x="${R}" y="${B + 48}" text-anchor="end">n It’s getting bigger →</text>`;
  const labY = [];
  const order2 = ranked.slice().sort((a, b) => b.tiers[4] - a.tiers[4]);
  for (const r of order2) {
    const on = r.key === selectedProgram ? ' on' : '';
    const d = r.tiers.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    s += `<path class="cv-line cv-path${on}" data-k="${esc(r.key)}" style="--c:${r.color};--len:1100" d="${d}"/>`;
    r.tiers.forEach((v, i) => {
      s += `<circle class="cv-dot${on}" data-k="${esc(r.key)}" style="--c:${r.color}" cx="${X(i)}" cy="${Y(v)}" r="5"><title>${r.name} Size ${i + 1} ${fmt(v)}</title></circle>`;
      s += `<text class="cv-val${on}" data-k="${esc(r.key)}" style="--c:${r.color}" x="${X(i)}" y="${Y(v) - 13}" text-anchor="middle">${fmt(v)}</text>`;
    });
    let ly = Y(r.tiers[4]) + 5; while (labY.some(y => Math.abs(y - ly) < 18)) ly += 18; labY.push(ly);
    s += `<text class="cv-lab${on}" data-k="${esc(r.key)}" style="--c:${r.color}" x="${R + 14}" y="${ly}">${r.name}</text>`;
  }
  $('lb-curve').innerHTML = s + '</svg>';
}
function renderHeat(ranked, set) {
  const keys = D.areas.map(a => a.key).filter(k => set.some(x => x.area === k));
  const cols = ranked.length, W = 900, LW = 190, TH = 64, RH = keys.length > 8 ? 40 : 52, H = TH + RH * keys.length + 10;
  const CW = (W - LW) / cols, cx = j => LW + CW * j + CW / 2, cy = i => TH + RH * i + RH / 2;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="The average score for each player in all mathematics fields">`;
  ranked.forEach((r, j) => {
    s += `<rect class="hm-band${r.key === selectedModel ? ' on' : ''}" data-k="${r.key}" x="${LW + CW * j + 4}" y="${TH - 50}" width="${CW - 8}" height="${H - TH + 46}" rx="12"/>`;
    s += `<text class="hm-col" style="--c:${r.color}" x="${cx(j)}" y="${TH - 22}" text-anchor="middle">${r.name}</text>`;
  });
  keys.forEach((k, i) => {
    const a = D.areas.find(x => x.key === k), n = set.filter(x => x.area === k).length;
    s += `<line class="hm-grid" x1="0" x2="${W}" y1="${cy(i) + RH / 2}" y2="${cy(i) + RH / 2}"/>`;
    s += `<text class="hm-row" x="0" y="${cy(i) + 5}">${esc(a.zh)}</text><text class="hm-row-n" x="${LW - 24}" y="${cy(i) + 5}" text-anchor="end">${n} families</text>`;
    ranked.forEach((r, j) => {
      const v = r.areas[k]; if (v == null) return;
      const rad = 4 + Math.max(0, Math.min(100, v)) / 100 * (RH * .42);
      s += `<circle class="hm-dot" style="--c:${band(v)}" cx="${cx(j)}" cy="${cy(i)}" r="${rad.toFixed(1)}"><title>${r.name} · ${esc(a.zh)} ${fmt(v)}</title></circle>`;
      s += rad >= 11 ? `<text class="hm-num" x="${cx(j)}" y="${cy(i) + 4}" text-anchor="middle">${Math.round(v)}</text>`
        : `<text class="hm-num dark" x="${cx(j) + rad + 4}" y="${cy(i) + 4}">${Math.round(v)}</text>`;
    });
  });
  $('lb-heat').innerHTML = s + '</svg>';
}
$('lb-scope').addEventListener('click',e=>{
  const button = e.target.closest('[data-group]');
  if (!button) return;
  modelGroup = [...modelGroups.keys()][Number(button.dataset.group)];
  selectedModel = 0;
  renderBoard();
  $('lb-scope').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
});
$('lbt').addEventListener('click',e=>{
  const tr = e.target.closest('tr[data-model]');
  if (!tr) return;
  selectedModel = Number(tr.dataset.model);
  renderBoard();
  $('lbt').querySelector('.sel button')?.focus({preventScroll:true});
});
$('lb-curve').addEventListener('click',e=>{
  const button=e.target.closest('[data-program]');
  if (!button) return;
  selectedProgram=curvePrograms[Number(button.dataset.program)].key;
  drawProgramCurve();
  $('lb-curve').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
});
$('author-family').innerHTML = items.filter(it=>!pilot.config_feed || it.config).map(it=>`<option value="${esc(it.id)}">${esc(it.id+' · '+it.zh)}</option>`).join('');
$('author-family').addEventListener('change',e=>selectFamily(e.target.value));
renderBoard();
renderAuthors(items[0]?.id);

/* ---------------- 4. catalogue: night-sky atlas plates ---------------- */
const AREA_INTRO = {
  "AC": "Construct sets with prescribed sums, differences or arithmetic progressions. Sparse rulers cover every allowed distance with few marks.",
  "AN": "Use Fourier analysis and convolution to control peaks, correlations and sums of discrete functions.",
  "AX": "Implement a given linear map over the binary field with as few XOR gates as possible.",
  "CT": "Choose codewords to balance code size, separation and covering radius.",
  "DC": "Color elements or place points to minimize imbalance across specified subsets.",
  "DG": "Place points in space or on a grid subject to distance, incidence and general-position constraints.",
  "DS": "Arrange blocks, groups or matrices to control intersections and balance coverage.",
  "EG": "Construct graphs that optimize an objective while avoiding a forbidden subgraph or coloring pattern.",
  "GO": "Optimize placements, paths, cuts and vertex orderings on boards and graphs.",
  "NT": "Represent numbers using short addition chains or expressions built from a restricted set of operations.",
  "PK": "Pack shapes into a small container or cover a region with as few shapes as possible.",
  "SQ": "Design sign or phase sequences with small autocorrelation sidelobes.",
  "SP": "Place points and lines in high-dimensional space to maximize separation or control coverage."
};
function bandLight(v) { if (v == null) return '#b9c3da'; if (v < 40) return '#ff9a8f'; if (v < 50) return '#ffb27f'; if (v === 50) return '#f3c96b'; if (v <= 65) return '#7fe0e6'; return '#a9c6ff'; }
const state = {scope:'all', q:'', area:'', selected:items[0]?.id, table:false, more:new Set()};
const scopes = [['all','All'], ['open','Open for submissions'], ['available','Verified constructions available'], ['waiting','Awaiting visualization']];
function acceptsScope(it, scope) {
  if (scope === 'open') return openForSubmission(it);
  if (scope === 'available') return Boolean(F[it.id]);
  if (scope === 'waiting') return !F[it.id];
  return true;
}
function renderTabs() {
  $('tabs').innerHTML = scopes.map(([key, name]) => {
    const count = items.filter(it => (!state.area || it.area === state.area) && acceptsScope(it,key)).length;
    return `<button type="button" data-scope="${key}" aria-pressed="${state.scope === key}">${name}<small>${count}</small></button>`;
  }).join('');
}
function matches(it) {
  const text = [it.id, it.zh, it.en, it.area, it.areaZh].join(' ').toLowerCase();
  return (!state.area || it.area === state.area) && acceptsScope(it, state.scope) && text.includes(state.q.trim().toLowerCase());
}
function updateSelected() {
  for (const button of $('catalogue').querySelectorAll('button[data-id]')) {
    button.setAttribute('aria-current', String(button.dataset.id === state.selected));
  }
}
function selectFamily(id) {
  const it = byId.get(id);
  if (!it) return;
  if (it.config && pilot.config_feed!==it.config) {
    pilot.config_feed=it.config;
    configBoardIndex=0;
    configCurveKey=null;
    $('author-family').value=id;
    renderConfigModelBoard();
    renderConfigCurve();
  }
  state.selected = id;
  if (!matches(it)) {
    state.area = ''; state.q = ''; state.scope = 'all';
    $('area-filter').value = ''; $('q').value = '';
    renderRegions();
  } else updateSelected();
  renderAuthors(id);
}
function proofLabel(it) {
  const labels = {some_sizes:'Optimal at some sizes',full_window:'Optimal throughout the tested range'};
  return labels[it.row.proven_optimality] || '';
}
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); }
const ghostCache = new Map();
function ghostPts(id) {
  if (!ghostCache.has(id)) { const r = hash(id), n = 5 + Math.floor(r() * 5), pts = []; for (let i = 0; i < n; i++) pts.push([.16 + r() * .68, .18 + r() * .64, .75 + .25 * r()]); ghostCache.set(id, pts); }
  return ghostCache.get(id);
}
// Untested families: a faint constellation that keeps tracing itself, waiting to be lit.
function drawGhost(ctx, w, h, id, now) {
  const pts = ghostPts(id);
  const t = reduced ? 1 : Math.abs(1 - 2 * playbackTiming(now).transition);
  const seg = (.2 + .8 * t) * (pts.length - 1);
  ctx.strokeStyle = 'rgba(190,205,240,.3)'; ctx.setLineDash([3, 4]); ctx.beginPath();
  for (let i = 0; i <= Math.floor(seg) && i < pts.length; i++) { const p = pts[i]; i ? ctx.lineTo(p[0] * w, p[1] * h) : ctx.moveTo(p[0] * w, p[1] * h); }
  const k = Math.floor(seg), f = seg - k;
  if (k < pts.length - 1) { const a = pts[k], b = pts[k + 1]; ctx.lineTo((a[0] + (b[0] - a[0]) * f) * w, (a[1] + (b[1] - a[1]) * f) * h); }
  ctx.stroke(); ctx.setLineDash([]);
  for (const [x,y,brightness] of pts) {
    ctx.fillStyle = `rgba(220,230,255,${brightness * (.3 + .3 * t)})`;
    ctx.beginPath(); ctx.arc(x * w, y * h, 1.9, 0, 6.2832); ctx.fill();
  }
}
// One animation loop for every visible constellation.
const live = new Map();
const io = new IntersectionObserver(es => {
  for (const e of es) {
    const cv = e.target;
    if (e.isIntersecting && !live.has(cv)) {
      const id = cv.dataset.live, fam = F[id], c = fitCanvas(cv);
      live.set(cv, {id, ...c, play:fam ? player(order(fam)) : null, fam, drawn:null});
    } else if (!e.isIntersecting) live.delete(cv);
  }
}, {rootMargin: '80px'});
function liveTick(now) {
  if (!modalOpen && live.size) {
    for (const [cv, s] of live) {
      if (!cv.isConnected) { live.delete(cv); continue; }
      if (s.play) {
        const p = s.play.at(now), frame = s.play.seq[p.shown];
        const still = p.t === 0 && p.trace === 1;
        if (still && s.drawn === p.i) continue;
        const box = boxIn(frame.aspect || s.fam.aspect,16,12,s.w-32,s.h-24);
        s.ctx.clearRect(0,0,s.w,s.h);
        drawPlayback(s.ctx,s.play.seq,p,box,1,.9,now);
        s.drawn = still ? p.i : null;
      } else {
        if (reduced && s.drawn === 'ghost') continue;
        s.ctx.clearRect(0,0,s.w,s.h);
        drawGhost(s.ctx,s.w,s.h,s.id,now);
        s.drawn = reduced ? 'ghost' : null;
      }
    }
  }
  requestAnimationFrame(liveTick);
}
requestAnimationFrame(liveTick);
function refitLive() { for (const [cv, s] of live) Object.assign(s, fitCanvas(cv), {drawn:null}); }
function observeCanvases(root) { root.querySelectorAll('canvas[data-live]').forEach(cv => io.observe(cv)); }

const LIMIT = 8;
function areaOrder() {
  return D.areas.slice().sort((a, b) => {
    const ma = items.filter(x => x.area === a.key && F[x.id]).length, mb = items.filter(x => x.area === b.key && F[x.id]).length;
    return mb - ma || b.count - a.count;
  });
}
function sortFam(list) {
  const rank = x => F[x.id] ? 0 : 1;
  return list.slice().sort((a, b) => rank(a) - rank(b) || (b.score ?? 0) - (a.score ?? 0) || a.id.localeCompare(b.id, 'en', {numeric: true}));
}
function starHTML(it) {
  const has = !!F[it.id], r = hash(it.id + '~');
  const dx = ((r() - .5) * 16).toFixed(1), dy = ((r() - .5) * 26).toFixed(1);
  const meta = [animationStatus(it), submissionStatus(it)];
  if (it.config) meta.push(configCoverageLabel(it.config));
  if (!it.history && !it.config && Number.isFinite(it.official?.score)) meta.push('Official Sol '+fmt(it.official.score));
  if (it.score != null) meta.push(`Community best <b style="--c:${bandLight(it.score)}">${fmt(it.score)}</b>`);
  if (proofLabel(it)) meta.push(proofLabel(it));
  return `<li class="star${has ? '' : ' ghost'}" style="--dx:${dx}px;--dy:${dy}px"><button type="button" data-id="${esc(it.id)}" aria-label="${esc(it.id)} ${esc(it.zh)}">
    <canvas data-live="${esc(it.id)}"></canvas><span class="s-label"><b>${esc(it.id)}</b>${esc(it.zh)}</span><span class="s-meta">${meta.join(' · ')}</span></button></li>`;
}
function regionHTML(a, list, filtering) {
  const all = items.filter(x => x.area === a.key);
  const sorted = sortFam(list), expanded = filtering || state.more.has(a.key), shown = expanded ? sorted : sorted.slice(0, LIMIT);
  const stats = `${all.length} problem families, <b>${all.filter(it => F[it.id]).length}</b> with verified constructions, ${all.filter(openForSubmission).length} accept submissions.`;
  const more = filtering || sorted.length <= LIMIT ? '' : `<button type="button" class="r-more" data-more="${a.key}">${expanded ? 'Collapse' : `Show ${sorted.length - LIMIT} more`}</button>`;
  return `<section class="region" id="r-${a.key}" data-area="${a.key}">
    <header class="r-side"><h3>${esc(a.zh)}</h3><p class="r-intro">${esc(AREA_INTRO[a.key] || '')}</p><p class="r-stats">${stats}</p></header>
    <ul class="r-stars">${shown.map(starHTML).join('')}</ul>${more}</section>`;
}
function renderRegions() {
  renderTabs();
  const filtering = !!(state.area || state.scope !== 'all' || state.q.trim());
  let shown = 0, html = '', idx = '';
  for (const a of areaOrder()) {
    const list = items.filter(x => x.area === a.key && matches(x));
    if (!list.length) continue;
    shown += list.length;
    html += regionHTML(a, list, filtering);
    idx += `<a href="#r-${a.key}">${esc(a.zh)}<small>${list.length}</small></a>`;
  }
  $('regions').querySelectorAll('canvas[data-live]').forEach(cv => { io.unobserve(cv); live.delete(cv); });
  $('regions').innerHTML = html || '<p class="count">No matching families.</p>';
  $('atlas-index').innerHTML = idx;
  $('count').textContent = filtering ? `Show ${shown} / ${items.length} problem families` : `${items.length} problem families, ${D.areas.length} fields`;
  const visible = items.filter(matches);
  if (visible.length && !visible.some(it=>it.id === state.selected)) selectFamily(visible[0].id);
  $('catalog-table').innerHTML = visible.length ? `<table class="lbt"><thead><tr><th>Problem family</th><th>Field</th><th>Submissions</th><th>Public construction</th><th>${pilot.config_feed ? 'Community coverage' : 'Official Sol'}</th><th>${pilot.config_feed ? 'The best five in the community' : 'Community best'}</th></tr></thead><tbody>${visible.map(it =>
    `<tr><td><button class="table-topic" type="button" data-id="${esc(it.id)}">${esc(it.id)}　${esc(it.zh)}</button> ${proofLabel(it)}</td><td>${esc(it.areaZh)}</td><td>${submissionStatus(it)}</td><td>${animationStatus(it)}</td><td>${pilot.config_feed ? (it.config ? configCoverageLabel(it.config) : '—') : Number.isFinite(it.official?.score) ? fmt(it.official.score) : '—'}</td><td>${fmt(it.score)}</td></tr>`
  ).join('')}</tbody></table>` : '<p class="count">No matching families.</p>';
  $('regions').hidden = state.table;
  $('catalog-table').hidden = !state.table;
  $('atlas-index').hidden = state.table;
  $('view-toggle').textContent = state.table ? 'Atlas view' : 'Table view';
  $('view-toggle').setAttribute('aria-pressed', String(state.table));
  updateSelected();
  document.dispatchEvent(new CustomEvent('atlas-filter', {detail:visible.map(it => it.id)}));
  observeCanvases($('regions'));
}
$('regions').addEventListener('click', e => {
  const s = e.target.closest('.star button'); if (s) return openModal(s.dataset.id, s);
  const m = e.target.closest('[data-more]'); if (!m) return;
  const k = m.dataset.more; state.more.has(k) ? state.more.delete(k) : state.more.add(k);
  const a = D.areas.find(x => x.key === k), old = $('r-' + k);
  const tmp = document.createElement('div'); tmp.innerHTML = regionHTML(a, items.filter(x => x.area === k && matches(x)), false);
  old.replaceWith(tmp.firstElementChild); observeCanvases($('r-' + k));
  if (!state.more.has(k)) $('r-' + k).scrollIntoView({block: 'start'});
});
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-scope]'); if (b) { state.scope = b.dataset.scope; renderRegions(); } });
$('q').addEventListener('input', e => { state.q = e.target.value; renderRegions(); });
for (const area of D.areas) $('area-filter').add(new Option(area.zh,area.key));
$('area-filter').onchange = e => { state.area = e.target.value; renderRegions(); };
$('view-toggle').onclick = () => { state.table = !state.table; renderRegions(); };
document.querySelector('[data-direct-table]').onclick = () => { state.table = true; renderRegions(); };
$('catalog-table').onclick = e => {
  const button = e.target.closest('[data-id]');
  if (button) openModal(button.dataset.id,button);
};
const legend = [[null,'No accepted score'],[30,'Less than 40'],[45,'40 to below 50'],[50,'50 · baseline'],[60,'Above 50 to 65'],[80,'Above 65']];
$('score-legend').innerHTML = legend.map(([score,label]) => `<span><i style="background:${bandLight(score)}"></i>${label}</span>`).join('');
renderRegions();

/* ---------------- 4. centered detail modal ---------------- */
const modal = $('modal');
const officialOption = 'official-snapshot';
let revealStarted = null;
let modalItem, modalProgram, modalTier, mPlay, returnEl, stageObserver;
let mRaf = 0, stageSize = null, shownStage = -1, stageSelection = 'current';
const playingStage = () => ['current','atlas','recorded'].includes(stageSelection);

function modalLink(url, label) {
  if (!url || !/^https:\/\//i.test(url)) return '';
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}

function programLabel(r) {
  return programName(r) + ' · ' + authorName(r) + officialMark(r);
}

function miniBars(tiers) {
  return `<span class="mini">${tiers.map(tier => {
    const value = Math.max(0, Math.min(100, tier.score));
    const top = Math.min(50, 100 - value);
    return `<i title="Size ${esc(tier.tier)} · ${fmt(tier.score)}"><b style="top:${top}%;height:${Math.max(1.5, Math.abs(value-50))}%;--c:${band(value)}"></b></i>`;
  }).join('')}</span>`;
}

function officialFrame(frame) { return frame.official_verified === true || frame.official === true; }

function winningFrameIndex(winners) {
  return mPlay?.seq.findIndex(frame => frame.reference_current && winners.includes(frame.method || frame.stage)) ?? -1;
}

function modalRecord() {
  return modalProgram === officialOption ? modalItem.official?.model : modalItem.family.results[modalProgram];
}

function modalProgramInfo() {
  const r = modalRecord();
  if (!r) return '<p class="board-note">No evaluated program for this family yet.</p>';
  const official = modalProgram === officialOption;
  const generation = {historical:'Historical program', current:'Current round of procedures', rerun:'Rerun Program', expansion:'Extension Program'}[r.generation];
  const stateLabel = official ? ['Official Sol','Official evaluation',generation].filter(Boolean).join(' · ')
    : r.review_state === 'accepted' ? 'Received' : 'Assessment pending receipt';
  const links = [modalLink(r.pr_url, 'Inspect PR #' + r.pr_number),
    modalLink(r.code_url, 'Submit ' + (r.head_sha || '').slice(0, 9))].filter(Boolean);
  const tiers = r.tiers || [];
  const metrics = ['wins', 'draws', 'losses'];
  const wdl = r.wdl ?? (tiers.length && tiers.every(t=>metrics.every(key=>Number.isFinite(t[key])))
    ? metrics.map(key=>tiers.reduce((sum,t)=>sum+t[key],0)) : null);
  const scores = tiers.map(t => `Size ${esc(t.tier)} ${fmt(t.score)}`).join('　');
  return `<p class="board-note">${stateLabel}　${links.join(' · ')}</p>
    <table class="board"><thead><tr><th>Five-size mean</th><th>Score distribution</th><th>Wins · ties · losses</th></tr></thead>
    <tbody><tr><td class="sc" style="color:${band(r.score)}">${fmt(r.score)}</td><td>${miniBars(tiers)}</td><td class="w">${wdl?.map(esc).join('－') ?? '—'}</td></tr></tbody></table>
    <p class="board-note">${scores}</p>`;
}

function updateTier(chooseWinner) {
  const it = modalItem;
  const baseline = it.family.baselines?.tiers?.find(t => t.tier === modalTier);
  const r = modalRecord()?.tiers?.find(t => t.tier === modalTier);
  const winners = baseline?.winners || [];
  const stats = r ? `Normalized score for this size: <b>${fmt(r.score)}</b> points, ${esc(r.wins)} wins ${esc(r.draws)} ties ${esc(r.losses)} losses.` : 'No verified result for this size yet.';
  const names = winners.map(k => `${esc(k)} · ${esc(METHODS[k] || k)}`).join('、');
  $('ref-box').innerHTML = `<p class="ref-foot">${stats}</p><p class="ref-foot">Best baseline method　<b>${names || 'No record available'}</b></p>
    <p class="board-note">Each baseline method runs three times. The best method median sets the reference. A tie with that reference earns 50 points.</p>`;
  for (const b of $('ref-tabs').children) {
    const active = Number(b.dataset.tier) === modalTier;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', String(active));
  }
  if (!chooseWinner) return;
  stageSelection = 'winner';
  const winnerIndex = winningFrameIndex(winners);
  if (winnerIndex >= 0) {
    pinStage(winnerIndex);
    return;
  }
  if (winners.length) {
    $('ref-box').insertAdjacentHTML('beforeend','<p class="board-note">No verified public architecture for this version of the winning file.</p>');
  }
  if (mPlay) {
    const programIndex = modalProgram === officialOption ? mPlay.seq.findIndex(officialFrame)
      : mPlay.seq.findIndex(frame=>modalProgram != null && frame.resultId === modalProgram);
    pinStage(programIndex >= 0 ? programIndex : Math.max(0, shownStage));
  }
}

function displayStage(now = performance.now()) {
  cancelAnimationFrame(mRaf);
  if (!modal.open || !stageSize) return;
  const c = stageSize;
  c.ctx.clearRect(0, 0, c.w, c.h);
  if (!mPlay) {
    drawGhost(c.ctx,c.w,c.h,modalItem.id,now);
    if (!reduced) mRaf = requestAnimationFrame(displayStage);
    return;
  }
  const fam = F[modalItem.id], p = mPlay.at(now);
  for (const s of BG.slice(0, 90)) {
    c.ctx.fillStyle = 'rgba(222,232,255,.35)';
    c.ctx.beginPath(); c.ctx.arc(s.x*c.w, s.y*c.h, s.r*.8, 0, 2*Math.PI); c.ctx.fill();
  }
  const frame = mPlay.seq[p.shown];
  const box = boxIn(frame.aspect || fam.aspect, 24, 20, c.w-48, c.h-40);
  const progress = reduced || revealStarted === null ? 1 : Math.min(1,(now-revealStarted)/950);
  if (progress < 1) {
    const count = Math.max(1,frame.els.length);
    frame.els.forEach((element,i) => drawEl(c.ctx,element,box,
      Math.max(0,Math.min(1,3*progress-2*i/count)),1.1));
  } else {
    revealStarted = null;
    drawPlayback(c.ctx,mPlay.seq,p,box,1,1.1,now);
  }
  if (shownStage !== p.shown) {
    shownStage = p.shown;
    $('m-val').textContent = frame.value;
    $('m-stages').querySelector('[data-redraw]').hidden = Boolean(frame.recorded);
    const official = officialFrame(frame);
    const n = frame.public_n ?? (official ? modalItem.official?.practice?.public_n : null) ?? fam.n;
    $('m-practice-scale').textContent = (frame.objective_label || fam.objective.zh) + ' · Public example n = ' + n + ' · ';
    const note = frame.note?.zh || frame.note || fam.note.zh;
    $('m-practice-note').textContent = note;
    const data = $('m-witness-data');
    data.hidden = frame.witness === undefined;
    if (data.hidden || data.open) fillWitnessData(data);
    $('m-canvas').setAttribute('aria-label',note);
    $('m-frame-name').textContent = STAGE_NAME(frame.stage);
    $('m-practice-origin').textContent = modalItem.history ? 'Practice · n = '+n : official ? 'Official Sol · Verified construction'
      : frame.resultId ? 'The program for contributing to the paper. Public finality' : frame.recorded ? 'Public practice records'
      : frame.archived ? 'Bases for archiving • Public finality' : 'Baseline • Open finality';
    for (const b of $('m-stages').querySelectorAll('[data-st]')) {
      const active = Number(b.dataset.st) === shownStage;
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
    }
  }
  if ((playingStage() || revealStarted !== null) && !reduced) mRaf = requestAnimationFrame(displayStage);
}

function fillWitnessData(details) {
  const witness = mPlay?.seq[shownStage]?.witness;
  details.querySelector('pre').textContent =
    details.open && witness !== undefined ? JSON.stringify(witness, null, 2) : '';
}

function updatePlaybackButtons() {
  for (const button of modal.querySelectorAll('[data-play-mode]')) {
    const active = button.dataset.playMode === stageSelection;
    button.hidden = reduced;
    button.textContent = active ? button.dataset.pauseLabel : button.dataset.playLabel;
  }
}

function startStage(mode) {
  stageSelection = mode;
  revealStarted = null;
  mPlay.restart(mode);
  updatePlaybackButtons();
  displayStage();
}

function pinStage(index) {
  revealStarted = reduced || mPlay.seq[index].recorded ? null : performance.now();
  mPlay.pin(index);
  updatePlaybackButtons();
  displayStage();
}

function selectModalProgram(resultId, pin = true) {
  modalProgram = resultId;
  stageSelection = 'program';
  $('m-program-info').innerHTML = modalProgramInfo();
  updateTier(false);
  if (!mPlay || !pin) return;
  const index = resultId === officialOption
    ? mPlay.seq.findIndex(officialFrame)
    : resultId == null ? -1 : mPlay.seq.findIndex(frame => frame.resultId === resultId);
  if (index >= 0) pinStage(index);
  else {
    const winners = modalItem.family.baselines?.tiers?.find(t => t.tier === modalTier)?.winners || [];
    const fallback = winningFrameIndex(winners);
    pinStage(Math.max(0, fallback));
  }
}

function modalStage(fam) {
  if (!fam) return '<div class="stage"><canvas id="m-canvas" aria-hidden="true"></canvas><div class="stage-empty">No verified animation available yet.</div></div>';
  const stages = order(fam).map((f, i) =>
    `<button type="button" data-st="${i}">${modalItem.history ? 'n = '+esc(f.public_n ?? fam.n)+' · ' : ''}${esc(STAGE_NAME(f.stage))} ${esc(f.value)}</button>`).join('');
  const playButton = (mode,play,pause) => `<button type="button" data-play-mode="${mode}" data-play-label="${play}" data-pause-label="${pause}"${mode === 'recorded' ? ' data-replay' : ''}>${play}</button>`;
  const current = fam.frames.some(f => f.official || f.reference_current);
  const archive = fam.frames.some(f => f.archived);
  const controls = [];
  if (current) controls.push(playButton('current','Play current examples','Pause current examples'));
  if (archive) controls.push(playButton('atlas','Play archived examples','Pause archived examples'));
  if (!current && !archive) controls.push(playButton('atlas','Construction carousel','Time out for rebuff'));
  if (modalItem.family.practice_example?.frames?.length) controls.push(playButton('recorded','Play Practice Record','Pause Playback'));
  const pending = modalItem.official?.model && !fam.frames.some(officialFrame)
    ? '<p class="board-note">Official Sol No verified animation available yet..</p>' : '';
  return `${pending}<div class="stage"><canvas id="m-canvas" role="img" aria-label="${esc(fam.note.zh)}"></canvas></div>
    <div class="stage-read"><div><span class="fr-v" id="m-val"></span><span class="fr-o"><span id="m-practice-scale"></span><span id="m-frame-name"></span></span></div></div>
    <div class="stage-pills m-stage-pills" id="m-stages">${controls.join('')}<button type="button" data-redraw>Replay construction</button>${stages}</div><p id="m-practice-note" class="note">${esc(fam.note.zh)}</p>
    <details class="spec" id="m-witness-data" hidden><summary>Open construction of raw data</summary><pre></pre></details>`;
}

function download(it, ext) {
  const body = ext === 'py' ? `# ${it.id} | ${it.en}\n# ${it.briefZh}\n# ${it.row.submission_url}\n\ndef fun(n, time_budget_s, seed):\n    raise NotImplementedError("Return the construction.")\n`
    : JSON.stringify({family:it.id, author:'your-lowercase-github-login'},null,2)+'\n';
  const url = URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url; a.download = ext === 'py' ? 'solver.py' : 'meta.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url),800);
}

function openModal(id, from, selection) {
  const it = byId.get(id);
  if (!it || modal.open) return;
  returnEl = from || document.activeElement;
  selectFamily(id);
  if (it.config) renderConfigModal(it,selection);
  else renderModal(it);
}

function renderModal(it, saved) {
  const id = it.id;
  modalItem = it;
  modalTier = saved?.tier <= it.row.tier_count ? saved.tier : 1;
  shownStage = -1;
  const fam = F[id], records = Object.values(it.family.results);
  const official = it.official?.model;
  const open = openForSubmission(it);
  modalProgram = official ? officialOption : it.family.author_leaderboard?.[0]?.best_result_id || records[0]?.result_id;
  if (saved && (saved.program === officialOption ? official : it.family.results[saved.program])) {
    modalProgram = saved.program;
  }
  const marker = proofLabel(it);
  const headlineScore = official?.score ?? it.score;
  const score = headlineScore == null ? '<b style="color:var(--ink3)">—</b><span>No results yet</span>'
    : `<b style="color:${band(headlineScore)}">${fmt(headlineScore)}</b><span>${official ? 'Official Sol' : 'Received Best'} · Five-size mean</span>`;
  const choices = records.map(r=>`<option value="${esc(r.result_id)}">${esc(programLabel(r))}</option>`);
  if (official) choices.unshift(`<option value="${officialOption}">Official Sol · Official evaluation</option>`);
  const picker = choices.length ? `<label>Program <select id="m-program">${choices.join('')}</select></label>` : '';
  const submission = open ? `<p>${modalLink(it.row.submission_url,'View the public page, examiners and presentations')}</p>
    <div class="dl"><button type="button" data-dl="py">Download solver.py Templates</button><button type="button" data-dl="json">Download meta.json</button></div>` : '';
  const direction = {max:'Maximize',min:'Minimize'}[it.direction];
  const tabs = Array.from({length:it.row.tier_count},(_,i)=>
    `<button type="button" data-tier="${i+1}">Size ${i+1}</button>`).join('');
  $('m-in').innerHTML = `<div class="m-head">
    <div style="min-width:0"><div class="m-meta"><span class="tile-id">${esc(id)}</span><span class="chip">${esc(it.areaZh)}</span>
      <span class="chip">${it.history ? 'Practice examples only' : open ? 'Open submissions' : 'Closed to submissions'}</span>${direction ? `<span class="chip">${direction}</span>` : ''}${marker ? `<span class="chip">${marker}</span>` : ''}</div>
      <h2 id="m-title">${esc(it.en)}</h2><p class="m-brief">${esc(it.briefZh)}</p></div>
    <div style="display:flex;gap:16px;align-items:flex-start"><div class="m-score"${it.history ? ' hidden' : ''}>${score}</div><button type="button" class="close" data-close aria-label="Close">×</button></div></div>
    <div class="m-body ${it.history ? 'practice-body' : ''}"><div>
      <section class="panel"><div class="p-h"><h3>${it.history ? 'Practice examples' : 'Construction view'}</h3><span id="m-practice-origin">${fam ? 'Public example' : 'Pending'}</span></div>${modalStage(fam)}</section>
      <section class="panel def"><div class="p-h"><h3>Problem definition</h3></div><p>${esc(it.row.definition || it.briefZh)}</p><div data-math-objective="${esc(it.id)}"></div>
        
        ${submission}</section>
      <section class="panel"><p class="src"><b>Source</b>　${esc(it.row.source_name || 'No open source records available')}<br><b>Protocol version</b>　${esc(it.row.benchmark_version || 'No public version available')}</p></section>
    </div><div${it.history ? ' hidden' : ''}>
      <section class="panel"><div class="p-h"><h3>Verified results</h3>${picker}</div><div id="m-program-info">${modalProgramInfo()}</div></section>
      <section class="panel"><div class="p-h"><h3>Results and baselines by size</h3><div class="ref-tabs" id="ref-tabs">${tabs}</div></div>
        <div id="ref-box"></div></section>
    </div></div>`;
  if (!modal.open) modal.showModal();
  modalOpen = true;
  $('m-in').querySelector('.m-body').scrollTop = 0;
  if (picker) $('m-program').value = modalProgram;
  $('m-witness-data')?.addEventListener('toggle', event=>fillWitnessData(event.currentTarget));
  mPlay = fam ? player(order(fam)) : null;
  const cv = $('m-canvas');
  const resize = () => { if (modal.open && cv.isConnected) { stageSize = fitCanvas(cv); displayStage(); } };
  stageObserver = new ResizeObserver(resize);
  stageObserver.observe(cv);
  stageSize = fitCanvas(cv);
  selectModalProgram(modalProgram, saved?.selection === 'program');
  if (mPlay && saved?.selection !== 'program') {
    const modes = [...modal.querySelectorAll('[data-play-mode]')].map(b=>b.dataset.playMode);
    startStage(modes.includes(saved?.selection) ? saved.selection : modes[0]);
  } else if (!mPlay) { stageSelection = 'current'; displayStage(); }
  if (!saved) return;
  if (saved.selection === 'winner') updateTier(true);
  if (saved.selection === 'stage' && saved.frame && mPlay) {
    const old = saved.frame;
    const index = mPlay.seq.findIndex(frame=>frame.stage === old.stage && frame.resultId === old.resultId &&
      officialFrame(frame) === officialFrame(old) && Boolean(frame.reference_current) === Boolean(old.reference_current));
    if (index >= 0) { stageSelection = 'stage'; pinStage(index); }
  }
  const focus = saved.focus;
  const controls = [...modal.querySelectorAll('button,select,a')];
  const replacement = controls.find(control => focus.id && control.id === focus.id ||
    ['tier','close','dl','playMode','redraw'].some(key=>focus.dataset[key] !== undefined && control.dataset[key] === focus.dataset[key]) ||
    focus.dataset.st !== undefined && control.dataset.st === String(shownStage) ||
    focus.tagName === 'A' && control.tagName === 'A' && control.href === focus.href);
  (replacement || modal.querySelector('[data-close]')).focus({preventScroll:true});
  modal.querySelector('.m-body').scrollTop = saved.scroll;
}

function resetModalPlayer() {
  revealStarted = null; mPlay = null; stageSize = null;
  cancelAnimationFrame(mRaf);
  stageObserver?.disconnect(); stageObserver = null;
}

function refreshOpenModal() {
  if (!modal.open) return;
  const next = byId.get(modalItem.id);
  if (!next) { closeModal(); return; }
  if (configModal) {
    renderConfigModal(next,{configId:configModal.cfg.id,entryId:configModal.entryId,playing:configModal.playing,
      firstBeat:configModal.firstBeat, playlist:configModal.scene?.frames.map(frame=>frame.resultId),
      gather:configModal.gather,
      scroll:modal.querySelector('.m-body').scrollTop,focus:document.activeElement});
    return;
  }
  const saved = {tier:modalTier, program:modalProgram, selection:stageSelection,
    frame:mPlay?.seq[shownStage], focus:document.activeElement, scroll:modal.querySelector('.m-body').scrollTop};
  resetModalPlayer();
  renderModal(next,saved);
}

function closeModal() { if (modal.open) modal.close(); }
motionPreference.addEventListener('change', () => {
  if (!modal.open) return;
  if (configModal) chooseConfigEntry(configModal.entryId,configModal.playing);
  else { updatePlaybackButtons(); displayStage(); }
});
modal.addEventListener('close', () => {
  modalOpen = false; configModal = null; resetModalPlayer();
  $('m-in').replaceChildren();
  const catalog = $(returnEl?.classList.contains('table-topic') ? 'catalog-table' : 'regions');
  const source = returnEl?.isConnected ? returnEl : [...catalog.querySelectorAll('button[data-id]')].find(b=>b.dataset.id===modalItem.id);
  source?.focus({preventScroll:true});
});
modal.addEventListener('change', e => {
  if (e.target.id === 'm-program') selectModalProgram(e.target.value);
});
modal.addEventListener('click', e => {
  if (e.target === modal || e.target.closest('[data-close]')) return closeModal();
  if (configModal) return handleConfigModalClick(e.target);
  const tier = e.target.closest('[data-tier]');
  if (tier) { modalTier = Number(tier.dataset.tier); updateTier(true); return; }
  const stage = e.target.closest('[data-st]');
  if (stage && mPlay) { stageSelection = 'stage'; pinStage(Number(stage.dataset.st)); return; }
  if (e.target.closest('[data-redraw]') && mPlay && shownStage >= 0) {
    stageSelection = 'stage'; pinStage(shownStage); return;
  }
  const playButton = e.target.closest('[data-play-mode]');
  if (playButton && mPlay) {
    const mode = playButton.dataset.playMode;
    if (stageSelection === mode) {
      stageSelection = 'stage';
      mPlay.pin(shownStage);
      updatePlaybackButtons();
      displayStage();
    } else startStage(mode);
    return;
  }
  const dl = e.target.closest('[data-dl]');
  if (dl && openForSubmission(modalItem)) download(modalItem,dl.dataset.dl);
});

function renderOfficialResults() {
  const host = $('official-results');
  if (pilot.config_feed) { host.dataset.revision=pilot.config_feed.revision; return; }
  const measured = items.filter(it=>it.official?.model);
  const expanded = host.querySelector('details')?.open || false;
  if (!measured.length) {
    host.textContent = pilot.data_kind === 'ui_fixture' ? '' : 'Officially measured version to be synchronized.';
    return;
  }
  const rows = measured.map(it=>{
    const model = it.official.model;
    return `<tr><td><button class="model-choice" type="button" data-official-id="${esc(it.id)}">${esc(it.id)}　${esc(it.zh)}</button></td>
      <td>${esc(model.model)} · ${esc(model.effort)}</td><td>${esc(generationTitle[model.generation] || model.generation)}</td>
      <td class="num">${fmt(model.score)}</td><td>${F[it.id]?.frames.some(f=>f.official)?'Public construction verified':'Awaiting visualization'}</td></tr>`;
  }).join('');
  const verified = measured.filter(it => F[it.id]?.frames.some(frame => frame.official)).length;
  host.dataset.revision = pilot.official_feed.revision;
  host.innerHTML = `<details ${expanded?'open':''}><summary>Official Sol Subject-by-issue achievements · ${measured.length} Question determined, ${verified} A verified public architecture</summary>
    <p class="lb-note">Select the title to look at the results of the five grades and open exercises <code>${esc(pilot.official_feed.revision.slice(0,12))}</code></p>
    <div class="lb-table-wrap"><table class="lbt"><thead><tr><th>Problem family</th><th>Model</th><th>Source of procedure</th><th>Five-size mean</th><th>Public Presentation</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
$('official-results').addEventListener('click', e=>{
  const button = e.target.closest('[data-official-id]');
  if (button) openModal(button.dataset.officialId, button);
});
renderOfficialResults();

// Only validated whole revisions replace the current in-memory scene and boards.
function applyAtlasRevision(update) {
  const next = publicAtlas({...pilot,...update},bandLight);
  const focused = zoom.target ? zoom.id : null;
  const pinnedFrame = focused && zoom.play.pinned != null ? zoom.seq[zoom.play.pinned] : null;
  const authorFamily = $('author-family').value;
  Object.assign(pilot,update);
  if (typeof agentPicker !== "undefined") agentPicker.refresh();
  D = next; F = next.frames; items = sortedItems(next);
  byId = new Map(items.map(it=>[it.id,it]));
  configureModelGroups();
  renderBoard();
  renderAtlasStats();
  renderRegions();
  renderAuthors(authorFamily);
  renderOfficialResults();
  if (focused && tour.includes(focused)) {
    zoomTo(focused);
    if (pinnedFrame) {
      const index = zoom.seq.findIndex(frame =>
        frame.stage === pinnedFrame.stage && frame.resultId === pinnedFrame.resultId);
      if (index >= 0) zoom.play.pin(index);
    }
  }
  refreshOpenModal();
}
const configRoute = document.body.dataset.configPilot;
if (!$('pilot-snapshot') && pilot.data_kind !== 'ui_fixture' && (configRoute || document.body.dataset.official)) {
  let checking = false;
  const refresh = async () => {
    if (checking || document.hidden) return;
    checking = true;
    try {
      if (configRoute) {
        const update=configAtlasFeeds(await atlasJSON(configRoute),pilot.config_feed.family_id);
        const {config_feed}=update;
        if (pilot.config_feed.revision !== config_feed.revision) {
          const configId=pilot.config_feed.configurations[configBoardIndex]?.id;
          configBoardIndex=Math.max(0,config_feed.configurations.findIndex(cfg=>cfg.id===configId));
          applyAtlasRevision(update);
        }
      } else {
        const official_feed=checkOfficialFeed(await atlasJSON(document.body.dataset.official));
        if (pilot.official_feed?.revision !== official_feed.revision) applyAtlasRevision({official_feed});
      }
    } catch (error) { console.warn('Keep previous complete version of data',error); }
    finally { checking = false; }
  };
  window.setInterval(refresh,15000);
  document.addEventListener('visibilitychange', refresh);
}
/* ---------------- per-configuration JSON pilot ---------------- */
function configCoverageLabel(feed) {
  const count = feed.configurations.filter(cfg=>configPilotEntries(cfg).some(record=>record.kind === 'community')).length;
  return 'Community coverage ' + count + ' / ' + feed.configurations.length;
}

function configObjective(value, includeExact=true) {
  const text = String(value);
  const parts = text.split('/');
  if (parts.length !== 2) return esc(text);
  const valueAsNumber = Number(parts[0])/Number(parts[1]);
  if (!Number.isFinite(valueAsNumber)) return esc(text);
  return '<span title="' + esc(text) + '">≈ ' + new Intl.NumberFormat('en-US',{
    useGrouping:false, maximumFractionDigits:4
  }).format(valueAsNumber) + '</span>' + (includeExact ? '<small class="cfg-exact"> ' + esc(text) + '</small>' : '');
}

function configTable(columns, rows) {
  return '<div class="lb-table-wrap"><table class="lbt"><thead><tr>' +
    columns.map(label=>'<th scope="col">'+esc(label)+'</th>').join('') +
    '</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}

function configScoreCells(configs, row, indexPrompt) {
  return row.scores.map((score,index)=> {
    if (score == null) return '<td class="num">—</td>';
    const record = row.records[index][0];
    return '<td class="num"><button class="model-choice" type="button" data-open-config="' +
      esc(configs[index].id) + '" data-open-entry="' + esc(record.id) + '" aria-label="' +
      esc(indexPrompt+', n = '+configs[index].n+', '+fmt(score)+' points') + '" title="Unrounded score '+
      esc(String(score))+'">' + fmt(score) + '</button></td>';
  }).join('');
}

function renderConfigModelBoard() {
  const feed = pilot.config_feed;
  const rows = configPilotStanding(feed,'model');
  const ranked = rows.filter(row=>row.total !== null).length > 1;
  let previous = null, rank = 0;
  $('lb-scope').replaceChildren();
  const ids=Object.keys(pilot.config_feeds);
  if (ids.length>1) {
    const picker=document.createElement('select');
    picker.setAttribute('aria-label','Select a problem family');
    for (const id of ids) picker.add(new Option(id,id,false,id===feed.family_id));
    picker.onchange=()=>selectFamily(picker.value);
    $('lb-scope').append(picker);
  }
  $('author-family').value=feed.family_id;
  $('lb-scope-note').textContent = feed.family_id + ' · ' + feed.protocol_version +
    ' · Independent budget per size: '+feed.model_budget_seconds+' seconds · Revision '+feed.revision.slice(0,12);
  if (!rows.length) {
    $('lbt').innerHTML = '<tbody><tr><td>No official model runs for this protocol yet.</td></tr></tbody>';
    return;
  }
  const columns = feed.configurations.map(cfg=>'<th scope="col">n = '+cfg.n+'</th>').join('');
  const body = rows.map((row,index)=>{
    if (previous !== row.total) rank = index+1;
    previous = row.total;
    return '<tr><td>'+(ranked && row.total !== null ? rank : '—')+'</td><td>'+
      esc(row.name)+(row.version ? '<small class="cfg-exact"> '+esc(row.version)+'</small>' : '')+'</td>'+
      configScoreCells(feed.configurations,row,row.name)+'<td>'+row.coverage+' / 5</td><td>'+fmt(row.total)+'</td></tr>';
  }).join('');
  $('lbt').innerHTML = '<thead><tr><th>Name</th><th>Official model</th>'+columns+
    '<th>Coverage</th><th>Five-size mean</th></tr></thead><tbody>'+body+'</tbody>';
}

function configEntryButton(cfg, record) {
  return '<button class="model-choice" type="button" data-open-config="' + esc(cfg.id) +
    '" data-open-entry="' + esc(record.id) + '">' + esc(record.author_name) + '</button>';
}
function configReplication(record) {
  return record.replication ? 'Published Base replication' : '—';
}

function configResultScore(record) {
  const rounded=fmt(record.score);
  const slight=rounded==='50.00' && !record.replication ?
    {win:'Slightly above the Base',loss:'Slightly below the Base'}[record.outcome] : null;
  const precision=esc(String(record.score));
  return '<span title="Unrounded score '+precision+'"><b style="color:'+band(record.score)+'">'+rounded+'</b> points</span>'+
    (slight ? ' · '+slight+'<small class="cfg-exact">Unrounded score '+precision+'</small>' : '')+
    (record.replication ? ' · Published Base replication' : '');
}

function renderConfigAuthorBoard() {
  const feed = pilot.config_feed;
  const configs = feed.configurations, cfg = configs[configBoardIndex] || configs[0];
  const authors = configPilotStanding(feed,'community');
  const rows = authors.filter(row=>row.records[configBoardIndex]?.length)
    .sort((a,b)=>b.scores[configBoardIndex]-a.scores[configBoardIndex] || a.key.localeCompare(b.key));
  let rank = 0, previous = null;
  const boardRows = rows.map((row,index)=>{
    const [best,...earlier] = row.records[configBoardIndex];
    if (previous!==best.score) rank=index+1;
    previous=best.score;
    const history = earlier.length ? '<details><summary>Other submissions: '+earlier.length+'</summary>' + earlier.map(record=>
      '<p class="lb-note">'+configEntryButton(cfg,record)+' · '+fmt(record.score)+' points · '+
      configObjective(record.objective)+' · '+publicBoardLink(record.pr_url,'PR')+'</p>').join('')+'</details>' : '';
    return '<tr><td>'+rank+'</td><td>'+configEntryButton(cfg,best)+history+'</td><td class="num">'+
      configObjective(best.objective)+'</td><td>'+configResultScore({...best,replication:false})+'</td><td>'+configReplication(best)+
      '</td><td>'+publicBoardLink(best.pr_url,'PR')+'</td></tr>';
  });
  let complete = 0;
  previous = null; rank = 0;
  const totals = authors.map(row=>{
    if (row.total!==null) {
      complete++;
      if (previous!==row.total) rank=complete;
      previous=row.total;
    }
    return '<tr><td>'+(row.total===null ? '—' : rank)+'</td><td>'+esc(row.name)+'</td><td>'+
      row.coverage+' / 5</td><td>'+fmt(row.total)+'</td></tr>';
  });
  $('author-board').innerHTML = '<label>Public size <select data-config-board>'+
    configs.map((item,i)=>'<option value="'+i+'"'+(item===cfg?' selected':'')+'>n = '+item.n+'</option>').join('')+
    '</select></label><h3>Configuration leaderboard</h3>'+(boardRows.length ? configTable(['Name','Author','Objective','Score','Replication','Submit'],boardRows) :
    '<p class="lb-note">The Base is verified. This size has no community submissions yet.</p>')+'<h3>Family standings</h3>'+
    (totals.length ? configTable(['Name','Author','Coverage','Five-size mean'],totals) : '<p class="lb-note">No verified community results yet.</p>');
  renderConfigCurve();
}

function renderConfigCurve() {
  const feed = pilot.config_feed;
  const series = [...configPilotStanding(feed,'model'),...configPilotStanding(feed,'community')];
  const selected = series.find(row=>row.key===configCurveKey) || series[0];
  configCurveKey = selected?.key ?? null;
  const y = score=>235-2*score;
  const x = i=>68+i*126;
  const axes = [0,25,50,75,100].map(score=>'<line class="'+(score===50?'cv-ref':'cv-axis')+'" x1="55" x2="598" y1="'+
    y(score)+'" y2="'+y(score)+'"/><text class="cv-t" text-anchor="end" x="48" y="'+(y(score)+4)+'">'+score+'</text>').join('');
  const marks = feed.configurations.map((cfg,index)=>{
    const score=selected?.scores[index];
    const dot=score == null ? '' : '<circle class="cv-dot on" style="--c:#3b6fe0" r="5" cx="'+x(index)+'" cy="'+y(score)+
      '"><title>n = '+cfg.n+' · '+fmt(score)+' points</title></circle><text class="cv-t" text-anchor="middle" x="'+x(index)+'" y="'+
      (y(score)-12)+'">'+fmt(score)+'</text>';
    return dot+'<text class="cv-t" text-anchor="middle" x="'+x(index)+'" y="263">n = '+cfg.n+'</text>';
  }).join('');
  const select = series.length ? '<label>Result <select data-config-curve>'+series.map((row,i)=>
    '<option value="'+i+'"'+(row===selected?' selected':'')+'>'+esc(row.name+(row.version?' · '+row.version:''))+'</option>').join('')+'</select></label>' : '';
  $('lb-curve').innerHTML=select+'<svg viewBox="0 0 620 280" role="img" aria-label="Independent achievements on an open scale, 50 Division Base">'+axes+marks+'</svg>';
  $('curve-finding').textContent=selected ? selected.name+' · '+selected.coverage+' / 5 sizes completed'
    : 'No scores yet. The reference line marks 50 points.';
}

function configPilotCopy() {
  const hero = document.querySelector('.hero .lede');
  hero.innerHTML = 'Explore <b id="n-fam">…</b> problem families across <b id="n-areas">…</b> fields. ' + Object.keys(pilot.config_feeds || (pilot.config_feed ? {current:pilot.config_feed} : {})).length + ' families are open for submissions.';
  document.querySelector('.about-lead p').textContent='For each size, the evaluator verifies a concrete construction and measures its objective. A Base may come from a published construction, a cross-size transfer or an internal search.';
  document.querySelector('.steps').innerHTML=[
    ['Choose a size','Open a problem and select one of its five public configurations.'],
    ['Build a construction','Submit one mathematical object as a JSON file.'],
    ['Verify the objective','The evaluator independently checks feasibility. An exact, cited replication of the Base earns 50 points.'],
    ['Compare results','Each size has its own leaderboard. The five-size mean is available when an author has a verified result at every size.']
  ].map(([title,body])=>'<li><h3>'+title+'</h3><p>'+body+'</p></li>').join('');
  document.querySelector('#board .sec-sub').textContent='Official model runs use an independent generation budget for each size.';
  document.querySelector('#authors .sec-sub').textContent='View each author’s best verified construction for a size and their overall result across five sizes.';
  $('author-family').closest('label').hidden=Object.keys(pilot.config_feeds || (pilot.config_feed ? {current:pilot.config_feed} : {})).length===1;
  document.querySelector('#scaling h2').textContent='Scores across five sizes';
  document.querySelector('#scaling .ch-text > p').textContent='Each size accepts its own JSON construction. Missing scores are left blank. The dashed line marks the Base.';
  document.querySelector('#scaling .ch-hint').textContent='Select an author or a model to see scores by size.';
  $('domains').hidden=true;
  $('score-legend').setAttribute('aria-label','The pilot cluster’s total five-tier community breakdown');
  if (pilot.config_feed.data_kind === 'ui_fixture') {
    $('data-notice').hidden=false;
    $('data-notice').textContent='Test fixture: these submissions and scores are illustrative.';
  }
}

function renderConfigModal(item, saved) {
  resetModalPlayer();
  modalItem=item;
  const feed=item.config;
  const cfg=feed.configurations.find(candidate=>candidate.id===saved?.configId) || feed.configurations[0];
  const retainedDetails = saved?.playing !== undefined && configModal?.cfg.id === cfg.id
    ? [...modal.querySelectorAll('details[id][open]')].map(detail=>detail.id) : [];
  configModal={cfg,scene:configPilotScene(item.row,cfg),entryId:saved?.entryId ?? 'base',playing:false};
  const {scene}=configModal;
  if (configModal.entryId!=='base' && !scene?.byRecord.has(configModal.entryId)) {
    configModal.entryId='base';
  }
  const scaleButtons=feed.configurations.map(candidate=>
    `<button type="button" data-cfg-change="${esc(candidate.id)}" aria-label="Public size n = ${candidate.n}"
       aria-pressed="${candidate===cfg}"><span aria-hidden="true" class="cfg-n-label">n = </span>${candidate.n}</button>`).join('');
  const markers=scene?.frames.map((frame,index)=>
    `<button type="button" data-cfg-marker="${esc(frame.resultId)}" aria-label="${esc('Show construction '+(index+1)+': '+frame.stage)}"
       title="${esc(frame.stage)}" aria-pressed="false"></button>`).join('') || '';
  const isPacking=feed.family_id==='PK06';
  const study = isPacking || feed.family_id==='DG07';
  const measure = isPacking ? 'Enclosing radius' : 'Unit-distance pairs';
  const brief = isPacking ? 'Pack disks of radii 1 through n into the smallest enclosing circle.' :
    'Place n distinct points in the plane to maximize the number of pairs exactly one unit apart.';
  const definition = isPacking
    ? `Pack disks of radii 1 through ${cfg.n} into the smallest circle centered at the origin. Tangency is allowed; disk interiors must be disjoint. Let <i>c</i><sub>i</sub> denote the center of disk <i>i</i>.`
    : feed.family_id==='DG07' ? `Choose ${cfg.n} distinct points in the plane. Count each unordered pair exactly one unit apart once. Maximize this count.` : esc(item.row.definition || item.briefZh);
  const proof=item.row.proven_optimality ? `<span class="chip">${proofLabel(item)}</span>` : '';
  const board=study ? null : renderConfigModalRanking(cfg);
  const definitionPanel = `<section class="cfg-definition" aria-labelledby="cfg-definition-title">
          <h3 id="cfg-definition-title">Problem definition</h3><p>${definition}</p><div data-math-objective="${esc(item.id)}"></div>
          ${cfg.constraints ? `<p>${esc(cfg.constraints)}</p>` : ''}
        </section>`;
  const historical = feed.protocol_version === "pk06-json-v1";
  $('m-in').innerHTML=`<header class="m-head cfg-head ${study ? 'study-head' : ''}"><div>
      <div class="m-meta"><span class="tile-id">${esc(item.id)}</span><span>${study ? (historical ? 'Archived results · PK06 v1' : isPacking ? 'Disk packing' : 'Discrete geometry') : 'Verified JSON submissions'}</span>${proof}</div>
      <h2 id="m-title" tabindex="-1" autofocus>${esc(item.en)}</h2>${study ? `<p class="study-brief">${brief}</p>` : ''}
    </div><button class="close" type="button" data-close aria-label="Close the card">×</button></header>
    <div class="cfg-options ${study ? 'study-options' : ''}">${study ? '<span>Public size</span>' : ''}<div class="tabs" role="group" aria-label="Public size">${scaleButtons}</div></div>
    <div class="m-body cfg-body ${study ? 'study-body' : ''}">
      <div class="cfg-study">
        ${study ? `<div class="study-stage-title"><h3>Construction</h3><span>${measure} ${isPacking?'↓':'↑'}</span></div>` : definitionPanel}
        <figure class="cfg-figure"><div class="stage cfg-stage">
          ${scene ? '<canvas id="cfg-canvas" role="img"></canvas>' : '<div class="stage-empty">No geometric view available</div>'}
          <span id="cfg-origin" class="cfg-origin"></span>
          ${scene ? `<div class="cfg-stage-tools"><div class="cfg-stage-actions">
              <button type="button" data-cfg-play>Pause</button>
              <button type="button" data-cfg-replay title="Replay this construction">Replay</button>
            </div><div class="cfg-position"><div class="cfg-markers" role="group" aria-label="Construction carousel">${markers}</div>
            <span id="cfg-frame-number"></span></div></div>` : ''}
        </div>
        <figcaption id="cfg-objective"><div class="cfg-reading">
          <span>${study?measure:'Objective'} <strong id="cfg-approx"></strong></span><span id="cfg-score"></span>
        </div><div id="cfg-sources"></div>
        </figcaption></figure>
        ${study ? `<details class="study-formula"><summary>Definition and constraints</summary>${definitionPanel}</details>` : ''}
      </div>
      <div class="cfg-aside cfg-results">
        ${study ? configStudyPanels(cfg) : `        <section aria-labelledby="cfg-official-title" data-cfg-board="official">
          <div class="cfg-section-head"><h3 id="cfg-official-title">Official model</h3><span>n = ${cfg.n}</span></div>
          ${board.official}
        </section>
        <section id="cfg-submit" data-cfg-submission></section>
        <section aria-labelledby="cfg-results-title" data-cfg-board="community">
          <div class="cfg-section-head"><h3 id="cfg-results-title">Top contributors</h3><span>Personal best · Top ${CONFIG_SHOWCASE_LIMIT}</span></div>
          ${board.community}
        </section>`}
        ${study && !historical ? '<section id="cfg-submit" data-cfg-submission></section>' : ''}
      </div>
    </div>`;
  if (!modal.open) modal.showModal();
  modalOpen=true;
  if ($('cfg-submit')) mountConfigSubmission($('cfg-submit'),feed,cfg);
  for (const id of retainedDetails) {
    const detail=$(id);
    if (detail && modal.contains(detail)) detail.open=true;
  }
  const scaleGroup=modal.querySelector('.cfg-options .tabs');
  scaleGroup.addEventListener('keydown',event=>{
    const buttons=[...scaleGroup.querySelectorAll('button')];
    const index=buttons.indexOf(event.target);
    if (index<0) return;
    const next={ArrowLeft:(index+buttons.length-1)%buttons.length,ArrowRight:(index+1)%buttons.length,
      Home:0,End:buttons.length-1}[event.key];
    if (next!==undefined) {
      event.preventDefault();
      buttons[next].focus();
      buttons[next].click();
    }
  });
  if (scene) {
    mPlay=player(scene.frames);
    const canvas=$('cfg-canvas');
    const resize=()=>{if (canvas.isConnected) {stageSize=fitCanvas(canvas);drawConfigStage();}};
    stageObserver=new ResizeObserver(resize);
    stageObserver.observe(canvas);
    stageSize=fitCanvas(canvas);
  }
  initConfigStage(saved);
  if (saved?.scroll) $('m-in').querySelector('.m-body').scrollTop=saved.scroll;
  if (saved?.focus && !modal.querySelector('[data-cfg-submission] dialog[open]')) {
    const focus=saved.focus;
    const controls=[...modal.querySelectorAll('button,a,summary,input,textarea,select')];
    const control=controls.find(node=>node.tagName===focus.tagName && (
      focus.id && node.id===focus.id ||
      Object.keys(focus.dataset).some(key=>node.dataset[key]===focus.dataset[key]) ||
      node.tagName==='A' && focus.href===node.href ||
      node.tagName==='SUMMARY' && focus.parentElement?.id && focus.parentElement.id===node.parentElement?.id));
    (control || modal.querySelector('[data-close]')).focus({preventScroll:true});
  }
}

function configStudyPanels(cfg) {
  const minimize=cfg.direction==='min';
  const places=configShowcaseStandings(cfg);
  // Compare the underlying rationals before rounding for display.
  const [base,den]=configObjectiveFraction(cfg.base.objective);
  let leader=null, best=base, bestDen=den;
  for (const record of configPilotEntries(cfg)) {
    const [num,d]=configObjectiveFraction(record.objective);
    if (minimize ? num*bestDen < best*d : num*bestDen > best*d) {
      leader=record; best=num; bestDen=d;
    }
  }
  const gap=minimize ? base*bestDen-best*den : best*den-base*bestDen;
  const percent=100*Number(gap)/Number(base*bestDen);
  const gain=gap===0n ? '0%' : new Intl.NumberFormat('en-US',{maximumSignificantDigits:3}).format(percent)+'%';
  const metric=(label,value,note)=>`<div><dt>${label}</dt><dd>${value}</dd><small>${note}</small></div>`;
  const baseLabel=configBaseLabel(cfg);
  const jointBest = !leader && places.find(({record})=>{
    const [num,d]=configObjectiveFraction(record.objective);
    return num*den === base*d;
  });
  const bestName=leader?.author_name || (jointBest ? 'Base · matched by '+jointBest.record.author_name : 'Base');
  const stats=`<section class="study-summary"><h3>Results for n = ${cfg.n}</h3><dl>${
    metric(minimize?'Base radius':'Base pair count',configObjective(cfg.base.objective,false),esc(baseLabel))}${
    metric(minimize?'Best radius':'Best pair count',configObjective(leader?.objective ?? cfg.base.objective,false),esc(bestName))}
    </dl><p class="study-gain"><strong>${gain}</strong> ${minimize?'radius reduction':'increase in pairs'} from Base</p></section>`;
  const rows=places.map(({record,rank})=>`<li><button type="button" class="cfg-result study-row" data-cfg-entry="${esc(record.id)}" aria-pressed="false">
    <span class="cfg-place">${rank}</span><span class="cfg-who">${esc(record.author_name)}<small>${record.kind==='model'?'Official model':'Community'}${record.replication?' · Base replication':''}</small></span>
    <span>${configObjective(record.objective,false)}</span><strong>${fmt(record.score)}</strong></button></li>`).join('');
  return stats+`<section class="study-board"><div class="cfg-section-head"><h3>Top 5</h3><span>n = ${cfg.n}</span></div>${rows ?
    `<div class="study-columns" aria-hidden="true"><span>#</span><span>Constructor</span><span>${minimize?'Radius':'Pairs'}</span><span>Score</span></div><ol>${rows}</ol>` :
    '<p class="cfg-empty">Awaiting the first verified submission for this size.</p>'}</section>`;
}

function configModalResult(record, rank=null) {
  const name=record.model_version==='gpt-6.2-sol · high' ? 'Sol High' : record.author_name;
  const official=record.kind==='model' ? ' data-cfg-official' : '';
  const ranked=rank===null ? '' : ` data-cfg-ranked="${rank}"`;
  const number=rank===null ? '' : `<span class="cfg-place" aria-label="Rank ${rank}">${rank}</span>`;
  const pr=record.pr_url?.match(/\/pull\/(\d+)\/?$/);
  const reference=rank===null && pr ? `<small>PR #${pr[1]}</small>` : '';
  return `<li><button type="button" class="cfg-result" data-cfg-entry="${esc(record.id)}"${ranked}${official} aria-pressed="false"
    title="${esc(record.author_name+' · '+record.score+' points')}">${number}<span class="cfg-who">${esc(name)}
    ${record.replication?'<small>Base replication</small>':''}${reference}</span>
    <span class="cfg-result-score">${fmt(record.score)}</span></button></li>`;
}

function renderConfigModalRanking(cfg) {
  const records=configPilotEntries(cfg);
  const models=records.filter(record=>record.kind==='model').sort((a,b)=>b.score-a.score || a.id.localeCompare(b.id));
  const authors=records.filter(record=>record.kind==='community');
  const places=configCommunityPlaces(cfg,authors);
  const list=rows=>`<ul>${rows.map(record=>configModalResult(record)).join('')}</ul>`;
  const extraModels=models.length>1 ? `<details id="cfg-more-models" class="cfg-more-results"><summary>Other official records · ${models.length-1}</summary>
    ${list(models.slice(1))}</details>` : '';
  return {
    official:models.length ? list([models[0]])+extraModels : '<p class="cfg-empty">No official model results for this size yet.</p>',
    community:places.length ? `<ol>${places.map(({record,rank})=>configModalResult(record,rank)).join('')}</ol>` :
      '<p class="cfg-empty">No ranked community submissions for this size yet.</p>',

  };
}

function configCurrentRecord() {
  const {cfg,entryId}=configModal;
  return entryId==='base' ? {...cfg.base,id:'base',author_name:'Base'} :
    configPilotEntries(cfg).find(record=>record.id===entryId);
}

function renderConfigReadout(note) {
  const {cfg,entryId,playing,scene}=configModal;
  const record=configCurrentRecord();
  const score=entryId==='base' ? 50 : record.score;
  const frame=scene?.byRecord.get(entryId);
  $('cfg-origin').textContent=record.author_name+' · n = '+cfg.n;
  $('cfg-approx').innerHTML=configObjective(record.objective,false);
  $('cfg-score').innerHTML=configResultScore({...record,score});
  const source=record.source;
  const references=source ? [
    configBaseLabel(cfg), publicBoardLink(source.url,source.label)
  ] : [
    record.kind==='model'?'Official model':'Community construction', record.pr_url && publicBoardLink(record.pr_url,'Inspect PR'),
    record.source_url && publicBoardLink(record.source_url,'View Source')
  ];
  for (const alias of frame?.aliases || []) {
    if (alias.id!==entryId && alias.id!=='base') {
      const credit=alias.author_name+(alias.replication?' Replication':' · The same construction');
      references.push(publicBoardLink(alias.pr_url,credit));
    }
  }
  $('cfg-sources').innerHTML=references.filter(Boolean).join(' · ');
  $('cfg-canvas')?.setAttribute('aria-label',$('cfg-origin').textContent+'.'+(note || 'Verified Structure.'));
  for (const button of modal.querySelectorAll('.cfg-result')) {
    button.setAttribute('aria-pressed',String(button.dataset.cfgEntry===entryId));
  }
  if (scene) {
    const index=scene.frames.indexOf(frame);
    for (const marker of modal.querySelectorAll('[data-cfg-marker]')) {
      marker.setAttribute('aria-pressed',String(index>=0 && marker.dataset.cfgMarker===frame.resultId));
    }
    $('cfg-frame-number').textContent=index<0?'Selected':(index+1)+' / '+scene.frames.length;
    const play=modal.querySelector('[data-cfg-play]');
    play.hidden=reduced || scene.frames.length<2;
    play.disabled=play.hidden;
    play.dataset.playing=String(playing);
    play.textContent=playing?'Pause':'Play';
    play.setAttribute('aria-label',playing?'Pause carousel':'Play carousel');
    modal.querySelector('[data-cfg-replay]').hidden=reduced;
  }
}

function nextConfigBeat(time) {
  return Math.max(0,Math.ceil((time-atlasPlaybackStart)/FRAME_INTERVAL_MS));
}

function configGather(now) {
  // Begin immediately. Land on an atlas boundary with at least one transition's
  // worth of motion, so Base then gets its full, globally aligned reading beat.
  const beat=nextConfigBeat(now+FRAME_TRANSITION_MS);
  return {start:now,end:atlasPlaybackStart+beat*FRAME_INTERVAL_MS,beat};
}

function initConfigStage(saved) {
  const {scene,entryId}=configModal;
  const restoring=typeof saved?.playing==='boolean';
  const now=performance.now();
  const sameSequence=restoring && scene && saved.playlist?.length===scene.frames.length &&
    scene.frames.every((frame,i)=>saved.playlist[i]===frame.resultId);
  const gather=!reduced && entryId==='base' && scene?.byRecord.has('base') ?
    (restoring ? saved.gather : (!saved?.switched || ['PK06','DG07'].includes(modalItem.config.family_id)) && configGather(now)) : null;
  const anchor=sameSequence ? saved.firstBeat : gather?.beat ??
    (!restoring && entryId==='base' ? nextConfigBeat(now) : undefined);
  chooseConfigEntry(entryId,restoring ? saved.playing : entryId==='base',anchor,gather);
}

function chooseConfigEntry(id, playing=false, firstBeat, gather=null) {
  const {scene}=configModal;
  configModal.entryId=id;
  configModal.gather=gather || null;
  configModal.playing=Boolean(!reduced && playing && scene?.frames.length>1);
  const frame=scene?.byRecord.get(id);
  if (configModal.playing) {
    if (firstBeat===undefined) {
      const {beat,transition}=playbackTiming(performance.now());
      const slot=Math.max(0,scene.frames.indexOf(frame));
      firstBeat=beat-slot+(transition>.5 ? 1 : 0);
    }
    configModal.firstBeat=firstBeat;
    mPlay.restart('current',firstBeat);
  }
  renderConfigReadout(frame?.note);
  drawConfigStage();
}

function replayConfigEntry() {
  chooseConfigEntry(configModal.entryId,false,undefined,reduced ? null : configGather(performance.now()));
}

function drawConfigGather(ctx,frame,box,width,height,progress) {
  const clamp=t=>Math.max(0,Math.min(1,t));
  if (!frame.els.some(el=>el.t==='circle')) {
    for (const el of frame.els) drawEl(ctx,el,box,ease(progress),1);
    return;
  }
  for (let i=0;i<frame.els.length;i++) {
    const el=frame.els[i];
    if (el.k==='container') continue;
    const delay=(i*.618033989%1)*.1;
    const flight=ease(clamp((progress-delay)/.58));
    const ring=ease(clamp((progress-.58-delay)/.23));
    if (ring<1) {
      // The same disk always starts from the same scattered star on a replay or resize.
      const sx=(i*.754877666+.13)%1 * width, sy=(i*.569840291+.28)%1 * height;
      const x=sx+(box.ox+el.x*box.W-sx)*flight, y=sy+(box.oy+el.y*box.H-sy)*flight;
      ctx.globalAlpha=(.5+.5*flight)*(1-ring);
      ctx.fillStyle=COL.on; ctx.beginPath(); ctx.arc(x,y,1.25,0,2*Math.PI); ctx.fill();
    }
    if (ring>0) drawEl(ctx,{...el,r:el.r*ring},box,ring,1);
  }
  ctx.globalAlpha=1;
  const rim=ease(clamp((progress-.82)/.18));
  if (rim>0) {
    const container=frame.els[0];
    ctx.strokeStyle=COL.hot; ctx.lineWidth=1.45; ctx.beginPath();
    ctx.arc(box.ox+container.x*box.W,box.oy+container.y*box.H,
      container.r*box.H,-Math.PI/2,2*Math.PI*rim-Math.PI/2);
    ctx.stroke();
  }
}

function drawConfigStage(now=performance.now()) {
  cancelAnimationFrame(mRaf);
  if (!modal.open || !configModal || !stageSize || !mPlay) return;
  const {ctx,w,h}=stageSize, {scene,gather,playing,entryId}=configModal;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='rgba(200,218,255,.32)';
  for (let i=1;i<=56;i++) {
    ctx.beginPath(); ctx.arc(((i*.754877666)%1)*w,((i*.569840291)%1)*h,i%5===0 ? 1 : .65,0,2*Math.PI); ctx.fill();
  }
  const position=playing ? mPlay.at(now) : null;
  const frame=playing ? scene.frames[position.shown] : scene.byRecord.get(entryId);
  if (!frame) return;
  const box=boxIn(frame.aspect,16,9,w-32,h-18);
  if (gather && !reduced && now<gather.end) {
    const progress=Math.max(0,(now-gather.start)/(gather.end-gather.start));
    drawConfigGather(ctx,frame,box,w,h,progress);
  } else {
    configModal.gather=null;
    if (playing) drawPlayback(ctx,scene.frames,position,box,1,1.1,now);
    else for (const el of frame.els) drawEl(ctx,el,box,1,1.1);
  }
  if (playing && frame.resultId!==entryId) {
    configModal.entryId=frame.resultId;
    renderConfigReadout(frame.note);
  }
  if (!reduced && (playing || configModal.gather)) mRaf=requestAnimationFrame(drawConfigStage);
}

function handleConfigModalClick(target) {
  if (target.closest('[data-cfg-submission]')) return;
  const cfg=target.closest('[data-cfg-change]');
  if (cfg) {
    if (cfg.dataset.cfgChange!==configModal.cfg.id) renderConfigModal(modalItem,{
      configId:cfg.dataset.cfgChange,switched:true,entryId:'base',focus:cfg,scroll:$('m-in').querySelector('.m-body').scrollTop});
    return;
  }
  const entry=target.closest('[data-cfg-entry]'), marker=target.closest('[data-cfg-marker]');
  if (entry || marker) chooseConfigEntry(entry?.dataset.cfgEntry ?? marker.dataset.cfgMarker);
  else if (target.closest('[data-cfg-play]')) chooseConfigEntry(configModal.entryId,!configModal.playing);
  else if (target.closest('[data-cfg-replay]')) replayConfigEntry();
}

if (pilot.config_feed) {
  for (const host of [$('board'),$('authors')]) host.addEventListener('click',event=>{
    const button=event.target.closest('[data-open-config]');
    if (button) openModal(pilot.config_feed.family_id,button,
      {configId:button.dataset.openConfig,entryId:button.dataset.openEntry});
  });
  $('author-board').addEventListener('change',event=>{
    if (!event.target.matches('[data-config-board]')) return;
    configBoardIndex=Number(event.target.value);
    renderConfigAuthorBoard();
    $('author-board').querySelector('[data-config-board]').focus({preventScroll:true});
  });
  $('lb-curve').addEventListener('change',event=>{
    if (!event.target.matches('[data-config-curve]')) return;
    const feed=pilot.config_feed;
    const rows=[...configPilotStanding(feed,'model'),...configPilotStanding(feed,'community')];
    configCurveKey=rows[Number(event.target.value)]?.key ?? null;
    renderConfigCurve();
    $('lb-curve').querySelector('[data-config-curve]').focus({preventScroll:true});
  });
}
const q = new URLSearchParams(location.search);
if (q.get('open')) openModal(q.get('open'),null,{configId:q.get('config'),entryId:q.get('entry')});
if (q.get('zoom')) zoomTo(q.get('zoom'));
if (q.get('at') === 'catalogue') $('catalogue').scrollIntoView();
})().catch(error => {
  const notice = document.getElementById('data-notice');
  notice.hidden = false;
  notice.textContent = 'Open data is not loaded. Please refresh the page or open the generated offline preview.';
  console.error(error);
});
