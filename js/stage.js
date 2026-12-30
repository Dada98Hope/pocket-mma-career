/* Draws the arena, the two fighters and the timing ring on a canvas.
   Poses are joint positions for a fighter facing right, feet at y = 0, ~100 tall. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp } = PMC;
  const PAPER = '#fbf6ea', INK = '#1b1418', BLUE = '#2246c9';
  const GROUND = { range: '#f3b72c', pocket: '#ee7b2b', clinch: '#d94b45', ground: '#2c8b80' };

  // head, neck, hip, lead elbow/hand, rear elbow/hand, lead knee/foot, rear knee/foot
  const J = ['hd', 'nk', 'hp', 'le', 'lh', 're', 'rh', 'lk', 'lf', 'rk', 'rf'];
  const P = (s) => { const n = s.trim().split(/\s+/).map((x) => x.split(',').map(Number)); return Object.fromEntries(J.map((k, i) => [k, n[i]])); };
  const POSES = {
    stance: P('9,-91 4,-79 -3,-48 15,-64 26,-79 1,-60 15,-77 12,-27 17,0 -12,-26 -23,0'),
    twitch: P('10,-89 5,-77 -3,-46 17,-64 29,-76 2,-59 16,-74 14,-26 18,0 -13,-25 -23,0'),
    strike_head: P('19,-88 13,-77 3,-48 8,-62 16,-78 32,-76 57,-86 21,-26 23,0 -9,-24 -24,0'),
    strike_body: P('20,-78 13,-68 1,-43 10,-56 21,-72 32,-60 53,-57 23,-23 25,0 -10,-22 -26,0'),
    strike_legs: P('-6,-90 -4,-78 2,-49 8,-66 14,-80 -14,-64 -24,-54 25,-38 52,-23 -4,-25 -6,0'),
    shoot: P('30,-55 21,-52 -4,-38 34,-42 52,-33 28,-38 47,-24 19,-20 14,0 -16,-9 -36,0'),
    slip: P('-7,-76 -7,-65 -8,-42 8,-60 13,-75 -2,-54 7,-70 9,-24 17,0 -20,-23 -27,0'),
    sprawl: P('16,-46 6,-43 -26,-31 20,-28 31,-12 12,-24 24,-6 -34,-13 -52,0 -40,-14 -60,0'),
    feint: P('15,-86 9,-75 1,-46 23,-68 40,-78 4,-58 18,-75 18,-25 23,0 -10,-25 -21,0'),
    tell_strike: P('4,-88 0,-77 -5,-47 14,-64 24,-80 -17,-68 -9,-82 12,-26 18,0 -15,-24 -24,0'),
    tell_shoot: P('16,-74 9,-64 -7,-38 21,-49 32,-54 11,-46 24,-50 15,-23 19,0 -17,-17 -29,0'),
    tell_slip: P('-6,-88 -6,-76 -9,-46 7,-66 14,-84 -4,-62 6,-82 10,-26 19,0 -18,-24 -24,0'),
    tell_sprawl: P('10,-79 3,-68 -14,-42 17,-49 28,-46 8,-46 20,-40 7,-23 11,0 -24,-23 -33,0'),
    hurt_head: P('-14,-89 -7,-78 -4,-48 4,-60 14,-60 -14,-58 -10,-44 10,-26 16,0 -14,-25 -26,0'),
    hurt_body: P('11,-69 1,-66 -11,-43 11,-52 6,-43 3,-48 9,-40 8,-23 13,0 -18,-22 -27,0'),
    hurt_legs: P('8,-83 2,-72 -4,-41 14,-58 24,-68 -4,-54 9,-64 10,-14 13,0 -14,-23 -24,0'),
    clinch: P('13,-85 5,-77 -8,-47 18,-72 29,-83 13,-63 25,-67 6,-26 7,0 -18,-24 -27,0'),
    clinch_hit: P('9,-86 1,-77 -8,-49 16,-72 28,-83 10,-63 23,-68 20,-52 9,-30 -14,-25 -17,0'),
    clinch_tell: P('9,-80 2,-71 -13,-44 18,-60 29,-62 11,-54 24,-52 3,-24 7,0 -23,-21 -32,0'),
    top: P('20,-45 11,-43 -14,-27 20,-28 31,-15 17,-27 23,-11 2,-7 -14,-1 -8,-6 -30,-1'),
    top_up: P('4,-65 -1,-54 -14,-27 14,-50 26,-46 -13,-60 -1,-74 4,-8 -13,-1 -7,-6 -29,-1'),
    top_hit: P('17,-49 9,-45 -13,-28 20,-32 28,-20 23,-38 34,-15 4,-8 -13,-1 -7,-6 -29,-1'),
    bottom: P('-43,-9 -32,-8 0,-8 -24,-23 -14,-33 -27,-21 -21,-34 18,-32 30,-14 13,-28 21,-3'),
    bottom_hit: P('-40,-15 -30,-12 2,-9 -19,-26 -2,-39 -24,-24 -13,-37 19,-35 32,-20 14,-29 23,-4'),
    bottom_tell: P('-41,-12 -31,-10 3,-15 -22,-25 -10,-29 -25,-23 -17,-29 17,-39 9,-22 15,-33 30,-27'),
    down: P('-46,-6 -34,-7 -2,-7 -27,-5 -15,-3 -38,-12 -27,-18 17,-13 34,-4 18,-6 38,-3'),
    win: P('2,-95 0,-82 -1,-49 13,-94 18,-114 -13,-94 -17,-114 9,-25 13,0 -9,-25 -14,0'),
    beat: P('5,-84 0,-75 -3,-47 9,-60 9,-44 -8,-60 -8,-43 8,-25 12,0 -9,-25 -14,0'),
  };

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, a) => `rgba(${c.map(Math.round).join(',')},${a === undefined ? 1 : a})`;

  class Stage {
    constructor(canvas) {
      this.c = canvas; this.g = canvas.getContext('2d');
      this.t = 0; this.bg = hex(GROUND.range); this.bgTo = this.bg; this.word = '';
      this.shake = 0; this.bursts = []; this.ring = null; this.flash = 0; this.zoom = 1; this.zoomTo = 1;
      this.calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.crowd = Array.from({ length: 46 }, (_, i) => ({ x: i / 45, r: 0.8 + ((i * 37) % 10) / 22, y: ((i * 53) % 10) / 10, s: ((i * 29) % 13) / 2 }));
      this.actors = [0, 1].map((i) => ({ i, face: i ? -1 : 1, x: i ? 40 : -40, tx: i ? 40 : -40, p: JSON.parse(JSON.stringify(POSES.stance)), pose: 'stance', k: 11,
        tone: '#bd8458', hair: 'short', shorts: i ? BLUE : PAPER, stam: 100, hurt: { head: 0, body: 0, legs: 0 }, rocked: 0, z: i }));
      this.resize();
    }

    look(i, def) { Object.assign(this.actors[i], { tone: def.tone || '#bd8458', hair: def.hair || 'short', hairCol: def.hairCol || '#0f0a0d' }); }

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

    /* Put both fighters where the fight says they are. */
    place(pos, ctrl, dom, word) {
      this.pos = pos; this.ctrl = ctrl;
      this.bgTo = hex(GROUND[pos]); this.word = word || '';
      const [a, b] = this.actors;
      if (pos === 'ground') {
        const top = this.actors[ctrl], bot = this.actors[1 - ctrl], away = -top.face;
        bot.tx = -away * 10; top.tx = bot.tx + away * [31, 18, 4][dom];
        top.z = 2; bot.z = 1;
        this.pose(ctrl, 'top'); this.pose(1 - ctrl, 'bottom');
      } else {
        const gap = { range: 88, pocket: 62, clinch: 33 }[pos];
        const lean = pos === 'clinch' && ctrl !== null ? (ctrl ? -14 : 14) : 0;
        a.tx = -gap / 2 + lean; b.tx = gap / 2 + lean; a.z = 1; b.z = 0;
        const p = pos === 'clinch' ? 'clinch' : 'stance';
        this.pose(0, p); this.pose(1, p);
      }
    }

    pose(i, name, k) { const a = this.actors[i]; a.pose = POSES[name] ? name : 'stance'; a.k = k || 11; }

    /* Map an intent to the right pose for where the fight is. */
    act(i, intent, target) {
      const a = this.actors[i];
      if (this.pos === 'ground') {
        const role = this.ctrl === i ? 'top' : 'bottom';
        this.pose(i, { strike: role + '_hit', shoot: role === 'top' ? 'top' : 'bottom_tell', slip: role, sprawl: role, feint: role === 'top' ? 'top_up' : 'bottom_tell' }[intent], 26);
      } else if (this.pos === 'clinch') this.pose(i, { strike: 'clinch_hit', shoot: 'clinch_tell', feint: 'clinch_tell' }[intent] || 'clinch', 24);
      else {
        this.pose(i, intent === 'strike' ? 'strike_' + target : intent, 26);
        if (intent === 'strike' || intent === 'shoot') a.x += a.face * 5;
      }
    }

    tell(i, look) {
      if (!look) return this.pose(i, this.pos === 'ground' ? (this.ctrl === i ? 'top' : 'bottom') : this.pos === 'clinch' ? 'clinch' : 'twitch', 9);
      if (this.pos === 'ground') return this.pose(i, this.ctrl === i ? (look === 'strike' ? 'top_up' : 'top') : look === 'shoot' || look === 'strike' ? 'bottom_tell' : 'bottom', 9);
      if (this.pos === 'clinch') return this.pose(i, look === 'shoot' || look === 'sprawl' ? 'clinch_tell' : 'clinch', 9);
      this.pose(i, 'tell_' + look, 10);
    }

    hurt(i, target, power) {
      if (this.pos !== 'ground' && this.pos !== 'clinch') this.pose(i, 'hurt_' + target, 30);
      const a = this.actors[i];
      if (this.pos !== 'ground') a.x -= a.face * power * 0.35;
      const at = this.joint(i, { head: 'hd', body: 'hp', legs: 'lk' }[target]);
      this.bursts.push({ x: at[0], y: at[1] - (target === 'body' ? 12 * this.s : 0), t: 0, r: 12 + power * 1.7, n: 9 + Math.round(power / 3) });
      if (!this.calm) this.shake = Math.min(16, power * 0.8);
      if (power > 12) this.flash = 1;
    }

    joint(i, name) {
      const a = this.actors[i], j = a.p[name];
      return [this.w / 2 + (a.x + j[0] * a.face) * this.s, this.floor + j[1] * this.s];
    }

    update(dt) {
      this.t += dt;
      this.bg = mix(this.bg, this.bgTo, 1 - Math.exp(-7 * dt));
      this.zoom += (this.zoomTo - this.zoom) * (1 - Math.exp(-6 * dt));
      this.shake *= Math.exp(-9 * dt); this.flash *= Math.exp(-7 * dt);
      this.bursts.forEach((b) => (b.t += dt * 3.4)); this.bursts = this.bursts.filter((b) => b.t < 1);
      for (const a of this.actors) {
        a.x += (a.tx - a.x) * (1 - Math.exp(-9 * dt));
        const to = POSES[a.pose], m = 1 - Math.exp(-a.k * dt);
        const up = !/^(bottom|down|top)/.test(a.pose), tired = 1 - a.stam / 100;
        const bob = this.calm ? 0 : Math.sin(this.t * (5.4 - tired * 2.4) + a.i * 2) * (1 + tired * 1.6);
        const sway = a.rocked && up ? Math.sin(this.t * 7) * 4 : 0;
        for (const k of J) {
          let [x, y] = to[k];
          if (k !== 'lf' && k !== 'rf') y += bob * (k === 'hp' || k === 'lk' || k === 'rk' ? 0.4 : 1) * (up ? 1 : 0.5);
          if (a.pose === 'stance' && (k === 'lh' || k === 'rh' || k === 'le' || k === 're')) y += tired * 15; // hands drop
          if (k === 'hd' || k === 'nk') x += sway;
          a.p[k][0] += (x - a.p[k][0]) * m; a.p[k][1] += (y - a.p[k][1]) * m;
        }
      }
    }

    draw() {
      if (!this.w) return;
      const g = this.g, { w, h } = this, sh = this.shake;
      g.setTransform(this.d, 0, 0, this.d, 0, 0);
      this.arena(g, w, h);
      g.save();
      g.translate(w / 2 + (sh > 0.3 ? Math.sin(this.t * 90) * sh * 0.5 : 0), this.floor + (sh > 0.3 ? Math.cos(this.t * 77) * sh * 0.4 : 0));
      g.scale(this.zoom, this.zoom); g.translate(-w / 2, -this.floor);
      const order = (this.solo ? [this.actors[0]] : [...this.actors]).sort((a, b) => a.z - b.z);
      order.forEach((a) => this.shadow(g, a));
      order.forEach((a) => this.fighter(g, a));
      this.bursts.forEach((b) => this.burst(g, b));
      g.restore();
      if (this.flash > 0.05) { g.fillStyle = css(hex(PAPER), this.flash * 0.45); g.fillRect(0, 0, w, h); }
      if (this.ring) this.drawRing(g);
    }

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
      const flat = /^(bottom|down|top)/.test(a.pose), x = this.w / 2 + (a.x + (a.pose === 'down' || a.pose.startsWith('bottom') ? -6 * a.face : -3 * a.face)) * this.s;
      g.fillStyle = css(mix(this.bg, hex(INK), 0.5), 0.55); g.beginPath();
      g.ellipse(x, this.floor + 2, (flat ? 44 : 31) * this.s, 5 * this.s, 0, 0, 7); g.fill();
    }

    fighter(g, a) {
      const s = this.s, ox = this.w / 2 + a.x * s, oy = this.floor;
      const q = (k) => [ox + a.p[k][0] * a.face * s, oy + a.p[k][1] * s];
      const base = hex(a.tone), red = [196, 38, 44];
      const skin = (part, far) => mix(mix(base, red, clamp(a.hurt[part] / 100, 0, 1) * 0.75), hex(INK), far ? 0.24 : 0);
      const limb = (A, B, r1, r2, col, halo) => {
        r1 *= s; r2 *= s; if (halo) { r1 += halo; r2 += halo; }
        const an = Math.atan2(B[1] - A[1], B[0] - A[0]);
        g.fillStyle = col; g.beginPath(); g.arc(A[0], A[1], r1, an + Math.PI / 2, an - Math.PI / 2); g.arc(B[0], B[1], r2, an - Math.PI / 2, an + Math.PI / 2); g.closePath(); g.fill();
      };
      const lit = (A, B, r1, r2, c, halo) => {
        limb(A, B, r1, r2, css(c), halo);
        if (!halo) limb([A[0] - r1 * s * 0.25, A[1] - r1 * s * 0.28], [B[0] - r2 * s * 0.25, B[1] - r2 * s * 0.28], r1 * 0.5, r2 * 0.5, css(mix(c, hex(PAPER), 0.22)));
      };
      const [hd, nk, hp, le, lh, re, rh, lk, lf, rk, rf] = J.map(q);
      const at = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
      const sh = at(nk, hp, 0.12), shorts = hex(a.shorts), trim = mix(shorts, hex(INK), 0.28);
      const halo = INK;
      const glove = a.i ? BLUE : '#e23a34';
      const parts = (o) => {
        const c = (x) => (o ? hex('#000000') : x), L = o ? (A, B, r1, r2) => limb(A, B, r1, r2, halo, 2.4) : (A, B, r1, r2, x) => lit(A, B, r1, r2, x);
        // far side
        L(sh, le, 5, 4, c(skin('body', 1))); L(le, lh, 4, 3.2, c(skin('body', 1))); L(lh, lh, 5.4, 5.4, c(hex(glove)));
        L(hp, lk, 8, 5.6, c(skin('legs', 1))); L(lk, lf, 5.4, 3.4, c(skin('legs', 1))); L(lf, [lf[0] + 6 * a.face * s, lf[1] - 1], 3.2, 2.6, c(skin('legs', 1)));
        L(hp, at(hp, lk, 0.66), 9, 8.2, c(trim));
        // trunk
        L(sh, hp, 11, 8.4, c(skin('body'))); L(nk, hd, 4.6, 4.4, c(skin('head', 1)));
        // near side
        L(hp, rk, 8.6, 6, c(skin('legs'))); L(rk, rf, 5.8, 3.6, c(skin('legs'))); L(rf, [rf[0] + 6.5 * a.face * s, rf[1] - 1], 3.4, 2.8, c(skin('legs')));
        L(at(hp, sh, 0.1), at(hp, rk, 0.68), 9.6, 9, c(shorts));
        L(hd, at(hd, nk, 0.18), 8.2, 7.4, c(skin('head')));
        L(sh, re, 5.8, 4.4, c(skin('body'))); L(re, rh, 4.4, 3.6, c(skin('body'))); L(rh, rh, 6, 6, c(hex(glove)));
      };
      parts(true); parts(false);
      this.hair(g, a, hd, nk, s);
    }

    hair(g, a, hd, nk, s) {
      const up = Math.atan2(hd[1] - nk[1], hd[0] - nk[0]), f = a.face;
      g.save(); g.translate(hd[0], hd[1]); g.rotate(up + Math.PI / 2); g.scale(s, s); g.fillStyle = a.hairCol || '#0f0a0d';
      const cap = () => { g.beginPath(); g.arc(0, 0, 8.7, Math.PI * (f > 0 ? 0.95 : 1.18), Math.PI * (f > 0 ? 1.82 : 2.05)); g.closePath(); g.fill(); };
      if (a.hair === 'mohawk') { g.beginPath(); g.ellipse(-1 * f, -9, 6.5, 3.6, 0, 0, 7); g.fill(); }
      else if (a.hair !== 'bald') cap();
      if (a.hair === 'beard') { g.beginPath(); g.ellipse(3.4 * f, 5.6, 5, 4.8, 0, 0, 7); g.fill(); }
      if (a.hair === 'bun') { g.beginPath(); g.arc(-5.5 * f, -8.4, 3.7, 0, 7); g.fill(); }
      g.strokeStyle = '#1b1418'; g.lineCap = 'round'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(3.2 * f, -2.9); g.lineTo(6.8 * f, a.rocked ? -3.4 : -1.9); g.stroke(); // brow
      g.lineWidth = a.rocked ? 1 : 1.9; g.beginPath(); g.moveTo(5 * f, 0.1); g.lineTo((a.rocked ? 6.6 : 5.4) * f, 0.3); g.stroke(); // eye
      if (a.hair !== 'beard') { g.lineWidth = 1.2; g.beginPath(); g.moveTo(4.2 * f, 4.6); g.lineTo(6.8 * f, 4.2); g.stroke(); }
      g.restore();
    }

    burst(g, b) {
      const e = 1 - (1 - b.t) ** 3, R = b.r * (0.5 + e) * (this.s / 2 + 0.2), a = 1 - b.t;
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
