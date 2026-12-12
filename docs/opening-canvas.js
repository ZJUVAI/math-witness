// Both the inline first paint and the interactive canvas use this same timeline.
function paintOpening(scenes) {
  const canvas = document.getElementById('sky');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const families = Object.values(scenes);
  const duration = 1700, stagger = 140;
  const clamp = t => Math.max(0,Math.min(1,t));
  const ease = t => t < .5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
  const start = performance.now();
  const end = start + duration + (families.length-1)*stagger;
  let finished = motion.matches;
  let surface, frameId, last = -Infinity;

  function anchors(family) {
    const points = [];
    const elements = family.frames[0].els;
    const hasDots = elements.some(e => e.t === 'dot');
    for (const e of elements) {
      if (e.t === 'dot' || (e.t === 'circle' && e.k !== 'container')) points.push([e.x,e.y]);
      else if (e.t === 'cell' && e.c !== 'off') points.push([e.x+e.w/2,e.y+e.h/2]);
      else if (!hasDots && e.t === 'poly') points.push(...e.pts);
      else if (!hasDots && e.t === 'seg') points.push([e.x1,e.y1],[e.x2,e.y2]);
      else if (e.t === 'arc') points.push([e.x1,e.y],[e.x2,e.y]);
    }
    const random = hash(family.id + '-opening');
    const stride = Math.max(1,Math.ceil(points.length/120));
    return points.filter((_,i) => i % stride === 0).map(([x,y]) => ({
      x,y,spread:random()-.5,depth:random(),delay:random()*.18,radius:.7+random()*.85
    }));
  }
  const origins = families.map(anchors);
  const font = '600 12px ' + getComputedStyle(document.body).fontFamily;

  function draw(surface, now) {
    const {ctx,w,h} = surface;
    const slots = skySlots(w,h,families.length);
    ctx.clearRect(0,0,w,h);
    if (motion.matches || now >= end) finished = true;
    drawSkyBackground(ctx,w,h,motion.matches ? 0 : now);
    slots.forEach((slot,i) => {
      const family = families[i];
      if (!family) return;
      const frame = family.frames[0];
      const box = boxIn(frame.aspect || family.aspect,slot.x,slot.y,slot.w,slot.h);
      if (!motion.matches) box.oy += Math.sin(now/2600 + hash(family.id)()*6.28)*4;
      const progress = finished ? 1 : clamp((now-start-i*stagger)/duration);
      const reveal = ease(clamp((progress-.65)/.35));
      if (progress > 0 && reveal < 1) {
        for (const star of origins[i]) {
          const flight = clamp((progress-star.delay)/.65);
          if (!flight) continue;
          const t = ease(flight);
          const sx = slot.x + slot.w/2 + star.spread * slot.w * 1.6;
          const sy = h - 16 - star.depth * Math.min(h*.12,90);
          const x = sx + (box.ox + star.x*box.W - sx)*t;
          const y = sy + (box.oy + star.y*box.H - sy)*t;
          ctx.globalAlpha = clamp(flight*5) * (1-reveal);
          ctx.fillStyle = COL.on;
          ctx.beginPath();
          ctx.arc(x,y,star.radius,0,Math.PI*2);
          ctx.fill();
        }
      }
      if (!reveal) { ctx.globalAlpha = 1; return; }
      for (const e of frame.els) drawEl(ctx,e,box,.86*reveal,family.dotScale);
      ctx.globalAlpha = .85*reveal;
      ctx.fillStyle = 'rgba(230,238,255,.9)';
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.fillText(family.id+' · '+family.title,box.ox+box.W/2,box.oy+box.H+20,slot.w);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    });
  }
  function resize() {
    surface = fitCanvas(canvas);
    draw(surface,performance.now());
  }
  function animate(now) {
    if (now-last >= 1000/30) {
      draw(surface,now);
      last = now;
    }
    if (!motion.matches) frameId = requestAnimationFrame(animate);
  }
  function changeMotion() {
    cancelAnimationFrame(frameId);
    resize();
    if (!motion.matches) frameId = requestAnimationFrame(animate);
  }
  motion.addEventListener('change',changeMotion);
  changeMotion();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(document.getElementById('hero'));
  return {
    scenes, end,
    drawIntro(surface,now) {
      if (finished || now >= end) return false;
      draw(surface,now);
      return true;
    },
    finish() { finished = true; },
    stop() {
      observer.disconnect();
      motion.removeEventListener('change',changeMotion);
      cancelAnimationFrame(frameId);
    }
  };
}
