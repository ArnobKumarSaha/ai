scene('miss', s => {
  s.title('A small memory in between'); s.evidence('idea', 'simplified');
  const c = s.browser('client', 260, 500, 300, 190, K.fg), d = s.db('database', 1660, 500, 300, 220, K.sub); s.show(c, 0, 'left'); s.show(d, 'db', 'right');
  const trip = (cue, off) => { const m = s.msg(260, 380, 'price?'); gsap.set(m, {autoAlpha: 0}); tl.to(m, {autoAlpha: 1, duration: .1}, s.at(cue, off)); s.fly(m, [cue, off], [[1660, 380]], 1.1); s.poof(m, [cue, off + 1.2]); };
  trip('slow', -.5); trip('again', -.5);
  const h = s.server('cache', 960, 500, 320, 190, K.ok, {size: 48}); s.show(h, 'cache', 'pop'); s.keep('cache', h); s.sfx('pop', 'cache');
  s.wire([[415, 500], [795, 500]], ['cache', .4], {color: K.ok}); s.wire([[1125, 500], [1495, 500]], ['cache', .7], {color: K.sub});
  trip('through', 0); const t = s.tag('price: 10', 960, 625, K.ok, {size: 34}); s.show(t, 'keep', 'pop'); s.sfx('ding', 'keep');
});
scene('guess', s => {
  s.title('The price changes'); const h = s.carry('cache', s.server('cache', 560, 420, 420, 220, K.ok, {size: 48, sub: 'price: 10'})), d = s.db('database', 1360, 420, 380, 240, K.sub, {size: 48, sub: 'price: 12'}); s.show(d, .2, 'pop'); s.pulse(d, 1.2, 1.15);
  s.predict('The database says 12.', 'What does the cache say?', 'pred', 'count', 4); s.color(h, 'old', K.bad); s.shake(h, 'old'); s.sfx('no', 'old');
  const k = s.clock(560, 640, 80); s.show(k, 'ttl', 'pop'); k.run('ttl', 2.2, 60, 0);
});
mapStop('map0', [], ['hit', 'miss'], [1]);
