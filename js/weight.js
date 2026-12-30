/* Weight: what you walk around at, the diet in camp, the sweat before the scale, and what it costs you.
   Every man fights at 155 lb (170 in Lion City, where they test for water). No drawing here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { ORGS, clamp } = PMC, C = PMC.career, H = C.kit;
  const one = (n) => Math.round(n * 10) / 10;

  C.DIETS = { eat: 'Eat well', lean: 'Lean', strict: 'Strict' };
  /* Where your body wants to be. You fill out until about twenty-four, then slowly more. */
  C.natural = (W) => { const a = (W.wk - C.me(W).born) / 52; return W.big - Math.max(0, 24 - a) * 2.3 + clamp((a - 24) * 0.3, 0, 5); };
  C.startWeight = (W, r) => { W.big = one(165 + r.next() * 6); W.lb = one(C.natural(W)); };
  const pull = { eat: [0, 0.2], lean: [-8, 0.2], strict: [-15, 0.2] };
  C.eatWeek = function (W) {
    const c = W.camp && C.me(W).book ? W.camp : null, [d, k] = pull[(c && c.diet) || 'eat'];
    W.lb = one(W.lb + (C.natural(W) + (c ? d : 2.5) - W.lb) * k + (PMC.worldRng().next() - 0.5) * 0.6);
  };

  /* Professional bouts have a scale the day before. Tryouts and amateurs do not. */
  C.limit = (org, title, short) => (ORGS[org].water ? 170 : title ? 155 : 156 + (org === 'kzn' ? 2 : 0) + (short ? 5 : 0));
  C.hasScale = (org, kind) => kind === 'bout' && ORGS[org].tier > 1;
  C.needsScale = (W) => { const p = W.pend; return !!p && C.hasScale(p.ev.org, p.type) && !(p.scale && p.scale.done); };

  /* Where this camp is heading, so you can change your mind in time. */
  C.weightView = function (W) {
    const b = C.bookedEvent(W); if (!b || !b.bout || !C.hasScale(b.ev.org, 'bout')) return null;
    const water = ORGS[b.ev.org].water, lim = C.limit(b.ev.org, b.bout.title, b.bout.short), diet = W.camp.diet || 'eat', [d, k] = pull[diet]; let lb = W.lb;
    for (let i = W.wk; i < b.ev.wk; i++) lb += (C.natural(W) + d - lb) * k;
    const over = lb - lim, text = over <= 0 ? (over < -6 && !water ? 'You will be the smaller man. Eat.' : 'You will make weight without suffering.') : water ? `On this diet you miss by about ${Math.ceil(over)} lb, and here you cannot sweat it off.` : over < 5 ? `About ${Math.ceil(over)} lb to sweat out in fight week. That is easy.` : over < 9.5 ? `About ${Math.ceil(over)} lb to sweat out in fight week. A normal cut.` : over < 14 ? `About ${Math.ceil(over)} lb to sweat out in fight week. That one will hurt.` : `About ${Math.ceil(over)} lb to sweat out in fight week. I do not think you make it.`;
    return { lb: W.lb, lim, diet, over, text, bad: water ? over > 0 : over >= 14 };
  };

  C.SWEAT = {
    run: { name: 'Run in a sweat suit', text: 'Steady. Takes a little, costs a little', lb: [1.4, 2.2], cost: [4, 7] },
    bath: { name: 'Hot bath', text: 'Takes more, costs more', lb: [2, 3.2], cost: [6, 11] },
    sauna: { name: 'Sauna', text: 'Takes the most. You never know how it hits you', lb: [2.4, 5], cost: [7, 20] },
    lie: { name: 'Lie down for an hour', text: 'Gets some strength back, loses nothing', lb: [-0.3, 0], cost: [-9, -5] },
  };
  /* The day of the weigh-in. Made once, then every step is saved. */
  C.scale = function (W) {
    const p = W.pend; if (p.scale) return p.scale;
    const r = PMC.worldRng(), org = p.ev.org, water = !!ORGS[org].water;
    return (p.scale = { lim: C.limit(org, p.b.title, p.b.short), from: W.lb, lb: W.lb, dry: 0, left: water ? 0 : 5, water, said: '', done: false, his: !water && !p.b.title && r.next() < 0.045 ? 1 + Math.floor(r.next() * 5) : 0 });
  };
  C.dryness = (d) => (d < 8 ? 'You feel fine' : d < 20 ? 'Dry mouth, heavy legs' : d < 34 ? 'Your head is pounding' : d < 48 ? 'You are shaking' : 'You can hardly stand');
  C.sweat = function (W, k) {
    const s = C.scale(W), S = C.SWEAT[k], r = PMC.worldRng(); if (s.done || s.left < 1 || !S) return s;
    s.left--;
    if (k !== 'lie' && s.dry > 40 && r.next() < (s.dry - 38) / 55) { s.left = 0; s.dry += 6; s.said = 'Your legs went. The doctor says that is enough. Whatever the scale shows now is what you weigh.'; return s; }
    const lost = r.range(S.lb[0], S.lb[1]) * (k === 'lie' ? 1 : 1 - s.dry / 170), cost = r.range(S.cost[0], S.cost[1]);
    s.lb = one(s.lb - lost); s.dry = clamp(s.dry + cost, 0, 90);
    s.said = k === 'lie' ? 'You close your eyes for an hour. Better.' : `${one(lost)} lb gone. ${cost > 14 ? 'That one took something out of you.' : cost < 6 ? 'Barely felt it.' : 'You felt that.'}`;
    return s;
  };

  /* On the scale. Returns what happens next. */
  C.stepOn = function (W) {
    const s = C.scale(W), p = W.pend, f = C.me(W), org = p.ev.org, over = one(s.lb - s.lim), opp = W.f[p.b.a === W.me ? p.b.b : p.b.a];
    s.over = Math.max(0, over); s.done = true;
    if (over > 6) { // nobody signs up for that
      W.rep[org] = clamp(W.rep[org] - 28, 0, 100); PMC.news(W, `${ORGS[org].short}: ${PMC.full(f)} misses weight by ${s.over} lb and his fight is off.`, [f.id], 'injury', true);
      belt(W, p, f, org); H.walkover(W, p.ev, p.b, opp); off(W, opp); H.say(W, ORGS[org].host, `${s.over} pounds. I had a full house coming. Do not talk to me for a while.`, { big: true });
      return 'off';
    }
    if (over > 0) {
      W.rep[org] = clamp(W.rep[org] - 13, 0, 100); s.fine = true; belt(W, p, f, org);
      PMC.news(W, `${ORGS[org].short}: ${PMC.full(f)} misses weight by ${s.over} lb. The fight goes on for a fifth of his pay.`, [f.id], 'injury');
      return 'missed';
    }
    return s.his ? 'his' : 'made';
  };
  function belt(W, p, f, org) {
    if (!p.b.title) return; p.b.title = false;
    if (W.champ[org] === f.id) { W.champ[org] = null; PMC.news(W, `${PMC.full(f)} loses the ${ORGS[org].name} belt on the scale.`, [f.id], 'title', true); }
  }

  function off(W, opp) { const f = C.me(W); W.pend = null; W.camp = null; f.book = opp.book = 0; f.free = W.wk + 3; opp.free = Math.max(opp.free, W.wk + 2); }
  /* He is the one who came in heavy. Take his money and fight him, or send him home. */
  C.hisMiss = function (W, take) {
    const s = C.scale(W), p = W.pend, org = p.ev.org, opp = W.f[p.b.a === W.me ? p.b.b : p.b.a];
    PMC.news(W, `${ORGS[org].short}: ${PMC.full(opp)} misses weight by ${s.his} lb.`, [opp.id], 'injury');
    if (take) { s.bonus = true; return; }
    const pay = C.purse(W, org).show; W.earn += pay; H.walkover(W, p.ev, p.b, C.me(W)); off(W, opp); H.say(W, H.coach(W), `He could not do his job, so you do not have to do yours. They still paid you ${PMC.money(pay)} for showing up.`);
  };

  /* Fight night, a day of food and water later. */
  C.heft = (W, f) => 162 + (((f.id * 2654435761) >>> 0) % 1000) / 1000 * 11;
  C.tonightWeight = function (W, opp, org) {
    const s = W.pend && W.pend.scale; if (!s || !s.done || s.skip) return null;
    if (s.water) return { me: one(s.lb + 1), him: 171, dry: 0, his: 0 };
    const him = one(C.heft(W, opp) + s.his * 0.8);
    return { me: one(Math.min(s.lb + (s.from - s.lb) * 0.8 + 5.5, s.from + 2)), him, dry: s.dry, his: Math.max(0, him - s.his * 1.6 - 162) * 1.5 };
  };
  /* Bigger is stronger. Drier is slower to recover and easier to hurt. */
  C.applyWeight = function (W, t, a) {
    const w = C.tonightWeight(W, t.opp, t.org); if (!w) return;
    const d = clamp(w.me - w.him, -11, 11) * 0.85; a.power = clamp(a.power + d, 10, 99); a.wrestle = clamp(a.wrestle + d, 10, 99);
  };
})(typeof window !== 'undefined' ? window : globalThis);
