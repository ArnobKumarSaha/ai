/* Deterministic scene engine: everything lives on one paused GSAP timeline; seek(t) draws the frame at t. */
gsap.registerPlugin(MotionPathPlugin);
gsap.defaults({ease: 'power2.inOut', duration: .6});
const K = {msg: '#ff8552', ok: '#5fd6a0', sub: '#6cc4ff', acc: '#b99cff', warn: '#ffcf5c', bad: '#ff5d73', mut: '#8fa3a3', fg: '#f1efe6', line: '#3d5057'};
const tl = gsap.timeline({paused: true}), FNS = [], SFX = [], NS = 'http://www.w3.org/2000/svg';
const $ = (p, cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; p.appendChild(d); return d; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const V3 = (window.MAP || {}).style === 3, CHAP = ((window.MAP || {}).chapters || [])[window.CH] || {}, KEEP = {}, CARRY = [];
const uid = (() => { let i = 0; return () => 'u' + ++i; })();

class Scene {
  constructor(id) {
    this.d = TL.scenes.find(s => s.id === id); if (!this.d) throw Error('no scene ' + id);
    this.id = id; this.start = this.d.start; this.end = this.d.end;
    this.root = $(document.getElementById('stage'), 'scene'); this.cam = $(this.root, 'cam'); this.hud = $(this.root, 'hud');
    this.svg = this.mksvg(this.cam); this.p = this.cam;
    gsap.set(this.root, {autoAlpha: 0});
    this.fadeIn = gsap.to(this.root, {autoAlpha: 1, duration: V3 ? .2 : .35, ease: 'none'}); tl.add(this.fadeIn, this.start);
    if (this.end < TL.dur - .1) tl.to(this.root, {autoAlpha: 0, duration: .3, ease: 'none'}, V3 ? this.end : this.end - .3);
    if (V3 && this.end < TL.dur - .1) tl.to(this.hud, {autoAlpha: 0, duration: .15, ease: 'none'}, this.end - .15); /* two titles must not overlap in the cross-fade */
  }
  mksvg(p) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'svg'); s.setAttribute('viewBox', '0 0 1920 1080'); p.appendChild(s); return s; }
  at(c, off = 0) {
    if (Array.isArray(c)) return this.at(c[0], c[1]);
    if (typeof c === 'number') return this.start + c + off;
    if (c === 'end') return this.end + off;
    if (!(c in this.d.cues)) throw Error(`no cue ${this.id}/${c}`);
    return Math.max(this.start, this.d.cues[c] - .08) + off;
  }
  /* elements: x,y is the centre */
  el(cls, html, x, y, o = {}) {
    const e = $(o.p || this.p, 'e ' + cls, html); if (o.c) e.style.setProperty('--c', o.c);
    if (o.w) e.style.width = o.w + 'px'; if (o.h) e.style.height = o.h + 'px'; if (o.css) e.style.cssText += o.css;
    gsap.set(e, {x, y, xPercent: o.a === 'l' ? 0 : o.a === 'r' ? -100 : -50, yPercent: -50}); return this.reg(e);
  }
  reg(e) { return e; }
  /* style 3: the same thing travels from one scene into the next */
  keep(name, e) { KEEP[name] = e; return e; }
  carry(name, e, o = {}) { if (!KEEP[name]) throw Error(`carry ${this.id}/${name}: no keep before it`); CARRY.push([this, KEEP[name], e, +gsap.getProperty(e, 'x'), +gsap.getProperty(e, 'y'), o.d || .8]); KEEP[name] = e; if (!o.quiet) SFX.push(['whoosh', this.start, .45]); return e; }
  /* style 3: things that look like what they are; same call as box */
  shape(kind, l, x, y, w, h, c, o = {}) {
    const d = '#0d1518', f = `fill="color-mix(in srgb,var(--c) 26%,#0f1a1e)" stroke="var(--c)" stroke-width="4"`, led = (cx, cy, i) => `<circle class="led" cx="${cx}" cy="${cy}" r="6" fill="var(--c)" opacity="${i % 2 ? .45 : 1}"/>`;
    const r = {
      server: () => { const u = [[2, 40], [46, h - 48]]; return u.map(([y0, q], i) => `<rect x="2" y="${y0}" width="${w - 4}" height="${q}" rx="12" ${f}/>${i ? '' : led(26, 22, 0) + led(46, 22, 1) + `<path d="M${w - 82} 15h60m-60 14h60" stroke="var(--c)" stroke-width="4" opacity=".45"/>`}`).join(''); },
      worker: () => `<path d="M${w / 2} 26V8" stroke="var(--c)" stroke-width="5"/><circle cx="${w / 2}" cy="8" r="8" fill="var(--c)"/><rect x="2" y="${h * .42}" width="16" height="${h * .3}" rx="6" fill="var(--c)"/><rect x="${w - 18}" y="${h * .42}" width="16" height="${h * .3}" rx="6" fill="var(--c)"/><rect x="16" y="24" width="${w - 32}" height="${h - 27}" rx="30" ${f}/><g class="n" fill="var(--c)"><circle cx="${w / 2 - 34}" cy="58" r="10"/><circle cx="${w / 2 + 34}" cy="58" r="10"/></g><g class="x" opacity="0" stroke="var(--c)" stroke-width="6" stroke-linecap="round"><path d="M${w / 2 - 42} 50l16 16m0-16l-16 16M${w / 2 + 26} 50l16 16m0-16l-16 16"/></g>`,
      browser: () => `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="16" ${f}/><path d="M2 44H${w - 2}" stroke="var(--c)" stroke-width="3"/><circle cx="24" cy="23" r="6" fill="var(--c)"/><circle cx="44" cy="23" r="6" fill="var(--c)" opacity=".5"/><rect x="64" y="13" width="${w - 84}" height="20" rx="10" fill="${d}"/>`,
      db: () => { const q = Math.min(26, h * .16); return `<path d="M2 ${q + 2}V${h - q - 2}A${w / 2 - 2} ${q} 0 0 0 ${w - 2} ${h - q - 2}V${q + 2}" ${f}/><ellipse cx="${w / 2}" cy="${q + 2}" rx="${w / 2 - 2}" ry="${q}" fill="color-mix(in srgb,var(--c) 48%,#0f1a1e)" stroke="var(--c)" stroke-width="4"/>`; },
    }[kind]();
    const top = {server: 42, worker: 50, browser: 40, db: 34}[kind], e = this.el('box shp', `<svg width="${w}" height="${h}" style="position:absolute;left:0;top:0;overflow:visible">${r}</svg><div class="l" style="position:relative;font-size:${o.size || 34}px">${esc(l)}</div>` + (o.sub ? `<div class="s" style="position:relative;font-size:${o.ss || 26}px">${esc(o.sub)}</div>` : ''), x, y, {...o, w, h, c, css: `padding-top:${top}px;${o.css || ''}`});
    if (kind === 'worker') e.face = (cue, bad) => { tl.to(e.querySelector('.n'), {opacity: bad ? 0 : 1, duration: .1}, this.at(cue)); tl.to(e.querySelector('.x'), {opacity: bad ? 1 : 0, duration: .1}, this.at(cue)); return e; };
    return e;
  }
  server(l, x, y, w = 340, h = 200, c = K.sub, o) { return this.shape('server', l, x, y, w, h, c, o); }
  worker(l, x, y, w = 280, h = 200, c = K.ok, o) { return this.shape('worker', l, x, y, w, h, c, o); }
  browser(l, x, y, w = 340, h = 220, c = K.fg, o) { return this.shape('browser', l, x, y, w, h, c, o); }
  db(l, x, y, w = 260, h = 210, c = K.acc, o) { return this.shape('db', l, x, y, w, h, c, o); }
  text(s, x, y, o = {}) { return this.el('t ' + (o.mono ? 'mono ' : '') + (o.head ? 'head ' : ''), o.html ? s : esc(s), x, y, {...o, css: `font-size:${o.size || 34}px;color:${o.color || K.fg};font-weight:${o.weight || (o.head ? 700 : 500)};text-align:${o.a === 'l' ? 'left' : 'center'};${o.css || ''}`}); }
  box(l, x, y, w, h, c = K.sub, o = {}) { return this.el('box ' + (o.dash ? 'dash' : ''), `<div class="l" style="font-size:${o.size || 38}px;${o.mono ? 'font-family:Mono' : ''}">${esc(l)}</div>` + (o.sub ? `<div class="s" style="font-size:${o.ss || 27}px">${esc(o.sub)}</div>` : ''), x, y, {w, h, c, ...o}); }
  chip(s, x, y, c = K.sub, o = {}) { return this.el('chip mono', esc(s), x, y, {c, ...o, css: `font-size:${o.size || 30}px;${o.css || ''}`}); }
  tag(s, x, y, c = K.warn, o = {}) { return this.el('tag', esc(s), x, y, {c, ...o, css: `font-size:${o.size || 26}px;${o.css || ''}`}); }
  title(s, sub = '') { this.titled = 1; const e = this.text(`${esc(s)}${sub ? `<span style="color:${K.mut};font-weight:500"> · ${esc(sub)}</span>` : ''}`, 80, 70, {html: 1, head: 1, size: 44, a: 'l', p: this.hud}); this.show(e, 0, 'left'); return e; }
  evidence(kind, cite = '', c = 0) {
    const [l, col] = {lab: ['LAB OUTPUT', K.ok], code: ['FROM CODE', K.sub], docs: ['FROM DOCS', K.mut], live: ['LIVE SERVER', K.msg], idea: ['IDEA DRAWING', K.acc]}[kind];
    const g = this.el('', `<span class="badge" style="--c:${col}">${l}</span><span class="cite" style="margin-left:18px">${esc(cite)}</span>`, 80, 1040, {a: 'l', p: this.hud, css: 'background:#0d1518e6;border-radius:22px;padding:2px 16px 2px 0'}); this.show(g, c, 'fade'); return g;
  }
  /* motion */
  show(e, c, how = 'up', d = .5) {
    const t = this.at(c), es = [e].flat();
    es.forEach((x, i) => {
      const y = +gsap.getProperty(x, 'y'), X = +gsap.getProperty(x, 'x'), t2 = t + i * .09;
      gsap.set(x, {autoAlpha: 0});
      const f = {up: {y: y + 34}, down: {y: y - 34}, left: {x: X - 50}, right: {x: X + 50}, pop: {scale: .55}, fade: {}}[how], to = {up: {y}, down: {y}, left: {x: X}, right: {x: X}, pop: {scale: 1}, fade: {}}[how];
      tl.fromTo(x, {autoAlpha: 0, ...f}, {autoAlpha: 1, ...to, duration: d, ease: how === 'pop' ? 'back.out(1.9)' : 'power3.out', immediateRender: false}, t2);
    }); return e;
  }
  hide(e, c, d = .35) { tl.to([e].flat(), {autoAlpha: 0, duration: d, ease: 'none'}, this.at(c)); return e; }
  dim(e, c, o = .22, d = .4) { tl.to([e].flat(), {opacity: o, duration: d}, this.at(c)); }
  to(e, c, v, d = .7, ease) { tl.to(e, {...v, duration: d, ...(ease ? {ease} : {})}, this.at(c)); return e; }
  pulse(e, c, k = 1.12) { const t = this.at(c); tl.to(e, {scale: k, duration: .18, ease: 'power2.out'}, t).to(e, {scale: 1, duration: .4, ease: 'power2.in'}, t + .18); }
  shake(e, c) { const t = this.at(c); [-12, 11, -8, 6, 0].forEach((r, i) => tl.to(e, {rotation: r * .5, duration: .08}, t + i * .08)); }
  color(e, c, col) { tl.to(e, {'--c': col, duration: .4}, this.at(c)); }
  look(c, x, y, k, d = 1.4) { this.manual = 1; tl.to(this.cam, {x: 960 - x * k, y: 540 - y * k, scale: k, duration: d, ease: 'power3.inOut'}, this.at(c)); }
  fn(c, d, f) { const t = this.at(c); FNS.push(T => f(Math.min(1, Math.max(0, (T - t) / d)), T - t)); }
  sfx(n, c, g = 1) { SFX.push([n, this.at(c), g]); }
  /* wires */
  wire(pts, c, o = {}) {
    const g = document.createElementNS(NS, 'g'), col = o.color || K.mut, w = o.w || 4;
    const P = pts.map(p => p.join(' ')); let d;
    if (o.arc) { const [a, b] = [pts[0], pts.at(-1)]; d = `M${P[0]} Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 - o.arc} ${P.at(-1)}`; } else d = 'M' + P.join(' L');
    const n = pts.at(-1), pr = o.arc ? [(pts[0][0] + n[0]) / 2, (pts[0][1] + n[1]) / 2 - o.arc] : pts.at(-2), an = Math.atan2(n[1] - pr[1], n[0] - pr[0]) * 180 / Math.PI;
    g.innerHTML = `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" ${o.dash ? 'stroke-dasharray="10 12"' : 'pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"'}/>` + (o.noarrow ? '' : `<path d="M0 0 L-20 -10 L-20 10 Z" fill="${col}" transform="translate(${n}) rotate(${an})" opacity="0"/>`);
    (o.svg || this.svg).appendChild(g); const [p, h] = g.children, t = this.at(c), dur = o.d || .6;
    if (o.dash) { gsap.set(p, {opacity: 0}); tl.to(p, {opacity: 1, duration: .4}, t); } else tl.to(p, {strokeDashoffset: 0, duration: dur}, t);
    if (h) tl.to(h, {opacity: 1, duration: .15}, t + (o.dash ? 0 : dur - .12)); g.path = p;
    const len = p.getTotalLength(); if (!o.dash && len > 90) {
      const q = document.createElementNS(NS, 'circle'), per = Math.max(1.5, len / 420), t0 = t + dur + .4; q.setAttribute('r', w + 4); q.setAttribute('fill', col); q.setAttribute('opacity', 0); g.appendChild(q);
      FNS.push(T => { const u = ((T - t0) % (per + .5)) / per; if (T < t0 || u > 1) { q.setAttribute('opacity', 0); return; } const z = p.getPointAtLength(len * u); q.setAttribute('cx', z.x); q.setAttribute('cy', z.y); q.setAttribute('opacity', Math.min(1, 6 * u, 6 * (1 - u))); });
    }
    return g;
  }
  /* the message: an envelope with a face */
  msg(x, y, label = '', o = {}) {
    const c = o.c || K.msg, i = uid();
    const e = this.el('', `<svg width="136" height="97" viewBox="0 0 104 74" style="display:block;overflow:visible;margin:auto">
<rect x="3" y="3" width="98" height="68" rx="13" fill="${c}" stroke="#0d1518" stroke-width="3"/><path d="M8 9 Q52 44 96 9" fill="none" stroke="#0d1518" stroke-opacity=".28" stroke-width="3.5" stroke-linecap="round"/>
<g class="n"><circle cx="33" cy="42" r="6.5" fill="#0d1518"/><circle cx="71" cy="42" r="6.5" fill="#0d1518"/><path d="M42 51 Q52 62 62 51" stroke="#0d1518" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>
<g class="x" opacity="0" stroke="#0d1518" stroke-width="4" stroke-linecap="round"><path d="M28 37l10 10m0-10l-10 10M66 37l10 10m0-10l-10 10M44 60 Q52 52 60 60" fill="none"/></g></svg>` +
      (label ? `<div class="mono" style="font-size:${o.size || 24}px;text-align:center;margin-top:6px;color:${o.lc || K.fg};font-weight:600">${esc(label)}</div>` : ''), x, y, o);
    e.face = (cue, bad) => { tl.to(e.querySelector('.n'), {opacity: bad ? 0 : 1, duration: .1}, this.at(cue)); tl.to(e.querySelector('.x'), {opacity: bad ? 1 : 0, duration: .1}, this.at(cue)); return e; };
    /* blink */
    const n = e.querySelectorAll('.n circle'), ph = (i.slice(1) * 1.37) % 4;
    FNS.push(T => { const b = (T + ph) % 4.1; n.forEach(q => q.setAttribute('r', b < .13 ? 1.6 : 6.5)); });
    return e;
  }
  fly(e, c, pts, d = 1, o = {}) {
    const t = this.at(c);
    if (o.arc) { const n = pts.at(-1); const id = {v: 0}; tl.to(e, {motionPath: {path: [{x: o.from[0], y: o.from[1]}, {x: (o.from[0] + n[0]) / 2, y: (o.from[1] + n[1]) / 2 - o.arc}, {x: n[0], y: n[1]}], curviness: 1.4}, duration: d, ease: o.ease || 'power2.inOut'}, t); }
    else { const L = pts.length; pts.forEach((p, i) => tl.to(e, {x: p[0], y: p[1], duration: d / L, ease: o.ease || (L === 1 ? 'power2.inOut' : i === 0 ? 'power1.in' : i === L - 1 ? 'power1.out' : 'none')}, t + i * d / L)); }
    if (!o.quiet) this.sfx('whoosh', c, o.g || .7); return e;
  }
  die(e, c) { const t = this.at(c); e.face(c, true); tl.to(e, {y: '+=90', rotation: 24, autoAlpha: 0, duration: 1.1, ease: 'power1.in'}, t + .35); this.sfx('thud', c); return e; }
  poof(e, c) { const t = this.at(c); tl.to(e, {scale: 1.5, autoAlpha: 0, duration: .5, ease: 'power2.out'}, t); return e; }
  /* windows. lines: [text, color] | text */
  term(x, y, w, lines, o = {}) {
    const f = o.size || 28, lh = Math.round(f * 1.55), hgt = o.h || lines.length * lh + 90;
    const e = this.el('win', `<div class="bar"><i></i><i></i><i></i><span style="margin-left:14px">${esc(o.name || 'terminal')}</span></div><div class="body" style="font-size:${f}px;line-height:${lh}px">` +
      lines.map(l => { const [s, c] = Array.isArray(l) ? l : [l]; return `<div class="ln" style="height:${lh}px;color:${c || '#dfe6e0'}"><span>${o.go ? this.hl(s) : esc(s) || ' '}</span></div>`; }).join('') + '</div>', x, y, {w, h: hgt, ...o});
    e.L = [...e.querySelectorAll('.ln>span')]; const S = this;
    e.L.forEach((q, i) => { q.n = (Array.isArray(lines[i]) ? lines[i][0] : lines[i]).length; if (!o.shown) gsap.set(q, {autoAlpha: 0}); });
    e.type = (i, c, d) => { const q = e.L[i]; gsap.set(q, {width: 0}); d = d || Math.min(1.6, q.n * .04); tl.set(q, {autoAlpha: 1}, S.at(c)); tl.to(q, {width: q.n + .2 + 'ch', duration: d, ease: `steps(${q.n})`}, S.at(c)); S.sfx('type', c, d); return e; };
    e.out = (i, c) => { [i].flat().forEach((k, j) => tl.to(e.L[k], {autoAlpha: 1, duration: .12}, S.at(c) + j * .12)); return e; };
    const bar = $(e.querySelector('.body'), 'hl'); gsap.set(bar, {autoAlpha: 0, top: 22, height: lh});
    e.hl = (i, c, n = 1) => { const t = S.at(c); tl.to(bar, {autoAlpha: 1, top: 22 + i * lh, height: n * lh, duration: .35}, t); e.L.forEach((q, k) => tl.to(q, {opacity: k >= i && k < i + n ? 1 : .38, duration: .3}, t)); return e; };
    e.unhl = c => { tl.to(bar, {autoAlpha: 0, duration: .3}, S.at(c)); tl.to(e.L, {opacity: 1, duration: .3}, S.at(c)); return e; };
    return e;
  }
  hl(s) { return esc(s).replace(/(\/\/.*$)|("[^"]*")|\b(func|return|if|err|nil|case|switch|default|errors|break|continue|for|range)\b|\b(\d+)\b/g, (m, a, b, c, d) => a ? `<span class="cm">${a}</span>` : b ? `<span class="str">${b}</span>` : c && c !== 'err' && c !== 'errors' ? `<span class="k">${c}</span>` : d ? `<span class="num">${d}</span>` : m); }
  /* round clock: runs from full to empty */
  clock(x, y, r, c = K.warn) {
    const L = 2 * Math.PI * (r - 9), e = this.el('', `<svg width="${2 * r}" height="${2 * r}" style="display:block"><circle cx="${r}" cy="${r}" r="${r - 9}" fill="#0f1a1e" stroke="${K.line}" stroke-width="11"/><circle class="a" cx="${r}" cy="${r}" r="${r - 9}" fill="none" stroke="${c}" stroke-width="11" stroke-dasharray="${L}" stroke-dashoffset="0" transform="rotate(-90 ${r} ${r})"/></svg><div class="v mono" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:${r * .5}px;font-weight:700"></div>`, x, y);
    const a = e.querySelector('.a'), v = e.querySelector('.v'); e.segs = []; const S = this;
    e.run = (c, d, from, to, f = n => n.toFixed(0)) => { e.segs.push([S.at(c), d, from, to, f]); return e; }; e.full = null;
    FNS.push(T => { let g = null; for (const q of e.segs) if (T >= q[0]) g = q; if (!g && e.segs.length) g = [T, 1, e.segs[0][2], e.segs[0][2], e.segs[0][4]]; if (!g) return; const p = Math.min(1, (T - g[0]) / g[1]), n = g[2] + (g[3] - g[2]) * p; e.full = e.full || Math.max(...e.segs.flatMap(q => [q[2], q[3]])); a.setAttribute('stroke-dashoffset', L * (1 - n / e.full)); v.textContent = g[4](Math.max(0, n)); });
    return e;
  }
  /* question panel with a countdown */
  predict(q1, q2, c, cd, d) {
    const e = this.el('box', `<div style="font:700 26px Inter;color:${K.warn};letter-spacing:.06em">PAUSE AND PREDICT</div><div style="font:650 38px Inter;margin-top:12px">${esc(q1)}</div><div style="font:500 34px Inter;margin-top:8px;color:#d5dcd6">${esc(q2)}</div>`, 960, 900, {w: 1500, h: 210, c: K.warn, p: this.hud, css: 'background:#111c20'});
    this.predAt = this.at(c) - .4; this.show(e, c, 'up'); const k = this.clock(1610, 900, 62); this.hud.appendChild(k); this.show(k, cd, 'pop'); k.run(cd, d, d, 0, n => Math.ceil(n)); return e;
  }
  /* stream: a strip of slots */
  log(x, y, name, subj, n, o = {}) {
    const w = o.sw || 170, W = n * w + 40, H = o.h || 190, c = o.c || K.ok;
    const e = this.el('', `<div style="position:absolute;left:0;top:-46px;font:700 28px Inter;color:${c}">${esc(name)} <span class="mono" style="font-weight:500;color:${K.mut};font-size:24px">${esc(subj)}</span></div>`, x, y, {w: W, h: H, css: `border:3px solid ${c};border-radius:18px;background:color-mix(in srgb,${c} 7%,#0c1619)`});
    for (let i = 0; i < n; i++) $(e, '', '').style.cssText = `position:absolute;left:${20 + i * w + 8}px;top:16px;width:${w - 16}px;height:${H - 38}px;border:2px dashed ${K.line};border-radius:12px`;
    e.pos = i => [x - W / 2 + 20 + i * w + w / 2, y - 3]; return e;
  }
  tick(x, y, c, o = {}) { const e = this.text(o.no ? '✕' : '✓', x, y, {size: o.size || 54, color: o.no ? K.bad : K.ok, weight: 800, p: o.p}); this.show(e, c, 'pop'); this.sfx(o.no ? 'no' : 'ding', c, .6); return e; }
}
const SCENES = [];
function scene(id, f) { const s = new Scene(id); f(s); SCENES.push(s); return s; }
/* Camera: frames what is visible now and in the next seconds, moves only when that pays off. */
window.autocam = () => {
  const moves = [];
  for (const s of SCENES) {
    if (s.manual) continue; const B = [], st = .5, op = e => { let o = 1; for (let n = e; n && n !== s.cam; n = n.parentElement) { const c = n.style; if (c && c.visibility === 'hidden') return 0; if (c && c.opacity !== '') o *= +c.opacity; } return o; };
    const E = [...s.cam.children].filter(e => e.classList.contains('e')), G = [...s.svg.children];
    for (let t = s.start + .6; t < s.end - .3; t += st) {
      tl.seek(t, true); let b = [1e9, 1e9, -1e9, -1e9]; const add = r => { if (r.width + r.height < 2) return; b = [Math.min(b[0], Math.max(10, r.left)), Math.min(b[1], Math.max(10, r.top)), Math.max(b[2], Math.min(1910, r.right)), Math.max(b[3], Math.min(1070, r.bottom))]; };
      const w = getComputedStyle(s.root).perspective; for (const e of E) if (op(e) > .12) { add(e.getBoundingClientRect()); if (e.pos) { const r = e.getBoundingClientRect(); add({left: r.left, right: r.right, top: r.top - 62, bottom: r.bottom, width: 9, height: 9}); } }
      if (+(s.svg.style.opacity || 1) > .1 && s.svg.style.visibility !== 'hidden') for (const g of G) if (+(g.style.opacity || 1) > .1) { const p = g.path, off = parseFloat(p.style.strokeDashoffset || (p.hasAttribute('pathLength') ? 1 : 0)); if (off < .6 && +(p.style.opacity || 1) > .1) add(p.getBoundingClientRect()); }
      B.push([t, b]);
    }
    const uni = (i, n) => B.slice(i, i + n).reduce((a, [, b]) => b[0] > 1e8 ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
    const fit = (b, t) => { const T = s.titled ? 135 : 60, bot = s.predAt && t > s.predAt - .6 ? 765 : 1000, w = b[2] - b[0], h = b[3] - b[1], k = Math.max(.72, Math.min(V3 ? 1.7 : 1.42, (V3 ? 1810 : 1780) / w, (bot - T) / h)); return {k, x: 960 - k * (b[0] + b[2]) / 2, y: (T + bot) / 2 - k * (b[1] + b[3]) / 2, bot, T}; };
    const holds = (c, b) => c.x + c.k * b[0] >= 20 && c.x + c.k * b[2] <= 1900 && c.y + c.k * b[1] >= c.T - 18 && c.y + c.k * b[3] <= c.bot + 12;
    let cur = null, last = -9;
    B.forEach(([t], i) => {
      const near = uni(i, 4), far = uni(i, V3 ? 10 : 14); if (far[0] > 1e8) return; const f = fit(far, t + 1);
      if (!cur) { cur = f; last = t; moves.push([s, s.start, f, 0]); return; }
      if (cur.bot !== f.bot) { cur = f; last = t; moves.push([s, t, f, 1]); return; }
      const must = near[0] < 1e8 && !holds(cur, near), pays = Math.abs(f.k / cur.k - 1) > .1 || Math.hypot(960 * (1 / cur.k - 1 / f.k), (f.y - cur.y)) > 110;
      if (must || (pays && t - last > (V3 ? 3.5 : 5))) { cur = f; last = t; moves.push([s, t, f, 1]); }
    });
  }
  tl.seek(0, true);
  for (const [s, t, f, d] of moves) d ? tl.to(s.cam, {x: f.x, y: f.y, scale: f.k, duration: 1.3, ease: 'power2.inOut', overwrite: false}, t) : tl.set(s.cam, {x: f.x, y: f.y, scale: f.k}, t);
  for (const [s, a, e, x, y, d] of CARRY) {
    tl.seek(s.start - .02, true); const r = a.getBoundingClientRect(), seen = +getComputedStyle(a).opacity > .3 && getComputedStyle(a).visibility !== 'hidden';
    if (!seen) console.error(`carry into ${s.id}: the kept element is not visible at the end of its scene`);
    tl.seek(s.start + .001, true); const g = c => +gsap.getProperty(s.cam, c), k = g('scaleX'), z = {x: (r.left + r.width / 2 - g('x')) / k, y: (r.top + r.height / 2 - g('y')) / k, scale: r.width / (e.offsetWidth * k)};
    tl.fromTo(e, z, {x, y, scale: 1, duration: d, ease: 'power3.inOut', immediateRender: false}, s.start); tl.set(a, {autoAlpha: 0}, s.start); s.fadeIn.kill(); gsap.set(s.root, {autoAlpha: 0}); tl.set(s.root, {autoAlpha: 1}, s.start); /* the carried thing must not dim at the cut */
  }
  tl.seek(0, true);
  window.CAM = moves.map(([s, t, f]) => [s.id, +t.toFixed(1), +f.k.toFixed(2)]);
};

/* the map: the same picture in every chapter */
const MAP = window.MAP || {title: 'The map', layers: [], ends: []}, LAYERS = MAP.layers.map((l, i, a) => [l.name, l.note, K[l.color] || l.color, l.ideas, l.first ?? 1 + a.slice(0, i).reduce((n, q) => n + q.ideas.length, 0)]);
function ideaMap(s, o = {}) { s.manual = 1;
  const W = 1120, H = 178, ys = LAYERS.map((_, i) => 250 + (4 - LAYERS.length) * 98 + i * 196), cx = 960, g = $(s.cam, 'e', ''); g.style.cssText += 'left:0;top:0;width:1920px;height:1080px;transform-style:preserve-3d;transform-origin:960px 540px'; s.cam.style.transformStyle = 'preserve-3d';
  const m = {g, P: [], chips: {}, ends: {}, wires: []};
  LAYERS.forEach(([n, d, c, ids, n0], i) => { let num = n0 - 1;
    const p = s.el('plane', `<div style="position:absolute;left:28px;top:16px;font:700 34px Head;color:${c}">${n}<span style="font:500 25px Inter;color:#a9b8b8"> · ${d}</span></div>`, cx, ys[i], {p: g, w: W, h: H, c});
    let X = 28; ids.forEach(t => { num++; const b = $(p, 'chip', `<span class="mono" style="color:${c};font-weight:700">${num}</span>  ${esc(t)}<span class="ok" style="color:${K.ok};font-weight:800;opacity:0"> ✓</span>`); b.style.cssText = `position:absolute;top:96px;left:${X}px;font-size:24px;padding:8px 13px;white-space:pre;--c:${K.line}`; X += b.offsetWidth + 13; m.chips[t] = b; });
    if (X > W) console.error('map row too wide', n, X); m.P.push(p);
  });
  const E = (MAP.ends || []).map(([n, side, row]) => [n, side === 'r' ? 1750 : 170, ys[row], K.fg]);
  E.forEach(([n, x, y, c]) => m.ends[n] = s.box(n, x, y, 250, 96, K.mut, {p: g, size: 27}));
  m.P.forEach((p, i) => { p.y0 = ys[i]; });
  m.learned = (names, c) => names.forEach((n, i) => { const b = m.chips[n]; if (!b) throw Error('chip ' + n); if (c === undefined) { gsap.set(b.querySelector('.ok'), {opacity: 1}); b.style.setProperty('--c', K.ok); } else { const k = b.querySelector('.ok'); tl.to(k, {opacity: 1, duration: .2}, s.at(c) + i * .35); tl.to(b, {'--c': K.ok, duration: .3}, s.at(c) + i * .35); s.sfx('ding', [c, i * .35], .5); } });
  m.focus = (c, layers, ends = []) => { m.P.forEach((p, i) => tl.to(p, {opacity: layers.includes(i) ? 1 : .18, duration: .5}, s.at(c))); Object.entries(m.ends).forEach(([n, e]) => tl.to(e, {opacity: ends.includes(n) ? 1 : .18, duration: .5}, s.at(c))); };
  m.all = c => tl.to([...m.P, ...Object.values(m.ends)], {opacity: 1, duration: .5}, s.at(c));
  return m;
}
/* style 3: opens a chapter, about 2.5 s with music; the script needs '# card' + '{pause 2}'. Keeps the traveller as 'job'. */
function chapterCard(id = 'card') {
  scene(id, s => { s.manual = 1; const c = K[CHAP.color] || K.sub;
    const n = s.text(String(window.CH), 400, 540, {head: 1, size: 620, color: c, css: 'opacity:.2'}); tl.fromTo(n, {x: 330}, {x: 430, duration: s.end - s.start, ease: 'none', immediateRender: false}, s.start);
    const t = s.text(CHAP.title, 720, 480, {head: 1, size: 96, a: 'l'}); s.show(t, .05, 'left');
    const u = s.el('', '', 720, 570, {a: 'l', w: 1000, h: 8, css: `background:${c};border-radius:4px;transform-origin:left`}); tl.fromTo(u, {scaleX: 0}, {scaleX: 1, duration: s.end - s.start - .3, ease: 'power1.out', immediateRender: false}, s.start); gsap.set(u, {scaleX: 0});
    const j = MAP.traveller(s, 860, 720); s.show(j, .15, 'pop'); s.keep('job', j); s.sfx('sting', 0);
  });
}
if (V3) {
  document.body.classList.add('v3', 'bg' + (window.CH % 4)); document.body.style.setProperty('--a', K[CHAP.color] || K.sub); if (['msg', 'bad', 'warn'].includes(CHAP.color)) document.body.style.setProperty('--am', '8%');
  const P = window.PROG, tot = P.dur.reduce((a, b) => a + b, 0), off = P.dur.slice(0, P.i).reduce((a, b) => a + b, 0), bar = $(document.body, 'prog'); let x = 0;
  const f = P.dur.map(d => { const q = $(bar, 'pg', '<i></i>'); q.style.cssText = `left:${x / tot * 100}%;width:calc(${d / tot * 100}% - 4px)`; const r = [q.firstChild, x, d]; x += d; return r; });
  FNS.push(T => f.forEach(([i, a, d]) => { i.style.width = Math.min(1, Math.max(0, (off + T - a) / d)) * 100 + '%'; }));
}
/* short map stop at the end of a chapter */
function mapStop(id, before, now, nextLayers) {
  scene(id, s => {
    const m = ideaMap(s); m.learned(before); m.learned(now, 'tick'); m.focus('next', nextLayers);
    const all = [...before, ...now], a = s.at('tick', now.length * .35 + .8) - s.start, b = s.at('next') - s.start - .4; if (b > a) for (let x = a, i = 0; x < b; x += .4, i++) s.pulse(m.chips[all[i % all.length]], x, 1.12);
    const nl = nextLayers.flatMap(i => LAYERS[i][3]).filter(n => !all.includes(n)); for (let x = s.at('next') - s.start + 1.2, i = 0; nl.length && x < s.end - s.start - .8; x += .6, i++) s.pulse(m.chips[nl[i % nl.length]], x, 1.1);
    const t = s.text(MAP.title, 960, 110, {head: 1, size: 44}); s.show(t, 0, 'down');
    tl.fromTo(m.g, {scale: .92}, {scale: 1, duration: 1.6, ease: 'power2.out', immediateRender: false}, s.start);
  });
}
window.seek = t => { tl.seek(t, true); FNS.forEach(f => f(t)); };
/* what the viewer sees, as a string; blinking eyes, wire dots and the progress bar do not count as a change */
window.sig = () => {
  const o = [], walk = (n, a) => { const c = getComputedStyle(n); if (c.visibility === 'hidden' || +c.opacity * a < .06 || n.closest('.n')) return; a *= +c.opacity; if (n.tagName === 'circle' && n.parentNode.tagName === 'g' && !n.classList.length) return;
    const r = n.getBoundingClientRect(); if (r.right > 0 && r.left < 1920 && r.bottom > 0 && r.top < 1080) o.push([r.left / 3 | 0, r.top / 3 | 0, r.width / 3 | 0, r.height / 3 | 0, a * 12 | 0, c.borderTopColor, c.strokeDashoffset, n.childElementCount ? '' : n.textContent].join()); for (const k of n.children) walk(k, a); };
  walk(document.getElementById('stage'), 1); return o.join('|');
};
/* crowding: a solid thing lies on somebody's words, or too many things are on screen */
const things = s => { /* a row or a column of equal blocks is one thing; dimmed things do not count */
  const B = [...s.cam.children].filter(e => { const c = getComputedStyle(e); return e.classList.contains('e') && c.visibility !== 'hidden' && +c.opacity >= .5 && e.textContent.trim(); }).map(e => { const r = e.getBoundingClientRect(), k = +gsap.getProperty(s.cam, 'scaleX') || 1; return [(r.left + r.width / 2) / k, (r.top + r.height / 2) / k, e.offsetWidth, e.offsetHeight]; }), g = B.map((_, i) => i), f = i => g[i] === i ? i : f(g[i]), q = (x, y) => Math.abs(x - y) < 8;
  B.forEach((a, i) => B.slice(0, i).forEach((b, j) => { if (q(a[3], b[3]) && q(a[1], b[1]) && Math.abs(a[0] - b[0]) < (a[2] + b[2]) / 2 + 45 || q(a[2], b[2]) && q(a[3], b[3]) && q(a[0], b[0]) && Math.abs(a[1] - b[1]) < (a[3] + b[3]) / 2 + 45) g[f(i)] = f(j); }));
  return new Set(g.map((_, i) => f(i))).size;
};
window.covers = T => {
  const s = SCENES.find(q => T >= q.start + .4 && T < q.end - .1); if (!s) return []; const out = [];
  const vis = e => { let o = 1; for (let n = e; n && n.id !== 'stage'; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden') return 0; o *= +c.opacity; } return o; };
  const name = e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 28), E = [...s.cam.children].filter(e => e.classList.contains('e') && vis(e) > .5);
  const words = E.map(e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = []; while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim() || vis(n.parentElement) < .5) continue; const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (b.width > 3) r.push([b, n.textContent.trim().slice(0, 28)]); } return r; });
  E.forEach((a, i) => { if (a.classList.contains('t') || !(/box|chip|tag|win/.test(a.className) || a.querySelector('svg')) || !name(a)) return; const A = a.getBoundingClientRect();
    for (let j = 0; j < i; j++) for (const [b, t] of words[j]) { const x = Math.min(A.right, b.right) - Math.max(A.left, b.left), y = Math.min(A.bottom, b.bottom) - Math.max(A.top, b.top); if (x > 0 && y > 0 && x * y > .15 * b.width * b.height) out.push(`covers: "${name(a)}" lies on "${t}"`); } });
  const n = things(s); if (n > 9) out.push(`crowded: ${s.id} has over 9 things`);
  return out;
};
window.lintStarts = () => {
  const out = []; for (const s of SCENES) { seek(s.start + .35); let ok = false;
    const vis = e => { let o = 1; for (let n = e; n && n.id !== 'stage'; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden') return 0; o *= +c.opacity; } return o; };
    for (const e of s.cam.querySelectorAll('.e')) { if (vis(e) < .5) continue; const b = e.querySelector('.body'); if (b ? [...b.querySelectorAll('.ln>span')].some(q => vis(q) > .5 && q.offsetWidth > 3) : e.textContent.trim() || e.querySelector('svg')) { ok = true; break; } }
    if (!ok) out.push(`${s.start.toFixed(1)}s empty start: ${s.id}`); }
  return out;
};
window.lint = () => {
  const out = [], vis = e => { let o = 1; for (let n = e; n && n.id !== 'stage'; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden') return 0; o *= +c.opacity; } return o; };
  const R = [], w = document.createTreeWalker(document.getElementById('stage'), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue; const p = n.parentElement; if (vis(p) < .55) continue; const r = document.createRange(); r.selectNodeContents(n); let b = r.getBoundingClientRect(); if (b.width < 3) continue; const cl = p.closest('.ln>span'); if (cl) { const q = cl.getBoundingClientRect(); b = {left: b.left, top: b.top, right: Math.min(b.right, q.right), bottom: b.bottom}; b.width = b.right - b.left; b.height = b.bottom - b.top; if (b.width < 3) continue; const wn = p.closest('.win').getBoundingClientRect(); if (b.right > wn.right - 4) out.push('cut in window: ' + n.textContent.slice(0, 50)); }
    const bx = p.closest('.box'); if (bx) { const q = bx.getBoundingClientRect(); if (b.right > q.right - 3 || b.left < q.left + 3 || b.bottom > q.bottom + 2) out.push('wider than box: ' + n.textContent.slice(0, 50)); }
    R.push([b, n.textContent.trim().slice(0, 40), p, b.height]); }
  for (const [b, s] of R) if ((b.left < 8 || b.right > 1912 || b.top < 4 || b.bottom > 1076) && b.right > 0 && b.left < 1920 && b.bottom > 0 && b.top < 1080) out.push('cut by screen: ' + s);
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i][0], b = R[j][0]; const X = Math.min(a.right, b.right) - Math.max(a.left, b.left), Y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (X > 6 && Y > Math.min(a.height, b.height) * .35 && !R[i][2].closest('.tag,.ov') && !R[j][2].closest('.tag,.ov')) out.push(`overlap: ${R[i][1]} / ${R[j][1]}`); }
  return [...new Set(out)];
};
