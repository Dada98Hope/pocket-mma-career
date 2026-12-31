/* The arena, the camera, the timing ring, and the clock that moves both bodies.
   Poses and moves live in motion.js, the drawing of a body in figure.js, who does what to whom in scenes.js. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp } = PMC;
  const PAPER = '#fbf6ea', INK = '#1b1418', BLUE = '#2246c9';
  const GROUND = { range: '#f3b72c', pocket: '#ee7b2b', clinch: '#d94b45', ground: '#2c8b80' };
  const { hex, mix, css } = PMC.figureColours, { POSE, CHANNELS, CLIP } = PMC;
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const zero = () => Object.fromEntries(CHANNELS.map((q) => [q, 0]));

  class Stage {
    constructor(canvas) {
      this.c = canvas; this.g = canvas.getContext('2d');
      this.t = 0; this.T = 0; this.queue = []; this.stop = 0; this.slow = 0;
      this.bg = hex(GROUND.range); this.bgTo = this.bg; this.word = '';
      this.shake = 0; this.bursts = []; this.drops = []; this.ring = null; this.flash = 0; this.zoom = 1; this.zoomTo = 1; this.cam = 0; this.referee = null; this.downed = null;
      this.calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.crowd = Array.from({ length: 46 }, (_, i) => ({ x: i / 45, r: 0.8 + ((i * 37) % 10) / 22, y: ((i * 53) % 10) / 10, s: ((i * 29) % 13) / 2 }));
      this.actors = [0, 1].map((i) => this.actor(i, i ? -1 : 1, i ? 40 : -40, 'stance', i ? BLUE : PAPER));
      this.resize();
    }

    actor(i, face, x, base, shorts) {
      const a = { i, face, fc: face, x, vx: 0, tx: x, p: { ...POSE[base] }, v: zero(), base, k: 11, clip: null, feet: null, lunge: null, contact: null, jolt: [0, 0, 0, 0], trail: [], wince: 0, bends: {}, off: null,
        tone: '#bd8458', hair: 'short', shorts, stam: 100, hurt: { head: 0, body: 0, legs: 0 }, rocked: 0, z: i };
      a.sk = PMC.skeleton(a.p); return a;
    }
    /* A fresh fight: nobody is lying down, nothing is waiting to happen. */
    reset() {
      this.queue = []; this.stop = this.slow = 0; this.downed = null; this.focus = null; this.referee = null; this.pos = undefined; this.drops = []; this.bursts = []; this.zoom = this.zoomTo = 1; this.cam = 0;
      this.actors.forEach((a, i) => Object.assign(a, { face: i ? -1 : 1, x: i ? 60 : -60, vx: 0, tx: i ? 44 : -44, p: { ...POSE.stance }, v: zero(), base: 'stance', clip: null, feet: null, lunge: null, contact: null, jolt: [0, 0, 0, 0], trail: [], wince: 0, asleep: false, tap: false, pulse: 0, open: false, point: false }));
    }

    look(i, def) { Object.assign(this.actors[i], { tone: def.tone || '#bd8458', hair: def.hair || 'short', hairCol: def.hairCol || '#0f0a0d', mass: def.mass || 1, tat: def.tat || 0 }); }

    resize() {
      const b = this.c.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2.5);
      if (!b.width || !b.height) return;
      this.w = b.width; this.h = b.height;
      const W = Math.round(b.width * d), H = Math.round(b.height * d);
      if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
      this.d = d;
      this.floor = b.height * 0.86;
      // `headroom` keeps fighters clear of a title drawn over the canvas
      this.s = Math.min(this.headroom ? (this.floor - this.headroom) / 100 : b.height / 146, b.width / 164);
    }

    /* Put both fighters where the fight says they are. If they were somewhere else, they have to get there. */
    place(pos, ctrl, dom, word, still) {
      const was = { pos: this.pos, ctrl: this.ctrl, dom: this.dom }, go = !still && was.pos !== undefined; Object.assign(this, { pos, ctrl, dom });
      this.bgTo = hex(GROUND[pos]); this.word = word || '';
      const [a, b] = this.actors;
      if (pos === 'ground') {
        const top = this.actors[ctrl], bot = this.actors[1 - ctrl], away = -top.face, out = this.downed === bot.i;
        bot.tx = out && !still ? bot.x : -away * 12; top.tx = bot.tx + away * [22, 2, 0][dom]; top.z = 2; bot.z = 1; top.open = false; bot.open = true;
        this.pose(top.i, 'top' + dom, 13); this.pose(bot.i, out ? 'cover' : 'bot' + dom, 12);
        if (go) {
          if (was.pos !== 'ground') { this.play(top.i, 'dump'); if (!out) this.play(bot.i, 'swept'); }
          else if (was.ctrl !== ctrl) { this.play(top.i, 'sweepup'); this.play(bot.i, 'sweptoff'); }
          else if (dom > was.dom) { this.play(top.i, dom === 1 ? 'passtop' : 'mounttop'); if (!out) this.play(bot.i, dom === 1 ? 'passed' : 'mounted'); }
          else if (dom < was.dom && !out) this.play(bot.i, 'hips' + dom);
        }
      } else {
        const gap = { range: 90, pocket: 64, clinch: 33 }[pos], lean = pos === 'clinch' && ctrl !== null ? (ctrl ? -14 : 14) : 0;
        const lies = this.downed !== null && this.actors[this.downed].tx; a.tx = -gap / 2 + lean; b.tx = gap / 2 + lean; if (this.downed !== null) this.actors[this.downed].tx = lies; // he stays where he fell
         a.z = 1; b.z = 0;
        for (const x of this.actors) {
          x.open = pos === 'clinch'; if (this.downed === x.i) { x.open = true; continue; }
          if (this.downed === 1 - x.i) x.tx = this.actors[this.downed].tx - x.face * 58; // steps up to him
          this.pose(x.i, pos === 'clinch' ? 'clinch' : 'stance');
          if (go && was.pos === 'ground') this.play(x.i, was.ctrl === x.i ? 'risetop' : 'getup');
          else if (go && pos === 'clinch' && was.pos !== 'clinch') this.play(x.i, 'reach');
          else if (go && was.pos === 'clinch' && pos === 'range' && x.i === (ctrl === null ? was.ctrl || 0 : ctrl)) this.play(x.i, 'shove');
        }
      }
    }

    /* What a fighter does when he is not doing anything else. */
    pose(i, name, k) { const a = this.actors[i]; a.base = POSE[name] ? name : 'stance'; a.k = k || 11; a.asleep = false; a.pulse = 0; a.tap = false; }

    /* Start a move. o: amount (how big), lunge (where the feet carry him, by when), contact. */
    play(i, name, o) {
      const a = this.actors[i], x = o || {}, O = a.off; if (!CLIP[name]) return 0;
      if (O) { a.p[O[0] + 'x'] += O[1]; a.p[O[0] + 'y'] += O[2]; a.off = null; } // carry on from where the fist really is
      a.clip = { tr: PMC.track(name, a.p, a.v, x.amount), t0: this.T }; a.contact = null; a.lunge = null; a.trail = []; a.point = name === 'lowkick';
      return CLIP[name].dur;
    }
    after(sec, fn) { this.queue.push({ at: this.T + sec, fn }); }

    /* Low bodies lie or kneel. Everyone else stands on his feet. */
    isLow(a) { return /^(bot|top|down|cover|hold|low_)/.test(a.base); }

    toScreen(x, y) { const z = this.zoom; return [this.w / 2 + (x - this.cam) * this.s * z, this.floor + y * this.s * z]; }
    joint(i, name) { const a = this.actors[i], j = a.sk[name] || a.sk.hd; return this.toScreen(a.x + j[0] * a.fc, j[1]); }
    world(a, P) { return [a.x + P[0] * a.fc, P[1]]; }
    /* The surface of a target, on the side the attacker comes from. */
    spot(i, part) {
      const a = this.actors[i], o = this.actors[1 - i], K = a.sk, c = part === 'head' ? K.hd : part === 'legs' ? [K.lk[0] * 0.72 + K.lp[0] * 0.28, K.lk[1] * 0.72 + K.lp[1] * 0.28] : K.belly;
      const W = this.world(a, c), S = this.world(o, o.sk.sc), l = Math.hypot(S[0] - W[0], S[1] - W[1]) || 1, r = part === 'head' ? 7.6 : part === 'legs' ? 7 : 4;
      return [W[0] + ((S[0] - W[0]) / l) * r, W[1] + ((S[1] - W[1]) / l) * r];
    }

    update(dt) {
      this.t += dt;
      this.bg = mix(this.bg, this.bgTo, 1 - Math.exp(-7 * dt));
      this.zoom += (this.zoomTo * (this.calm ? 1 : { clinch: 1.07, ground: 1.1 }[this.pos] || 1) - this.zoom) * (1 - Math.exp(-4 * dt));
      this.shake *= Math.exp(-9 * dt); this.flash *= Math.exp(-7 * dt);
      this.bursts.forEach((b) => (b.t += dt * 4.2)); this.bursts = this.bursts.filter((b) => b.t < 1);
      // A hard shot stops time for a moment; a knockdown slows it.
      let left = dt; const cut = Math.min(left, this.stop); this.stop -= cut; left -= cut;
      if (this.slow > 0) { const r = Math.min(left, this.slow); const n = 1 - this.slow / 0.7; this.slow -= r; left = left - r + r * (0.72 + 0.28 * n * n); } // eases back to full speed
      while (left > 1e-6) {
        const sd = Math.min(left, 1 / 60); left -= sd; this.T += sd;
        const due = this.queue.filter((q) => q.at <= this.T); if (due.length) { this.queue = this.queue.filter((q) => q.at > this.T); due.sort((p, q) => p.at - q.at).forEach((q) => q.fn()); }
        for (const a of this.cast()) this.move(a, sd);
        this.drops.forEach((d) => { d.t += sd; d.x += d.vx * sd; d.y += d.vy * sd; d.vy += 330 * sd; }); this.drops = this.drops.filter((d) => d.t < d.life && d.y < 1);
      }
      const down = this.downed !== null ? this.downed : this.focus, fell = down !== null && down !== undefined && this.actors[down], l = this.solo ? [this.actors[0]] : this.actors, mid = fell ? (this.actors[1 - down].x + fell.x + fell.sk.hd[0] * fell.fc * 1.1) / 2 / 0.75 : l.reduce((n, a) => n + a.x + (a.sk.nk[0] + a.sk.hp[0]) * 0.5 * a.fc, 0) / l.length;
      this.cam += ((this.solo || this.calm ? 0 : clamp(mid * 0.75, fell ? -60 : -26, fell ? 60 : 26)) - this.cam) * (1 - Math.exp((fell ? -3.6 : -3.2) * dt));
    }
    cast() { return this.referee ? [...this.actors, this.referee] : this.actors; }

    /* One small step of one body. */
    move(a, dt) {
      const low = (a.low = this.isLow(a)), c = a.clip, p = a.p, tired = 1 - a.stam / 100, live = this.calm ? 0 : 1, T = this.T;
      if (c && T - c.t0 > c.tr.dur) a.clip = null;
      const on = a.clip;
      a.fc += (a.face - a.fc) * (1 - Math.exp(-11 * dt));
      // the body: a move plays exactly; between moves he settles into his pose
      const to = POSE[a.base], bs = Math.sin(this.t * (4.6 - tired * 1.6) + a.i * 2.1), up = !low;
      for (const q of CHANNELS) {
        let x;
        if (on) { x = PMC.sample(on.tr, q, T - on.t0); a.v[q] = (x - p[q]) / dt; } else {
          let goal = to[q]; const j = q.slice(0, 2), y = q[2] === 'y', w = a.k + 3;
          if (q !== 'tw' && j !== 'lf' && j !== 'rf') {
            if (y) goal += bs * (j === 'hp' ? 0.7 : j === 'lk' || j === 'rk' ? 0.4 : 1.5) * (1 + tired) * (up ? 1 : 0.5) * live;
            if (up && !a.referee) {
              if (j === 'lh') goal += (y ? Math.sin(this.t * 3.1 + a.i) * 2.2 + tired * 17 : Math.sin(this.t * 2.3 + a.i * 3) * 2.6) * (y && tired > 0.3 ? 1 : live);
              if (j === 'rh' && y) goal += Math.sin(this.t * 2.7 + 1 + a.i) * 1.4 * live + tired * 13;
              if ((j === 'le' || j === 're') && y) goal += tired * 9;
              if ((j === 'hd' || j === 'nk') && !y) goal += (a.rocked ? Math.sin(this.t * 6.4) * (j === 'hd' ? 6 : 4) : Math.sin(this.t * 1.7 + a.i * 2) * 1.6) * live;
              if (a.rocked && j === 'hp' && y) goal += 3;
            }
            if (a.pulse && (j === 'nk' || j === 'hd' || j === 'lh' || j === 'rh') && y) goal += Math.sin(this.t * 9) * a.pulse;
            if (a.tap && j === 'lh' && y) goal += Math.sin(this.t * 26) * 7;
          } else if (q === 'tw' && up) goal += (/^tell_strike|^set_strike/.test(a.base) ? Math.sin(this.t * 8) * 0.13 : Math.sin(this.t * 2.2 + a.i) * 0.08) * live;
          a.v[q] += (w * w * (goal - p[q]) - 2 * w * a.v[q]) * dt; x = p[q] + a.v[q] * dt;
        }
        p[q] = x;
      }
      // where he stands
      const L = a.lunge;
      if (L && T < L.t2) { const n = L.x0 + (L.x1 - L.x0) * ease((T - L.t0) / (L.t1 - L.t0)); a.vx = (n - a.x) / dt; a.x = n; } else {
        const w = a.pace || (low ? 9 : 6.6), roam = up && !on && !this.ring && !a.referee ? { range: 6, pocket: 3, clinch: 2.4 }[this.pos] || 0 : 0;
        const goal = a.tx + (this.pos === 'clinch' ? Math.sin(this.t * 1.6) * roam : Math.sin(this.t * 0.9 + a.i * 0.9) * roam + Math.sin(this.t * 2.05 + a.i * 2.4) * roam * 0.4) * live;
        a.vx += (w * w * (goal - a.x) - 2 * w * a.vx) * dt; a.x += a.vx * dt;
      }
      // a blow snaps the head whatever else he is doing
      const J = a.jolt; J[2] += (-420 * J[0] - 26 * J[2]) * dt; J[3] += (-420 * J[1] - 26 * J[3]) * dt; J[0] += J[2] * dt; J[1] += J[3] * dt; a.wince = Math.max(0, a.wince - dt * 2.2);
      const u = { ...p }; u.hdx += J[0]; u.hdy += J[1]; u.nkx += J[0] * 0.45; u.nky += J[1] * 0.3; u.tw += J[0] * 0.012;
      this.stand(a, u, on, low, dt);
      a.off = null; const C = a.contact; // the fist finds the chin, wherever it has moved to
      if (C) {
        const k = T < C.at ? ease((T - C.at + 0.09) / 0.09) : 1 - ease((T - C.at - 0.05) / 0.11); if (T > C.at + 0.2) a.contact = null;
        if (k > 0) { const W = typeof C.to === 'function' ? C.to() : C.to, l = [(W[0] - a.x) * a.fc, W[1]]; a.off = [C.limb, clamp(l[0] - u[C.limb + 'x'], -20, 20) * k, clamp(l[1] - u[C.limb + 'y'], -24, 24) * k]; u[C.limb + 'x'] += a.off[1]; u[C.limb + 'y'] += a.off[2]; }
      }
      a.sk = PMC.skeleton(u, a.bends, dt, a.point);
      if (on && CLIP[on.tr.c.name].limb && !this.calm) { const cl = on.tr.c, near = T - on.t0 - cl.hit; if (near > -0.13 && near < 0.07) a.trail.push([...this.world(a, a.sk[cl.limb]), T]); }
      if (a.trail.length) a.trail = a.trail.filter((x) => T - x[2] < 0.13);
    }

    /* Feet stay where they were put until the body has moved on. Then they step, one at a time. */
    stand(a, u, clip, low, dt) {
      const free = clip ? clip.tr.c.free : '', lying = low && !clip;
      if (!a.feet) a.feet = ['l', 'r'].map((s) => ({ s, x: a.x + u[s + 'fx'] * a.fc, y: u[s + 'fy'], step: null }));
      a.feet.forEach((f, n) => {
        const fx = f.s + 'fx', fy = f.s + 'fy', want = a.x + u[fx] * a.fc, o = a.feet[1 - n];
        if (lying || free.includes(f.s)) { f.x += (want - f.x) * (1 - Math.exp(-40 * dt)); f.y += (u[fy] - f.y) * (1 - Math.exp(-40 * dt)); f.step = null; } else {
          const off = want + a.vx * 0.09 - f.x;
          if (!f.step && (Math.abs(off) > (this.calm ? 9 : 5) || f.y < -11) && (!o.step || Math.abs(off) > 19)) f.step = { x: f.x, y: f.y, t: 0, d: clamp(0.2 - Math.abs(a.vx) / 1500, 0.1, 0.2) };
          if (f.step) { const S = f.step; S.t += dt / S.d; const k = ease(S.t); f.x = S.x + (want + a.vx * 0.05 - S.x) * k; f.y = S.y + (u[fy] - S.y) * k - Math.sin(Math.min(1, S.t) * Math.PI) * Math.min(6, Math.abs(off) * 0.35 + 1.5); if (S.t >= 1) f.step = null; } else f.y += (u[fy] - f.y) * (1 - Math.exp(-22 * dt));
        }
        const l = (f.x - a.x) * a.fc, shift = l - u[fx]; u[fx] = l; u[fy] = f.y; u[f.s + 'kx'] += shift * 0.5;
      });
    }

    draw() {
      if (!this.w) return;
      const g = this.g, { w, h } = this, sh = this.shake;
      g.setTransform(this.d, 0, 0, this.d, 0, 0);
      // the cage moves with the camera, drawn just large enough that its edges never show
      const pan = -this.cam * this.s * 0.8, big = Math.max(1 + (this.zoom - 1) * 0.6, 1 + (2 * Math.abs(pan)) / w);
      g.save(); g.translate(w / 2 + pan, this.floor); g.scale(big, big); g.translate(-w / 2, -this.floor); this.arena(g, w, h); g.restore();
      g.save();
      if (sh > 0.3) g.translate(Math.sin(this.t * 90) * sh * 0.5, Math.cos(this.t * 77) * sh * 0.4);
      const order = (this.solo ? [this.actors[0]] : [...this.actors]).sort((a, b) => a.z - b.z), s = this.s * this.zoom;
      const fig = (a, l) => PMC.drawFigure(g, a, (P) => this.toScreen(a.x + P[0] * a.fc, P[1]), s, l), LAY = ['far', 'core', 'near'];
      order.concat(this.referee || []).forEach((a) => this.shadow(g, a));
      const ref = this.referee; if (ref) LAY.forEach((l) => fig(ref, l)); // behind the fighters, so you can see the tap
      if (this.pos === 'clinch' || this.pos === 'ground' || this.tangled > this.T) LAY.forEach((l) => order.forEach((a) => fig(a, l))); // arms and legs wrap around the other man
      else order.forEach((a) => LAY.forEach((l) => fig(a, l)));
      order.forEach((a) => this.smear(g, a, s));
      this.spray(g, s); this.bursts.forEach((b) => this.burst(g, b));
      g.restore();
      if (this.flash > 0.05) { g.fillStyle = css(hex(PAPER), this.flash * 0.4); g.fillRect(0, 0, w, h); }
      if (this.ring) this.drawRing(g);
    }

    /* The blur behind a fast fist or shin. */
    smear(g, a, s) {
      const l = a.trail; if (l.length < 3) return; const P = l.map((x) => this.toScreen(x[0], x[1])), n = P.length - 1, up = [], dn = [];
      P.forEach((p, i) => { const q = P[Math.min(n, i + 1)], o = P[Math.max(0, i - 1)], d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, r = (i / n) * 4.6 * s; up.push([p[0] - ((q[1] - o[1]) / d) * r, p[1] + ((q[0] - o[0]) / d) * r]); dn.unshift([p[0] + ((q[1] - o[1]) / d) * r, p[1] - ((q[0] - o[0]) / d) * r]); });
      g.fillStyle = css(hex(PAPER), 0.34); g.beginPath(); up.concat(dn).forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
    }
    spray(g, s) { for (const d of this.drops) { const [x, y] = this.toScreen(d.x, d.y); g.fillStyle = css(d.c, 1 - d.t / d.life); g.beginPath(); g.arc(x, y, d.r * s, 0, 7); g.fill(); } }

    arena(g, w, h) {
      const bg = this.bg, dark = mix(bg, hex(INK), 0.62), mid = mix(bg, hex(INK), 0.3), rail = h * 0.56;
      const room = { byc: 'yard', nal: 'hall', cvt: 'bullring', nfn: 'arctic', sws: 'tent', kzn: 'dome', lcc: 'harbour', pvh: 'house', ttn: 'stadium', vfc: 'steel', apx: 'summit' }[this.venue];
      if (room) this[room](g, w, h, rail); else this.cage(g, w, h, rail, dark, mid);
      // mat
      g.fillStyle = css(bg); g.fillRect(0, rail, w, h - rail);
      g.fillStyle = css(mix(bg, hex(PAPER), 0.17)); g.beginPath(); g.ellipse(w / 2, this.floor + 4, w * 0.62, (h - rail) * 0.42, 0, 0, 7); g.fill();
      this.edge(g, w, rail);
      if (this.word) {
        g.save(); g.fillStyle = css(mix(bg, hex(INK), 0.22)); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        g.font = `800 ${Math.min(w * 0.2, h * 0.24)}px "Sofia Sans Extra Condensed","Avenir Next Condensed","Roboto Condensed",sans-serif`;
        g.translate(w / 2, h - 7); g.scale(1.12, 0.62); g.fillText(this.word, 0, 0); g.restore();
      }
    }

    /* What stands between the mat and the crowd. */
    edge(g, w, rail) {
      if (this.venue === 'byc') { // tyres
        const R = 11; for (let x = R; x < w + R; x += R * 1.9) { g.fillStyle = INK; g.beginPath(); g.arc(x, rail - 1, R, 0, 7); g.fill(); g.fillStyle = css(mix(this.bg, hex(INK), 0.5)); g.beginPath(); g.arc(x, rail - 1, R * 0.42, 0, 7); g.fill(); }
        return;
      }
      if (this.venue === 'nal') { g.fillStyle = '#16308f'; g.fillRect(0, rail - 16, w, 20); g.fillStyle = PAPER; g.fillRect(0, rail - 16, w, 3); for (let x = 0; x < w; x += w / 5) g.fillRect(x, rail - 16, 2, 20); return; }
      if (this.venue === 'cvt') { // ring ropes and corner pads
        g.lineWidth = 4; [['#fbf6ea', 58], ['#0f7a52', 38], ['#ffd447', 18]].forEach(([c, up]) => { g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(0, rail - up + 5); g.lineTo(w, rail - up + 5); g.stroke(); g.strokeStyle = c; g.lineWidth = 3.5; g.stroke(); });
        [0.05, 0.95].forEach((x) => { g.fillStyle = INK; g.fillRect(w * x - 9, rail - 74, 18, 86); g.fillStyle = '#0f7a52'; g.fillRect(w * x - 6, rail - 70, 12, 62); });
        g.fillStyle = INK; g.fillRect(0, rail - 2, w, 8); return;
      }
      if (this.venue === 'nfn') { // a lit board all the way round
        g.fillStyle = INK; g.fillRect(0, rail - 26, w, 32); g.fillStyle = '#a9dbe8'; g.fillRect(0, rail - 22, w, 20);
        g.fillStyle = '#17323f'; const step = 54, off = this.calm ? 0 : (this.t * 14) % step; for (let x = -step + off; x < w; x += step) { g.beginPath(); g.moveTo(x, rail - 2); g.lineTo(x + 12, rail - 22); g.lineTo(x + 24, rail - 22); g.lineTo(x + 12, rail - 2); g.fill(); }
        return;
      }
      if (this.venue === 'sws') { // a woven border
        g.fillStyle = INK; g.fillRect(0, rail - 20, w, 26); g.fillStyle = '#8c2f63'; g.fillRect(0, rail - 17, w, 20);
        g.fillStyle = '#ffd447'; g.beginPath(); for (let x = 0; x < w; x += 24) { g.moveTo(x, rail - 7); g.lineTo(x + 12, rail - 15); g.lineTo(x + 24, rail - 7); g.lineTo(x + 12, rail + 1); g.closePath(); } g.fill();
        g.fillStyle = '#8c2f63'; g.beginPath(); for (let x = 12; x < w + 12; x += 24) { g.moveTo(x - 5, rail - 7); g.lineTo(x, rail - 11); g.lineTo(x + 5, rail - 7); g.lineTo(x, rail - 3); g.closePath(); } g.fill(); return;
      }
      if (this.venue === 'kzn') { // white ropes, red posts
        [62, 44, 26].forEach((up) => { g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(0, rail - up); g.lineTo(w, rail - up); g.stroke(); g.strokeStyle = PAPER; g.lineWidth = 4; g.stroke(); });
        [0.04, 0.96].forEach((x, i) => { g.fillStyle = INK; g.fillRect(w * x - 11, rail - 80, 22, 92); g.fillStyle = i ? '#2246c9' : '#d3202f'; g.fillRect(w * x - 8, rail - 76, 16, 66); });
        g.fillStyle = INK; g.fillRect(0, rail - 4, w, 10); g.fillStyle = PAPER; g.fillRect(0, rail - 2, w, 3); return;
      }
      if (this.venue === 'lcc') { // a round cage: the rail bends away
        const dip = 16; g.strokeStyle = INK; g.lineWidth = 15; g.beginPath(); g.moveTo(-6, rail - 2); g.quadraticCurveTo(w / 2, rail - 2 - dip, w + 6, rail - 2); g.stroke();
        g.strokeStyle = '#ffd447'; g.lineWidth = 7; g.beginPath(); g.moveTo(-6, rail - 5); g.quadraticCurveTo(w / 2, rail - 5 - dip, w + 6, rail - 5); g.stroke();
        [0.1, 0.5, 0.9].forEach((x) => { const y = rail - 4 - dip * 2 * x * (1 - x); g.fillStyle = INK; g.fillRect(w * x - 5, 0, 10, y); g.fillStyle = '#ffd447'; g.fillRect(w * x - 2, 0, 3, y); }); return;
      }
      if (this.venue === 'pvh') { // a low padded wall
        g.fillStyle = INK; g.fillRect(0, rail - 24, w, 30); for (let x = 0; x < w; x += 58) { g.fillStyle = '#36b3a4'; g.fillRect(x + 2, rail - 21, 54, 20); g.fillStyle = 'rgba(27,20,24,.25)'; g.fillRect(x + 2, rail - 7, 54, 6); } return;
      }
      if (this.venue === 'ttn') { // a rail full of numbers
        g.fillStyle = INK; g.fillRect(0, rail - 30, w, 36); g.fillStyle = '#e9edf3'; g.fillRect(0, rail - 27, w, 3); g.fillRect(0, rail - 4, w, 3);
        g.fillStyle = '#ffd447'; g.font = '800 18px "Sofia Sans Extra Condensed","Roboto Condensed",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; const off = this.calm ? 0 : (this.t * 22) % 96; for (let x = -off, i = Math.floor(this.calm ? 0 : (this.t * 22) / 96); x < w; x += 96, i++) g.fillText(['3 POINTS', '+3 ROUND 1', '+2 ROUND 2', '+1 ROUND 3', 'TOP 8 GO ON'][i % 5], x + 6, rail - 14); g.textBaseline = 'alphabetic'; return;
      }
      if (this.venue === 'vfc') { // steel tube, violet light
        g.fillStyle = INK; g.fillRect(0, rail - 13, w, 19); g.fillStyle = '#8d74ea'; g.fillRect(0, rail - 10, w, 5); g.fillStyle = '#d9cfff'; g.fillRect(0, rail - 9, w, 1.5);
        [0.03, 0.34, 0.66, 0.97].forEach((x) => { g.fillStyle = INK; g.fillRect(w * x - 6, 0, 12, rail); g.fillStyle = '#5a3cc0'; g.fillRect(w * x - 3, 0, 4, rail - 10); }); return;
      }
      if (this.venue === 'apx') { // black and gold
        g.fillStyle = '#070406'; g.fillRect(0, rail - 16, w, 22); g.fillStyle = '#ffd447'; g.fillRect(0, rail - 13, w, 4); g.fillRect(0, rail - 2, w, 1.5);
        [0.05, 0.95].forEach((x) => { g.fillStyle = '#070406'; g.fillRect(w * x - 11, 0, 22, rail + 12); g.fillStyle = '#ffd447'; g.fillRect(w * x - 8, rail - 74, 16, 3); g.fillRect(w * x - 8, rail - 20, 16, 3); g.fillRect(w * x - 1.5, 0, 3, rail - 74); }); return;
      }
      g.fillStyle = INK; g.fillRect(0, rail - 7, w, 12);
      g.fillStyle = css(hex(PAPER), 0.9); g.fillRect(0, rail - 7, w, 2);
      [0.06, 0.94].forEach((x) => { g.fillStyle = INK; g.fillRect(w * x - 7, 0, 14, rail + 10); g.fillStyle = css(mix(hex(INK), hex(PAPER), 0.25)); g.fillRect(w * x - 7, 0, 3, rail + 10); });
    }

    heads(g, list, y, r, col) {
      g.fillStyle = col; g.beginPath();
      list.forEach((p) => {
        const x = p.x * this.w, yy = y + p.y * r * 0.7 + (this.calm ? 0 : Math.sin(this.t * 2 + p.s) * 1.5), R = r * (0.8 + p.r * 0.25);
        g.moveTo(x + R, yy); g.arc(x, yy, R, 0, 7); g.moveTo(x + R * 1.7, yy + R * 2.5); g.ellipse(x, yy + R * 2.5, R * 1.7, R * 1.6, 0, 0, 7); g.rect(x - R * 1.7, yy + R * 2.5, R * 3.4, R * 3);
      });
      g.fill();
    }

    /* Backyard: evening sky, trees, a plank fence, a dozen people. */
    yard(g, w, h, rail) {
      const bg = this.bg, tree = mix(bg, hex(INK), 0.42), plank = mix(bg, hex(INK), 0.56);
      const sky = g.createLinearGradient(0, 0, 0, rail); sky.addColorStop(0, css(mix(bg, [52, 60, 108], 0.62))); sky.addColorStop(1, css(mix(bg, hex(PAPER), 0.35)));
      g.fillStyle = sky; g.fillRect(0, 0, w, rail);
      g.fillStyle = css(tree); g.beginPath(); for (let i = 0; i < 9; i++) { const x = (i / 8) * w, R = 26 + ((i * 17) % 23); g.moveTo(x + R, rail * 0.62); g.arc(x, rail * 0.62 - (i % 3) * 7, R, 0, 7); } g.fill(); g.fillRect(0, rail * 0.62, w, rail * 0.4);
      this.heads(g, this.crowd.filter((_, i) => i % 5 === 1), rail * 0.6, 11, css(mix(bg, hex(INK), 0.78)));
      for (let x = 0, i = 0; x < w; x += 22, i++) { g.fillStyle = css(mix(plank, hex(PAPER), (i % 3) * 0.035)); g.fillRect(x, rail * 0.72 - ((i * 7) % 5), 20, rail * 0.3); }
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, rail * 0.24); g.quadraticCurveTo(w * 0.25, rail * 0.46, w * 0.5, rail * 0.26); g.quadraticCurveTo(w * 0.75, rail * 0.46, w, rail * 0.24); g.stroke();
      g.fillStyle = '#fff1b8'; for (let i = 1; i < 14; i++) { const t = i / 14, u = (t * 2) % 1, y = rail * (0.25 + 0.4 * u * (1 - u)); g.beginPath(); g.arc(t * w, y + 5, 3.4, 0, 7); g.fill(); }
    }

    /* National: a bright sports hall with bleachers and banners. */
    hall(g, w, h, rail) {
      const bg = this.bg, wall = mix(bg, hex(PAPER), 0.5);
      g.fillStyle = css(wall); g.fillRect(0, 0, w, rail);
      g.fillStyle = css(mix(wall, hex(PAPER), 0.6)); for (let i = 0; i < 4; i++) g.fillRect(w * (0.05 + i * 0.24), rail * 0.06, w * 0.18, rail * 0.22);
      for (let k = 0; k < 3; k++) { const y = rail * (0.5 + k * 0.16); g.fillStyle = css(mix(wall, hex(INK), 0.2 + k * 0.08)); g.fillRect(0, y, w, rail * 0.17); this.heads(g, this.crowd.filter((_, i) => i % 3 === k), y + 2, 7.5, css(mix(bg, hex(INK), 0.55 + k * 0.09))); }
      [[0.2, '#16308f'], [0.5, '#a3222b'], [0.8, '#16308f']].forEach(([x, c]) => { const X = w * x, B = 17; g.fillStyle = c; g.beginPath(); g.moveTo(X - B, 0); g.lineTo(X + B, 0); g.lineTo(X + B, rail * 0.42); g.lineTo(X, rail * 0.34); g.lineTo(X - B, rail * 0.42); g.fill(); g.fillStyle = PAPER; g.fillRect(X - B + 5, rail * 0.12, B * 2 - 10, 3); g.fillRect(X - B + 5, rail * 0.18, B * 2 - 10, 3); });
    }

    /* Costa: an old bullring at night. Arches, flags, and the crowd right on top of you. */
    bullring(g, w, h, rail) {
      const bg = this.bg, wall = mix(bg, hex(INK), 0.55);
      const sky = g.createLinearGradient(0, 0, 0, rail * 0.5); sky.addColorStop(0, css(mix(bg, [14, 40, 62], 0.86))); sky.addColorStop(1, css(mix(bg, [14, 70, 78], 0.62)));
      g.fillStyle = sky; g.fillRect(0, 0, w, rail);
      g.fillStyle = css(wall); g.fillRect(0, rail * 0.22, w, rail);
      const n = Math.max(5, Math.round(w / 62)), aw = w / n; g.fillStyle = css(mix(bg, hex(PAPER), 0.35)); g.beginPath();
      for (let i = 0; i < n; i++) { const x = (i + 0.5) * aw, R = aw * 0.3; g.moveTo(x - R, rail * 0.44); g.lineTo(x - R, rail * 0.34); g.arc(x, rail * 0.34, R, Math.PI, 0); g.lineTo(x + R, rail * 0.44); } g.fill();
      ['#ffd447', '#fbf6ea', '#3fae7d'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); for (let i = k; i < 24; i += 3) { const t = i / 24, u = (t * 3) % 1, x = t * w, y = rail * (0.06 + 0.3 * u * (1 - u)); g.moveTo(x, y); g.lineTo(x + 13, y + 1); g.lineTo(x + 6, y + 15); } g.fill(); });
      for (let k = 0; k < 3; k++) this.heads(g, this.crowd.filter((_, i) => i % 3 === k), rail * (0.5 + k * 0.13), 10 + k * 2, css(mix(bg, hex(INK), 0.66 + k * 0.08)));
    }

    /* Nordic: a dark, quiet arena and very good lighting. */
    arctic(g, w, h, rail) {
      const bg = this.bg, deep = mix(bg, [12, 30, 44], 0.88);
      g.fillStyle = css(deep); g.fillRect(0, 0, w, rail);
      for (let k = 0; k < 4; k++) { const y = rail * (0.4 + k * 0.13), r = 5 + k * 1.2; g.fillStyle = css(mix(deep, [169, 219, 232], 0.16 + k * 0.05)); g.beginPath(); const gap = r * 4.2; for (let x = (k % 2) * gap * 0.5; x < w + r; x += gap) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.rect(x - r * 1.4, y + r * 1.1, r * 2.8, r * 3); } g.fill(); }
      [0.16, 0.39, 0.61, 0.84].forEach((x, i) => { const sway = this.calm ? 0 : Math.sin(this.t * 0.5 + i) * 0.03, X = w * x, to = w * (0.5 + (x - 0.5) * 0.45 + sway); const b = g.createLinearGradient(0, 0, 0, rail); b.addColorStop(0, 'rgba(200,238,248,.5)'); b.addColorStop(1, 'rgba(200,238,248,.04)'); g.fillStyle = b; g.beginPath(); g.moveTo(X - 5, 14); g.lineTo(X + 5, 14); g.lineTo(to + w * 0.13, rail); g.lineTo(to - w * 0.13, rail); g.fill(); });
      g.fillStyle = INK; g.fillRect(0, 0, w, 10); [0.16, 0.39, 0.61, 0.84].forEach((x) => { g.fillStyle = INK; g.fillRect(w * x - 9, 6, 18, 10); g.fillStyle = '#e9fbff'; g.fillRect(w * x - 6, 14, 12, 3); });
    }

    /* Steppe: a great felt tent with roof ribs, a smoke ring and lanterns. */
    tent(g, w, h, rail) {
      const bg = this.bg, felt = mix(bg, [236, 214, 178], 0.62), cx = w / 2;
      g.fillStyle = css(felt); g.fillRect(0, 0, w, rail);
      for (let i = 0; i < 12; i += 2) { const a = (i / 12) * 2 - 1, b = ((i + 1) / 12) * 2 - 1; g.fillStyle = css(mix(felt, hex(INK), 0.09)); g.beginPath(); g.moveTo(cx, -rail * 0.25); g.lineTo(cx + a * w * 1.1, rail * 0.46); g.lineTo(cx + b * w * 1.1, rail * 0.46); g.fill(); }
      g.strokeStyle = '#8c2f63'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 12; i++) { g.moveTo(cx, -rail * 0.25); g.lineTo(cx + ((i / 12) * 2 - 1) * w * 1.1, rail * 0.46); } g.stroke();
      g.fillStyle = '#8c2f63'; g.fillRect(0, rail * 0.44, w, rail * 0.1); g.fillStyle = '#ffd447'; g.fillRect(0, rail * 0.44, w, 2.5); g.fillRect(0, rail * 0.54 - 2.5, w, 2.5);
      g.beginPath(); for (let x = 10; x < w; x += 30) { g.moveTo(x, rail * 0.49); g.lineTo(x + 7, rail * 0.465); g.lineTo(x + 14, rail * 0.49); g.lineTo(x + 7, rail * 0.515); } g.fill();
      g.fillStyle = css(mix(felt, hex(INK), 0.22)); g.fillRect(0, rail * 0.54, w, rail * 0.5);
      for (let k = 0; k < 2; k++) this.heads(g, this.crowd.filter((_, i) => i % 4 === k), rail * (0.66 + k * 0.13), 9 + k * 2, css(mix(bg, hex(INK), 0.6 + k * 0.16)));
      [0.2, 0.8].forEach((x, i) => { const X = w * x + (this.calm ? 0 : Math.sin(this.t * 0.9 + i) * 3), y = rail * 0.24; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(w * x, 0); g.lineTo(X, y); g.stroke(); g.fillStyle = INK; g.fillRect(X - 8, y, 16, 4); g.fillStyle = '#ffe08a'; g.beginPath(); g.ellipse(X, y + 14, 10, 12, 0, 0, 7); g.fill(); g.fillStyle = INK; g.fillRect(X - 8, y + 25, 16, 4); });
    }

    /* Kaizen: a dome the size of a town, one enormous sun, and forty thousand people who only make noise when it matters. */
    dome(g, w, h, rail) {
      const bg = this.bg, deep = [38, 20, 44], cx = w / 2, cy = rail * 0.4, R = Math.min(w * 0.3, rail * 0.44);
      g.fillStyle = css(deep); g.fillRect(0, 0, w, rail);
      g.strokeStyle = css(mix(deep, bg, 0.24)); g.lineWidth = 2; g.beginPath(); for (let i = 1; i < 5; i++) { g.moveTo(cx + (w * 0.24 * i), 0); g.ellipse(cx, 0, w * 0.24 * i, rail * 0.17 * i, 0, 0, Math.PI); } for (let i = 0; i <= 10; i++) { g.moveTo(cx, -rail * 0.1); g.lineTo(cx + ((i / 10) * 2 - 1) * w, rail * 0.72); } g.stroke();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832 + (this.calm ? 0 : this.t * 0.05); g.fillStyle = css(bg, 0.2); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 2.1, a, a + 0.2); g.fill(); }
      g.fillStyle = '#d3202f'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      g.fillStyle = css(deep); g.fillRect(0, rail * 0.62, w, rail * 0.4);
      for (let k = 0; k < 5; k++) { const y = rail * (0.62 + k * 0.075), r = 2.6 + k * 0.7; g.fillStyle = css(mix(deep, bg, 0.2 + k * 0.07)); g.beginPath(); const gap = r * 3.4; for (let x = (k % 2) * gap * 0.5; x < w + r; x += gap) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.rect(x - r * 1.3, y + r, r * 2.6, r * 2.4); } g.fill(); }
      if (!this.calm) { g.fillStyle = PAPER; g.beginPath(); for (let i = 0; i < 5; i++) { const n = Math.floor(this.t * 2.2 + i * 0.7) * 7 + i * 31, x = ((n * 73) % 100) / 100 * w, y = rail * (0.64 + ((n * 37) % 30) / 100), on = (this.t * 2.2 + i * 0.7) % 1 < 0.16; if (on) { g.moveTo(x + 2.6, y); g.arc(x, y, 2.6, 0, 7); } } g.fill(); }
    }

    /* Lion City: the harbour at night through a glass wall. */
    harbour(g, w, h, rail) {
      const bg = this.bg, night = [22, 24, 58], sky = g.createLinearGradient(0, 0, 0, rail * 0.7); sky.addColorStop(0, css(night)); sky.addColorStop(1, css(mix(night, bg, 0.62)));
      g.fillStyle = sky; g.fillRect(0, 0, w, rail);
      const n = Math.max(9, Math.round(w / 36)), bw = w / n, H = [0.5, 0.32, 0.62, 0.42, 0.7, 0.36, 0.56, 0.46, 0.64, 0.3, 0.52];
      for (let i = 0; i < n; i++) { const t = rail * 0.62 * (1 - H[i % 11] * 0.86), x = i * bw; g.fillStyle = css([18, 18, 40]); g.fillRect(x + 1, t, bw - 3, rail); if (i % 4 === 2) { g.beginPath(); g.moveTo(x + bw * 0.3, t); g.lineTo(x + bw * 0.5, t - 16); g.lineTo(x + bw * 0.7, t); g.fill(); }
        g.fillStyle = '#ffd98a'; for (let y = t + 7, k = i; y < rail * 0.56; y += 9, k++) for (let q = 0; q < 3; q++) if ((k * 5 + q * 7 + i * 3) % 4 < 2) g.fillRect(x + 5 + q * ((bw - 11) / 3), y, 3.4, 4); }
      g.fillStyle = css(mix([18, 18, 40], bg, 0.18)); g.fillRect(0, rail * 0.58, w, rail * 0.45); g.fillStyle = css(bg); g.fillRect(0, rail * 0.58, w, 4);
      for (let k = 0; k < 2; k++) this.heads(g, this.crowd.filter((_, i) => i % 3 === k), rail * (0.66 + k * 0.14), 9 + k * 2, css(mix(bg, hex(INK), 0.68 + k * 0.12)));
    }

    /* The Proving House: a garage gym with one big window, six men on a sofa, and cameras that never blink. */
    house(g, w, h, rail) {
      const bg = this.bg, wall = mix(bg, [38, 92, 92], 0.72), X = w * 0.2, Y = rail * 0.1, ww = w * 0.6, hh = rail * 0.42;
      g.fillStyle = css(wall); g.fillRect(0, 0, w, rail);
      const sky = g.createLinearGradient(0, Y, 0, Y + hh); sky.addColorStop(0, '#46306e'); sky.addColorStop(0.65, '#e0703f'); sky.addColorStop(1, '#ffd08a'); g.fillStyle = INK; g.fillRect(X - 6, Y - 6, ww + 12, hh + 12); g.fillStyle = sky; g.fillRect(X, Y, ww, hh);
      g.fillStyle = '#3a2340'; g.beginPath(); g.moveTo(X, Y + hh); [[0, 0.7], [0.16, 0.52], [0.3, 0.55], [0.34, 0.75], [0.6, 0.8], [0.66, 0.6], [0.82, 0.58], [0.88, 0.76], [1, 0.72]].forEach(([a, b]) => g.lineTo(X + ww * a, Y + hh * b)); g.lineTo(X + ww, Y + hh); g.fill();
      g.fillStyle = INK; g.fillRect(X + ww / 3 - 2, Y, 4, hh); g.fillRect(X + (ww * 2) / 3 - 2, Y, 4, hh);
      g.fillStyle = css(mix(wall, hex(INK), 0.45)); g.fillRect(w * 0.08, rail * 0.68, w * 0.84, rail * 0.34);
      this.heads(g, [0.14, 0.27, 0.4, 0.6, 0.73, 0.86].map((x, i) => ({ x, y: (i % 2) * 0.4, r: 1, s: i })), rail * 0.6, 12, css(mix(bg, hex(INK), 0.72)));
      [[0.07, 1], [0.93, -1]].forEach(([x, k], i) => { const cx = w * x, cy = rail * 0.3 + (this.calm ? 0 : Math.sin(this.t * 0.6 + i) * 2); g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy + 10); g.lineTo(cx - 12, rail); g.moveTo(cx, cy + 10); g.lineTo(cx + 12, rail); g.stroke(); g.fillStyle = INK; g.fillRect(cx - 14, cy - 10, 28, 20); g.fillRect(cx + (k > 0 ? 12 : -22), cy - 6, 10, 12); if (this.calm || this.t % 1.4 < 0.9) { g.fillStyle = '#ff4a3d'; g.beginPath(); g.arc(cx - 7 * k, cy - 4, 3, 0, 7); g.fill(); } });
    }

    /* Titan: a football stadium with a scoreboard where the roof should be. */
    stadium(g, w, h, rail) {
      const bg = this.bg, night = [30, 38, 54]; g.fillStyle = css(night); g.fillRect(0, 0, w, rail);
      for (let k = 0; k < 6; k++) { const y = rail * (0.42 + k * 0.1), r = 2.4 + k * 0.8; g.fillStyle = css(mix(night, [195, 202, 212], 0.12 + k * 0.05)); g.beginPath(); const gap = r * 3.3; for (let x = (k % 2) * gap * 0.5; x < w + r; x += gap) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.rect(x - r * 1.3, y + r, r * 2.6, r * 2.6); } g.fill(); }
      [0.08, 0.92].forEach((x) => { const X = w * x; g.fillStyle = INK; g.fillRect(X - 3, rail * 0.1, 6, rail * 0.5); g.fillRect(X - 22, rail * 0.03, 44, rail * 0.14); g.fillStyle = '#fffbe6'; for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) g.fillRect(X - 19 + a * 10, rail * 0.05 + b * rail * 0.055, 7, rail * 0.035); });
      const bx = w * 0.24, bw = w * 0.52, by = rail * 0.05, bh = rail * 0.32; g.fillStyle = INK; g.fillRect(bx - 5, by - 5, bw + 10, bh + 10); g.fillStyle = '#101722'; g.fillRect(bx, by, bw, bh);
      for (let i = 0; i < 4; i++) { const y = by + bh * (0.1 + i * 0.22); g.fillStyle = i ? '#c3cad4' : '#ffd447'; g.fillRect(bx + bw * 0.06, y, bw * 0.07, bh * 0.12); g.fillRect(bx + bw * 0.18, y, bw * [0.44, 0.36, 0.4, 0.3][i], bh * 0.12); g.fillRect(bx + bw * 0.82, y, bw * 0.12, bh * 0.12); }
      g.fillStyle = css(mix(bg, night, 0.4), 0.35); g.fillRect(0, rail * 0.86, w, rail * 0.2);
    }

    /* Vanguard: an old factory hall, bare steel, and light in the shape of the logo. */
    steel(g, w, h, rail) {
      const bg = this.bg, deep = [27, 18, 58], cx = w / 2; g.fillStyle = css(deep); g.fillRect(0, 0, w, rail);
      g.strokeStyle = css(mix(deep, hex(PAPER), 0.13)); g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 2; k++) { const y = rail * (0.05 + k * 0.17); g.moveTo(0, y); g.lineTo(w, y); g.moveTo(0, y + rail * 0.09); g.lineTo(w, y + rail * 0.09); for (let x = 0; x < w; x += 30) { g.moveTo(x, y + rail * 0.09); g.lineTo(x + 15, y); g.lineTo(x + 30, y + rail * 0.09); } } g.stroke();
      const glow = this.calm ? 1 : 0.88 + Math.sin(this.t * 1.7) * 0.12, V = (o, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(cx - w * 0.2 - o, rail * 0.06); g.lineTo(cx, rail * 0.6 + o); g.lineTo(cx + w * 0.2 + o, rail * 0.06); g.stroke(); };
      g.lineJoin = 'miter'; V(0, INK, 26); V(0, css([141, 116, 234], glow), 17); V(0, css([233, 226, 255], glow), 4);
      for (let k = 0; k < 3; k++) this.heads(g, this.crowd.filter((_, i) => i % 3 === k), rail * (0.6 + k * 0.12), 8 + k * 2, css(mix(mix(bg, deep, 0.55), hex(INK), 0.5 + k * 0.13)));
    }

    /* Apex: darkness, a ring of light over the cage, and twenty thousand phones. */
    summit(g, w, h, rail) {
      const bg = this.bg, deep = [14, 9, 14], cx = w / 2, cy = rail * 0.2, R = w * 0.36; g.fillStyle = css(deep); g.fillRect(0, 0, w, rail);
      const beam = g.createLinearGradient(0, cy, 0, rail); beam.addColorStop(0, 'rgba(255,226,140,.42)'); beam.addColorStop(1, 'rgba(255,226,140,.03)'); g.fillStyle = beam; g.beginPath(); g.moveTo(cx - R * 0.9, cy); g.lineTo(cx + R * 0.9, cy); g.lineTo(cx + w * 0.62, rail); g.lineTo(cx - w * 0.62, rail); g.fill();
      for (let k = 0; k < 6; k++) { const y = rail * (0.4 + k * 0.105), r = 2.8 + k * 1; g.fillStyle = css(mix(deep, mix(bg, [255, 212, 71], 0.4), 0.1 + k * 0.045)); g.beginPath(); const gap = r * 3.4; for (let x = (k % 2) * gap * 0.5; x < w + r; x += gap) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.rect(x - r * 1.35, y + r, r * 2.7, r * 2.6); } g.fill(); }
      g.fillStyle = PAPER; g.beginPath(); for (let i = 0; i < 26; i++) { const x = (((i * 73) % 101) / 101) * w, y = rail * (0.4 + ((i * 37) % 48) / 100); if (this.calm || Math.sin(this.t * 1.3 + i * 2.1) > -0.2) g.rect(x, y, 2, 3); } g.fill();
      const oct = (s) => { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i / 8) * 6.2832 + 0.3927; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R * s, cy + Math.sin(a) * rail * 0.13 * s); } }; g.lineJoin = 'round';
      oct(1); g.strokeStyle = '#070406'; g.lineWidth = 20; g.stroke(); g.strokeStyle = '#ffd447'; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#fffbe6'; g.lineWidth = 2.5; g.stroke(); oct(0.62); g.strokeStyle = '#b8902a'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#3a2f22'; g.lineWidth = 1.5; g.beginPath(); [-0.9, -0.38, 0.38, 0.9].forEach((x) => { g.moveTo(cx + R * x, 0); g.lineTo(cx + R * x, cy - rail * 0.05); }); g.stroke();
    }

    cage(g, w, h, rail, dark, mid) {
      const bg = this.bg;
      g.fillStyle = css(dark); g.fillRect(0, 0, w, h);
      // crowd
      for (const rowI of [0, 1, 2]) {
        g.fillStyle = css(mix(bg, hex(INK), 0.8 - rowI * -0.06));
        g.beginPath();
        this.crowd.forEach((p, i) => {
          if (i % 3 !== rowI) return;
          const x = p.x * w, y = rail * (0.42 + rowI * 0.2) + p.y * 8 + (this.calm ? 0 : Math.sin(this.t * 2 + p.s) * 1.5), r = 9 * p.r + 3;
          g.moveTo(x + r, y); g.arc(x, y, r, 0, 7);
          g.roundRect ? g.roundRect(x - r * 1.9, y + r * 0.9, r * 3.8, h, r) : g.rect(x - r * 1.9, y + r * 0.9, r * 3.8, h);
        });
        g.fill();
      }
      // lights
      g.fillStyle = css(mix(bg, hex(PAPER), 0.5), 0.13);
      [[0.2, -0.1], [0.8, 0.1]].forEach(([x, k]) => { g.beginPath(); g.moveTo(w * x - 8, 0); g.lineTo(w * x + 8, 0); g.lineTo(w * (x + k + 0.42), h * 0.9); g.lineTo(w * (x + k - 0.42), h * 0.9); g.fill(); });
      // fence
      g.strokeStyle = css(mid, 0.75); g.lineWidth = 1.2; g.beginPath();
      for (let x = -rail; x < w + rail; x += 19) { g.moveTo(x, 0); g.lineTo(x + rail, rail); g.moveTo(x, rail); g.lineTo(x + rail, 0); }
      g.stroke();
      if (this.venue === 'rbc') { // foundry roof: a truss and hanging lamps
        g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 6); g.lineTo(w, 6); g.moveTo(0, 34); g.lineTo(w, 34); for (let x = 0; x < w; x += 34) { g.moveTo(x, 34); g.lineTo(x + 17, 6); g.lineTo(x + 34, 34); } g.stroke();
        [0.27, 0.73].forEach((x) => { const X = w * x; g.fillStyle = INK; g.fillRect(X - 1.5, 34, 3, 16); g.beginPath(); g.moveTo(X - 7, 50); g.lineTo(X + 7, 50); g.lineTo(X + 20, 66); g.lineTo(X - 20, 66); g.fill(); g.fillStyle = '#ffe9a6'; g.fillRect(X - 18, 66, 36, 4); });
      }
    }

    shadow(g, a) {
      const K = a.sk, xs = [K.hd, K.hp, K.lf, K.rf, K.nk].map((p) => a.x + p[0] * a.fc), lo = Math.min(...xs) - 5, hi = Math.max(...xs) + 6, [x] = this.toScreen((lo + hi) / 2, 0), s = this.s * this.zoom, high = Math.min(1, Math.max(0, -Math.max(K.lf[1], K.rf[1], K.hp[1]) - 4) / 60);
      g.fillStyle = css(mix(this.bg, hex(INK), 0.5), 0.55 - high * 0.25); g.beginPath(); g.ellipse(x, this.floor + 2, ((hi - lo) / 2) * s, 5 * s, 0, 0, 7); g.fill();
    }

    burst(g, b) {
      const e = 1 - (1 - b.t) ** 3, R = b.r * (0.5 + e) * (this.s / 2 + 0.2), a = 1 - b.t; [b.x, b.y] = this.toScreen(b.wx, b.wy);
      const star = (r1, r2, col) => {
        g.fillStyle = col; g.beginPath();
        for (let i = 0; i < b.n * 2; i++) { const an = (i / b.n) * Math.PI + b.n, r = i % 2 ? r2 : r1 * (1 + ((i * 7) % 5) / 9); g.lineTo(b.x + Math.cos(an) * r, b.y + Math.sin(an) * r); }
        g.closePath(); g.fill();
      };
      star(R * 1.25, R * 0.62, css(hex(INK), a)); star(R, R * 0.45, css(hex(PAPER), a));
    }

    /* The outer ring shrinks onto a band whose thickness IS your timing window. */
    ringRadius(r, t) {
      const x = t / r.ms;
      return 27 + 78 * (1 - (r.accelerate ? Math.pow(Math.max(0, x), 1.8) : x));
    }

    drawRing(g) {
      const r = this.ring, own = r.own, [bx, by] = this.joint(own ? 0 : 1, r.joint);
      const wob = r.wobble ? Math.sin(this.t * 13) * 9 : 0;
      const x = clamp(bx + wob, 60, this.w - 60), y = clamp(by + (r.wobble ? Math.cos(this.t * 11) * 6 : 0), 64, this.h - 64);
      const band = (win, col) => {
        const o = this.ringRadius(r, r.ms - win), i = Math.max(4, this.ringRadius(r, r.ms + win));
        g.fillStyle = col; g.beginPath(); g.arc(x, y, o, 0, 7); g.arc(x, y, i, 0, 7, true); g.fill();
      };
      g.fillStyle = css(hex(INK), 0.55); g.beginPath(); g.arc(x, y, 112, 0, 7); g.fill();
      band(r.window, css(hex(PAPER), 0.5)); band(r.window * 0.28, PAPER);
      const R = Math.max(2, this.ringRadius(r, r.t));
      if (r.done) { g.strokeStyle = r.done.q >= 0.5 ? '#ffd447' : '#ff6a5c'; g.lineWidth = 8; } else { g.strokeStyle = '#ffd447'; g.lineWidth = 5; }
      g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke();
      if (r.done) {
        const word = { perfect: 'Perfect', good: 'Good', early: 'Early', late: 'Late' }[r.done.label];
        g.font = '800 34px "Sofia Sans Extra Condensed","Avenir Next Condensed","Roboto Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText(word, x, y); g.fillStyle = r.done.q >= 0.5 ? '#ffd447' : '#ff8a7d'; g.fillText(word, x, y);
      }
    }
  }

  PMC.Stage = Stage;
})(typeof window !== 'undefined' ? window : globalThis);
