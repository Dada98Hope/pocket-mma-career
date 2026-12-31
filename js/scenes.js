/* The director. Takes what the fight engine decided and has two bodies act it out, blow by blow.
   It never changes a result; it returns when things land so the sound and the words can keep time. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp, CLIP, POSE, poseFrom } = PMC, S = PMC.Stage.prototype;
  const pick = (...l) => l[Math.floor(Math.random() * l.length)], ground = (v) => v === 'top' || v === 'bottom'; // looks only, so no fight dice
  // The poses that give a man away on the mat are the first moments of what he is about to do.
  for (const d of [0, 1, 2]) Object.entries({ [`top${d}_strike`]: 'gnp', [`top${d}_shoot`]: 'fakepass', [`top${d}_slip`]: 'posture', [`top${d}_sprawl`]: 'heavy', [`bot${d}_strike`]: 'elbowup', [`bot${d}_shoot`]: 'hips', [`bot${d}_slip`]: 'dodge', [`bot${d}_sprawl`]: 'framed' }).forEach(([k, c]) => (POSE[k] = CLIP[c + d].keys[0][1]));

  /* The tell. Nothing shows unless you were sharp enough to see it. */
  S.tell = function (i, look) {
    if (this.pos === 'ground') { const r = (this.ctrl === i ? 'top' : 'bot') + this.dom; return this.pose(i, look ? `${r}_${look}` : r, 8); }
    if (this.pos === 'clinch') return this.pose(i, { strike: 'clinch_load', shoot: 'clinch_tell', sprawl: 'clinch_tell' }[look] || 'clinch', 8);
    this.pose(i, look ? 'tell_' + look : 'twitch', 9);
  };
  /* Loading up while the ring closes. */
  S.ready = function (i, mv) {
    const k = mv.intent; if (this.pos === 'ground') return this.pose(i, `${(this.ctrl === i ? 'top' : 'bot') + this.dom}${k === 'feint' ? '' : '_' + k}`, 8);
    if (this.pos === 'clinch') return this.pose(i, k === 'strike' ? 'clinch_load' : k === 'shoot' ? 'clinch_tell' : 'clinch', 8);
    this.pose(i, k === 'strike' ? (mv.target === 'legs' ? 'set_low' : 'set_strike') : k === 'shoot' ? 'set_shoot' : k === 'feint' ? 'twitch' : 'set_wait', 9);
  };

  /* Which move is it, exactly? */
  S.moveClip = function (view, mv, quick) {
    const t = mv.target, d = this.dom || 0;
    if (view === 'top') return t === 'body' ? 'gnpbody' + d : PMC.groundKnees && d === 1 ? 'gknee' : 'gnp' + d;
    if (view === 'bottom') return (t === 'body' ? 'heel' : 'elbowup') + d;
    if (view === 'clinch') return t === 'body' ? 'knee' : t === 'legs' ? 'lowknee' : PMC.noElbows ? 'shorthook' : 'elbow';
    if (t === 'legs') return 'lowkick'; if (t === 'body') return view === 'range' ? 'teep' : 'bodyhook';
    if (mv.commit) return 'overhand'; if (view === 'range') return quick ? 'cross' : pick('cross', 'cross', 'onetwo'); return quick ? pick('hook', 'uppercut') : pick('hook', 'leadhook');
  };

  /* Throw it. Feet carry him exactly as far as the target needs. how: hit, miss or block. */
  S.throwAt = function (i, name, target, how, share) {
    const a = this.actors[i], c = CLIP[name], T = this.T; this.play(i, name);
    const tr = a.clip.tr, P = {}; for (const q of PMC.CHANNELS) P[q] = PMC.sample(tr, q, c.hit + 0.02); const K = PMC.skeleton(P), tip = K[c.limb];
    const aim = this.spot(1 - i, target), D = (aim[0] - a.x) * a.fc - tip[0] + (how === 'miss' ? 4 : 0);
    if (!this.isLow(a)) a.lunge = { x0: a.x, x1: a.x + clamp(D * (share || 1), -14, 62) * a.fc, t0: T + Math.max(0, c.hit - 0.2), t1: T + c.hit, t2: T + c.hit + 0.13 };
    const to = how === 'miss' ? [aim[0] + a.fc * 7, aim[1]] : how === 'block' ? () => { const o = this.actors[1 - i], l = target === 'head' ? o.sk.lh : target === 'legs' ? o.sk.lf : o.sk.le; return this.world(o, [l[0] + 5, l[1]]); } : () => this.spot(1 - i, target);
    if (/^(lh|rh|rf)$/.test(c.limb)) a.contact = { limb: c.limb, at: T + c.hit + 0.01, to };
    return c.hit;
  };

  /* Taking a shot. */
  S.struck = function (h, was) {
    const i = 1 - h.by, view = this.pos === 'ground' ? (this.ctrl === i ? 'top' : 'bottom') : ground(was) ? 'pocket' : was, a = this.actors[i], p = h.dmg, at = this.spot(i, h.target), dir = -a.face, d = this.dom || 0, by = this.actors[h.by].clip, from = by ? by.tr.c.name : '';
    const lying = view === 'bottom', busy = a.keep > this.T;
    a.jolt[2] += h.target === 'head' ? dir * a.face * (60 + p * 11) : 60; a.jolt[3] += h.target === 'head' ? (lying ? 60 : from === 'uppercut' || view === 'top' ? -150 : -30) : 40; a.wince = clamp(0.35 + p / 16, 0, 1);
    const size = clamp(0.5 + p / 21, 0.55, 1.12);
    if (h.down) this.drop(i, h.target, view);
    else if (!busy) this.play(i, view === 'top' ? (h.target === 'head' ? 'hit_top' : 'hit_topbody') + d : lying ? (h.target === 'head' ? 'hit_bot' : 'hit_botbody') + d : view === 'clinch' ? (h.target === 'head' ? 'hit_clinch' : 'hit_clinchbody') :
      h.target === 'legs' ? 'hit_legs' : h.target === 'body' ? 'hit_body' : /hook|elbow|overhand/.test(from) ? 'hit_hook' : /upper|knee/.test(from) ? 'hit_up' : 'hit_straight', { amount: size });
    if (!ground(view)) a.vx += dir * p * (view === 'clinch' ? 4 : 11);
    this.spark(at, p, h.target, dir, a);
    if (h.down && !this.calm) { this.stop = 0.06; this.slow = 0.7; }
  };
  S.pause = (dmg) => clamp(0.03 + dmg * 0.0042, 0.03, 0.1); // how long a blow holds the picture still
  S.spark = function (at, p, target, dir, a) {
    this.bursts.push({ wx: at[0], wy: at[1], x: 0, y: 0, t: 0, r: 8 + p * 1.35, n: 8 + Math.round(p / 3) });
    if (p > 12) this.flash = 1;
    if (this.calm) return;
    this.shake = Math.min(13, p * 0.7); this.stop = this.pause(p);
    const blood = target === 'head' && a.hurt.head > 55; for (let n = target === 'legs' ? 2 : 3 + p * 0.7; n > 0; n--) this.drops.push({ x: at[0], y: at[1], vx: dir * (20 + Math.random() * 110), vy: -30 - Math.random() * 90, r: 0.7 + Math.random() * 1.1, t: 0, life: 0.35 + Math.random() * 0.3, c: blood && n % 2 > 1 ? [170, 22, 32] : [251, 246, 234] });
  };
  /* A straight shot sends him over backwards; a hook takes his legs away and he folds where he stood. */
  S.fallClip = function (i, target, view) {
    if (view === 'top') return 'sweptoff'; const by = this.actors[1 - i].clip, from = by ? by.tr.c.name : '';
    return target === 'body' ? 'ko_body' : target === 'legs' ? 'ko_legs' : /hook|elbow|overhand/.test(from) ? 'ko_drop' : 'ko_head';
  };
  S.drop = function (i, target, view) {
    const a = this.actors[i]; this.downed = i; a.open = true;
    if (view === 'bottom') { this.pose(i, 'cover', 12); return; }
    this.pose(i, target === 'head' ? 'down' : 'cover', 12); const n = this.fallClip(i, target, view), k = clamp(-a.face * a.vx * 0.02, 0, 6); this.play(i, n); a.asleep = target === 'head'; a.keep = this.T + 2;
    if (view === 'top') return;
    a.tx = a.x - a.face * (target === 'head' ? 11 + k : 5); a.vx = 0; a.lunge = { x0: a.x, x1: a.tx, t0: this.T, t1: this.T + CLIP[n].land + 0.06, t2: this.T + CLIP[n].land + 0.1 };
    this.after(CLIP[n].land, () => this.slamDust(a.x - a.face * 14, target === 'head'));
  };
  S.slamDust = function (x, big) { if (this.calm) return; this.shake = Math.max(this.shake, big ? 11 : 7); for (let n = 0; n < 9; n++) this.drops.push({ x: x + (Math.random() - 0.5) * 50, y: -2, vx: (Math.random() - 0.5) * 130, vy: -20 - Math.random() * 50, r: 1 + Math.random() * 1.4, t: 0, life: 0.3 + Math.random() * 0.25, c: [251, 246, 234] }); };

  /* Getting out of the way of a shot that arrives at time t. */
  S.evade = function (i, view, target, t, held) {
    const d = this.dom || 0, n = held ? (view === 'top' ? 'rear' + d : view === 'bottom' ? 'framed' + d : view === 'clinch' ? 'frame' : target === 'legs' ? 'check' : target === 'body' ? 'blockbody' : 'block') :
      view === 'top' ? 'rear' + d : view === 'bottom' ? 'dodge' + d : view === 'clinch' ? 'frame' : target === 'legs' ? pick('check', 'pull') : target === 'body' ? 'pull' : view === 'pocket' ? pick('roll', 'roll', 'slip') : pick('slip', 'slip', 'pull');
    this.after(Math.max(0, t - CLIP[n].hit), () => this.play(i, n));
  };
  /* What a man does with a choice that did not work out. */
  S.waste = function (i, view, mv) {
    const d = this.dom || 0, k = mv.intent;
    if (mv.froze) return;
    if (view === 'top') this.play(i, { strike: 'gnp', shoot: 'fakepass', slip: 'posture', sprawl: 'heavy', feint: 'fakepass' }[k] + d);
    else if (view === 'bottom') this.play(i, { strike: 'elbowup', shoot: 'hips', slip: 'dodge', sprawl: 'framed', feint: 'hips' }[k] + d);
    else if (view === 'clinch') this.play(i, { strike: 'shorthook', shoot: 'pulled', slip: 'frame', sprawl: 'base', feint: 'jerk' }[k]);
    else this.play(i, { strike: 'jab', shoot: 'overreach', slip: pick('slip', 'pull'), sprawl: 'sprawlair', feint: pick('fakejab', 'fakeshot') }[k]);
  };

  /* One exchange. Returns { events: [{ ms, hit | mat | whiff | block }], end } in milliseconds. */
  S.exchange = function (out, next) {
    const m = out.moves, V = out.viewFrom, kind = out.kind, w = out.winner === null ? 0 : out.winner, l = 1 - w, ev = [], hits = out.hits, T0 = this.T, A = this.actors; let end = 0.55, moved = false;
    this.dom = out.domFrom; A.forEach((a) => (a.keep = 0));
    const at = (t, fn) => (t <= 0 ? fn() : this.after(t, fn)), go = (still) => { moved = true; this.place(next.pos, next.ctrl, next.dom, next.word, still); };
    const lands = (t, h) => { if (!h) return; ev.push({ t, hit: h }); if (h.down) ev.push({ t: t + 0.45, mat: true }); at(t, () => this.struck(h, V[1 - h.by])); end = Math.max(end, t + 0.3); };
    const swing = (i, t, how, o) => { const n = this.moveClip(V[i], (o && o.mv) || m[i], o && o.quick), tgt = (o && o.target) || m[i].target; at(t, () => this.throwAt(i, n, tgt, how, o && o.share)); return t + CLIP[n].hit; };
    const thud = (t, i, big) => { ev.push({ t, mat: true }); at(t, () => this.slamDust(A[i].x, big)); };

    if (kind === 'trade') { // both let go; the better timing gets there first
      const t1 = swing(w, 0, 'hit', { share: 0.55, quick: true }), n2 = this.moveClip(V[l], m[l], true), lag = Math.max(0, t1 + 0.09 - CLIP[n2].hit), second = hits[1];
      at(lag, () => { this.throwAt(l, n2, m[l].target, second ? 'hit' : 'miss', 0.55); }); const t2 = lag + CLIP[n2].hit;
      if (!hits[0].down) at(0, () => (A[l].keep = this.T + t2)); lands(t1, hits[0]); lands(t2, second);
    } else if (kind === 'strike') { this.waste(l, V[l], m[l]); lands(swing(w, 0.05, 'hit'), hits[0]);
    } else if (kind === 'slip') {
      let t = 0.06; if (m[l].intent === 'strike') { t = swing(l, 0, 'miss'); ev.push({ t, whiff: true }); this.evade(w, V[w], m[l].target, t); } else { this.waste(l, V[l], m[l]); this.waste(w, V[w], m[w]); }
      lands(swing(w, t + 0.1, 'hit', { quick: true }), hits[0]);
    } else if (kind === 'sprawl') {
      if (V[w] === 'range' || V[w] === 'pocket') { // hips back, weight on his neck
        const sx = A[l].x, wx = A[w].x, f = A[l].face, meet = wx - f * 6; this.play(l, 'shoot'); A[l].lunge = { x0: sx, x1: meet - f * 20, t0: T0 + 0.06, t1: T0 + 0.3, t2: T0 + 0.85 };
        this.tangled = T0 + 1.2; at(0.1, () => { this.play(w, 'sprawl'); A[w].lunge = { x0: A[w].x, x1: meet, t0: this.T, t1: this.T + 0.2, t2: this.T + 0.85 }; A[w].z = 2; A[l].z = 1; });
        at(0.26, () => { const L = A[l].lunge; this.play(l, 'stuffed'); A[l].lunge = L; }); thud(0.32, l);
        at(0.44, () => { const L = A[w].lunge; this.play(w, 'sprawlpunch'); A[w].lunge = L; A[w].contact = { limb: 'rh', at: this.T + 0.18, to: () => this.spot(l, 'head') }; A[l].keep = this.T + 0.4; }); lands(0.62, hits[0]); end = 0.95;
      } else { this.waste(l, V[l], m[l]); this.waste(w, V[w], m[w]); lands(swing(w, 0.26, 'hit', { target: 'head', mv: { intent: 'strike', target: 'head' }, quick: true }), hits[0]); }
    } else if (kind === 'feint') {
      if (V[w] === 'clinch') { this.play(w, 'jerk'); this.play(l, 'pulled'); } else { this.waste(w, V[w], m[w]); at(0.09, () => this.waste(l, V[l], m[l])); }
      lands(swing(w, 0.27, 'hit', { quick: true }), hits[0]);
    } else if (kind === 'takedown' || kind === 'tieup') {
      const early = hits.find((h) => h.by === l), slam = hits.find((h) => h.by === w), tw = A[w], tl = A[l], f = tw.face; this.tangled = T0 + 1.6; tw.z = 2; tl.z = 1;
      if (V[w] === 'clinch') {
        if (kind === 'tieup') { this.play(w, 'jerk'); this.play(l, 'pulled'); at(0.3, () => go()); } else { this.play(w, 'trip'); at(0.2, () => { go(true); this.play(l, 'swept'); }); thud(0.54, l); lands(0.56, slam); end = 0.95; }
      } else {
        if (m[l].intent === 'strike') { const t = swing(l, 0, early ? 'hit' : 'miss', { quick: true, target: 'head', share: 0.3 }); lands(t, early); at(0, () => (tw.keep = this.T + 0.6)); } else this.waste(l, V[l], m[l]);
        const grab = tl.x - f * 44; this.play(w, 'shoot'); tw.lunge = { x0: tw.x, x1: grab, t0: T0 + 0.07, t1: T0 + 0.29, t2: T0 + 0.33 };
        if (kind === 'tieup') { at(0.31, () => { go(true); this.play(w, 'reach'); this.play(l, 'reach'); }); end = 0.8; } else if (slam || Math.random() < 0.45) { // picks him up
          at(0.31, () => { this.play(w, 'lift'); this.play(l, 'carried'); tl.feet = null; tl.lunge = { x0: tl.x, x1: tw.x + f * 21, t0: this.T, t1: this.T + 0.17, t2: this.T + 0.22 }; });
          at(0.53, () => { go(true); this.play(w, 'dump'); this.play(l, 'slammed'); }); thud(0.79, l, true); lands(0.8, slam); end = 1.15;
        } else { at(0.31, () => { this.play(w, 'drive'); this.play(l, 'swept'); tl.lunge = { x0: tl.x, x1: tl.x + f * 12, t0: this.T, t1: this.T + 0.2, t2: this.T + 0.22 }; tw.lunge = { x0: tw.x, x1: tw.x + f * 14, t0: this.T, t1: this.T + 0.14, t2: this.T + 0.15 }; }); at(0.44, () => { go(true); this.play(w, 'dump'); }); thud(0.71, l); end = 1.05; }
      }
    } else if (kind === 'pass' || kind === 'reguard' || kind === 'scramble') {
      if (m[l].intent === 'strike' && hits[0]) lands(swing(l, 0, 'hit', { target: 'head' }), hits[0]); else this.waste(l, V[l], m[l]);
      at(0.14, () => go()); end = 0.75;
    } else if (kind === 'reversal') { if (hits[0]) lands(swing(l, 0, 'hit', { target: 'head' }), hits[0]); const t = hits[0] ? 0.3 : 0.05; at(t, () => { this.play(w, 'bridge'); this.play(l, 'tipped'); }); end = t + 0.45;
    } else if (kind === 'standoff') { [0, 1].forEach((i) => at(i * 0.12, () => { const s = ground(V[i]) || V[i] === 'clinch'; if (s || m[i].intent === 'feint') this.waste(i, V[i], m[i]); else this.play(i, m[i].intent === 'slip' ? 'pull' : 'backstep', { amount: 0.6 }); }));
    } else { // miss and escape: something was tried, and it came to nothing
      const order = kind === 'escape' ? [l] : [0, 1].filter((i) => /strike|shoot/.test(m[i].intent)), idle = [0, 1].filter((i) => !order.includes(i)); let t = 0;
      order.forEach((i, n) => {
        const o = 1 - i, busy = order.length > 1, s = n * 0.16;
        if (m[i].intent === 'strike') { const clean = kind === 'escape' || (busy && n === 0), hit = swing(i, s, clean ? 'miss' : 'block', { share: busy ? 0.6 : 1 }); if (!busy || n) this.evade(o, V[o], m[i].target, hit, !clean); ev.push({ t: hit, [clean ? 'whiff' : 'block']: true }); t = Math.max(t, hit); if (!clean) at(hit, () => this.spark(this.spot(o, m[i].target), 1.5, 'legs', A[i].face, A[o])); }
        else if (m[i].intent === 'shoot') { at(s, () => this.waste(i, V[i], m[i])); if (!busy) at(0.03, () => (ground(V[o]) || V[o] === 'clinch' ? this.waste(o, V[o], { intent: 'sprawl' }) : this.play(o, 'backstep'))); ev.push({ t: s + 0.2, whiff: true }); t = Math.max(t, s + 0.3); } else at(s, () => this.waste(i, V[i], m[i]));
      });
      if (kind === 'miss' && !order.length) idle.forEach((i) => this.waste(i, V[i], m[i])); end = Math.max(end, t + 0.3);
    }
    if (!moved) this.after(end - 0.12, () => { if (!moved) go(); });
    return this.timing(ev, end, out.finish);
  };
  /* Stage time to real time: every blow holds the clock a little. */
  S.timing = function (ev, end, down) {
    ev.sort((p, q) => p.t - q.t); let held = 0; const events = ev.map((e) => { const r = { ...e, ms: (e.t + held) * 1000 }; if (e.hit && !this.calm) held += e.hit.down ? 0.06 + 0.13 : this.pause(e.hit.dmg); return r; });
    return { events, end: (end + held + (down && down.kind === 'tko' ? 0.6 : 0)) * 1000 };
  };

  /* What the winner of an exchange does next. */
  S.follow = function (key, who, view, hits, next) {
    const l = 1 - who, a = this.actors[who], ev = []; let end = 0.5; const lv = view === 'top' ? 'bottom' : view === 'bottom' ? 'top' : view, go = (still) => this.place(next.pos, next.ctrl, next.dom, next.word, still);
    if (key === 'combo' || key === 'knee' || key === 'gknee') {
      const h = hits[0], n = key === 'knee' ? 'kneeup' : key === 'gknee' ? (this.dom === 1 ? 'gknee' : 'gnp' + this.dom) : this.moveClip(view, { target: h ? h.target : 'head' }, true);
      if (key === 'knee' && !this.isLow(this.actors[l])) this.play(l, 'snapdown', { amount: 0.8 }); const t = this.throwAt(who, n, h ? h.target : 'head', h ? 'hit' : 'miss');
      if (h) { ev.push({ t, hit: h }); if (h.down) ev.push({ t: t + 0.45, mat: true }); this.after(t, () => this.struck(h, lv)); } else { this.evade(l, lv, 'head', t); ev.push({ t, whiff: true }); }
      end = t + 0.32; this.after(end - 0.1, () => go());
    } else if (key === 'heavy') { this.play(who, 'heavy' + (this.dom || 0)); this.play(l, 'framed' + (this.dom || 0)); go(true); end = 0.6;
    } else if (key === 'posture') { go(true); this.play(who, 'posture' + (this.dom || 0)); end = 0.5;
    } else if (key === 'headlock') { this.tangled = this.T + 1; this.play(who, 'snapdown'); this.play(l, 'stuffed'); this.after(0.3, () => go()); ev.push({ t: 0.5, mat: true }); end = 0.85;
    } else if (key === 'pin') { this.play(who, 'jerk'); go(true); a.vx += a.face * 90; end = 0.5;
    } else { go(); if (key === 'sweep') { ev.push({ t: 0.4, mat: true }); this.after(0.4, () => this.slamDust(this.actors[l].x)); end = 0.75; } else if (key === 'long') this.play(who, 'backstep', { amount: 0.7 }); }
    return this.timing(ev, end, hits && hits[0] && hits[0].down ? { kind: 'tko' } : null);
  };

  // ---------------------------------------------------------------- the end
  S.hold = function (who, name) {
    const H = PMC.HOLD[name] || PMC.HOLD['arm triangle'], v = this.actors[1 - who], a = this.actors[who], key = 'hold' + name.replace(/ /g, '_'); POSE[key + 'A'] = H[0]; POSE[key + 'B'] = H[1];
    a.open = v.open = true; this.pose(who, key + 'A', 7); this.pose(1 - who, key + 'B', 7); a.pulse = 1.2; v.pulse = 0.8;
    const f = a.i ? -1 : 1; a.face = H[3] === 'flip' ? -f : f; v.face = -f; // for an armbar he spins round and falls back
    if (H[3] === 'flip') v.tx = v.face * 24; // keep both heads in the picture
    if (H[3] === true) { v.face = a.face; v.tx = 0; a.tx = v.tx + H[2] * a.face; a.z = 1; v.z = 2; } else a.tx = v.tx - f * H[2]; // most holds: measured from the man being held
  };
  S.squeeze = function (who, i) { const a = this.actors[who], v = this.actors[1 - who]; a.jolt[3] += 150; v.jolt[3] -= 120; v.jolt[2] += 70; a.pulse = 1.6 + i; v.wince = 1; if (!this.calm) this.shake = 4; };
  /* One of the three finishing blows. Returns when it lands. */
  S.pound = function (who, i, q) {
    const t = this.throwAt(who, (i === 1 ? 'gnpbody' : 'gnp') + (this.dom || 0), i === 1 ? 'body' : 'head', 'hit');
    this.after(t, () => { const v = this.actors[1 - who]; v.jolt[2] -= 70 + q * 90; v.jolt[3] += 60; v.wince = 1; this.spark(this.spot(1 - who, 'head'), 5 + q * 9, 'head', -v.face, v); }); return (t + 0.01) * 1000;
  };
  /* The referee has seen enough. */
  S.stoppage = function (who, method, detail) {
    const a = this.actors[who], v = this.actors[1 - who], sub = method === 'Submission';
    if (sub) { this.hold(who, detail); v.tap = true; } else { v.pulse = 0; this.pose(1 - who, 'down', 6); v.asleep = method === 'KO'; }
    const side = v.x > 0 ? 1 : -1, r = (this.referee = this.actor(2, -side, this.cam + side * 105, 'ref', '#1b1418')); Object.assign(r, { referee: true, tone: '#c98f66', hair: 'bald', z: 3, tx: v.x + side * 26, pace: 5 });
    this.after(0.55, () => { if (this.referee === r) { r.clip = { tr: PMC.track('waveoff', r.p, r.v), t0: this.T }; } });
    this.after(sub ? 1.0 : 0.5, () => { if (this.pos === 'ground' && !sub) { this.pose(who, 'stance'); this.play(who, 'risetop'); a.tx = v.x + v.face * 44; } });
  };
  S.celebrate = function (r) {
    const stopped = !/decision/i.test(r.method), a = this.actors[r.winner], v = this.actors[1 - r.winner], flat = stopped && r.method !== 'Submission'; this.referee = null; this.pos = 'range'; this.word = ''; this.downed = null; this.actors.forEach((x) => { x.face = x.i ? -1 : 1; x.open = false; });
    this.focus = flat ? v.i : null; // a man who is out stays where he fell
    this.pose(a.i, 'win', 6); a.tx = flat ? v.x + v.face * 62 : r.winner ? 34 : -34; a.z = 1; v.tx = flat ? v.x : r.winner ? -36 : 36; v.z = 0;
    if (flat) this.pose(v.i, 'down', 6); else { if (this.isLow(v) || v.sk.hp[1] > -28) this.play(v.i, 'getup'); this.pose(v.i, 'beat', 5); } if (a.sk.hp[1] > -28) this.play(a.i, 'risetop');
    for (let n = 1; n < 9; n++) this.after(0.55 + n * 0.32, () => { if (/^win/.test(a.base)) this.pose(a.i, n % 2 ? 'win2' : 'win', 9); });
  };
})(typeof window !== 'undefined' ? window : globalThis);
