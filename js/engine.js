/* The fight itself: pure rules, no DOM. Fighter 0 is the player, 1 the opponent.
   Everything here treats both fighters identically. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  PMC.clamp = clamp;

  PMC.makeRng = function (seed) {
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next, state: () => s,
      range: (a, b) => a + (b - a) * next(),
      gauss: () => Math.sqrt(-2 * Math.log(next() + 1e-9)) * Math.cos(6.28318 * next()),
      pick: (list) => list[Math.floor(next() * list.length)],
      weighted: (obj) => {
        const keys = Object.keys(obj);
        let r = next() * keys.reduce((n, k) => n + Math.max(0, obj[k]), 0);
        for (const k of keys) { r -= Math.max(0, obj[k]); if (r <= 0) return k; }
        return keys[keys.length - 1];
      },
    };
  };

  PMC.advantage = (a, b) => (PMC.BEATS[a].includes(b) ? 1 : PMC.BEATS[b].includes(a) ? -1 : 0);

  // Freezing (running out of time to choose) never beats anything and loses to any action.
  PMC.matchup = (a, b) => {
    const acts = (m) => ['strike', 'shoot', 'feint'].includes(m.intent);
    if (a.froze) return acts(b) ? -1 : 0;
    if (b.froze) return acts(a) ? 1 : 0;
    return PMC.advantage(a.intent, b.intent);
  };

  const COST = { strike: 4.6, shoot: 7.8, slip: 3.2, sprawl: 3.8, feint: 2.6 };
  const POS_DMG = { range: 0.92, pocket: 1.15, clinch: 0.92, top: 1.08, bottom: 0.45 };
  const PLAIN = {}; // a man with no style of his own
  const RING_MS = { strike: 860, shoot: 980, slip: 760, sprawl: 840, feint: 1040 };

  class Fight {
    /* rules: rounds, seconds, noElbows, small (cage), sting (damage),
       ref (exchanges without contact before he separates you), rest (recovery between rounds),
       slam (throws hurt and score), strict (clean work scores, control does not, stalling costs points),
       subs (extra danger of submissions), home (0 or 1: who the crowd and the judges lean towards),
       first (length of round one), knees (legal to a man on the ground), whole (judges pick a winner of the whole fight),
       thai (leg kicks and the clinch hurt more, and the clinch is left alone longer),
       extra (level after the last round means one more), open (the judges' scores are read out after every round).
       carry: damage brought in from an earlier fight. */
    constructor({ a, b, seed, rules, carry, stam, plain, perks }) {
      this.plain = !!plain; // a fight started before styles had rules of their own must play out the way it began
      this.perks = perks || [PMC.PERKS[a.kind], PMC.PERKS[b.kind]];
      this.rng = PMC.makeRng(seed || 1);
      this.rules = { rounds: 3, seconds: 300, noElbows: false, small: false, sting: 1, ref: 3, rest: 1, slam: false, strict: false, home: null, first: 0, knees: false, whole: false, thai: 0, extra: false, open: false, ...rules };
      this.maxRounds = this.rules.rounds;
      this.f = [this.fresh(a, 0), this.fresh(b, 1)];
      (carry || []).forEach((c, i) => c && Object.assign(this.f[i], c));
      (stam || []).forEach((n, i) => n && this.drain(i, 100 - n)); // short notice: you arrive undercooked
      this.round = 0;
      this.cards = []; // one entry per round: [[10,9],[10,9],[9,10]]
      this.roundScores = [];
      this.result = null;
      this.startRound();
    }

    fresh(def, i) {
      return {
        def, perk: (!this.plain && this.perks[i]) || PLAIN, stam: 100, head: 0, body: 0, legs: 0, rocked: 0, posture: false, plan: null, readBonus: 0, score: 0, idle: 0, warned: false, points: 0,
        stats: { thrown: 0, landed: 0, td: 0, tdTry: 0, kd: 0, subs: 0, cards: 0, control: 0, dmg: 0, timed: 0, perfect: 0, reads: 0, exchanges: 0 },
      };
    }

    /* How long the current round is. */
    get len() { return (this.round === 1 && this.rules.first) || this.rules.seconds; }

    startRound() {
      this.round++;
      this.clock = this.len;
      this.pos = this.rules.small ? 'pocket' : 'range'; // range | pocket | clinch | ground
      this.ctrl = null; // who holds the clinch / is on top
      this.dom = 0; // 0 guard, 1 side control, 2 mount
      this.stall = 0;
      this.f.forEach((x) => { x.score = 0; x.rocked = 0; x.posture = false; });
    }

    /* Position as seen by fighter i. */
    view(i) {
      return this.pos === 'ground' ? (this.ctrl === i ? 'top' : 'bottom') : this.pos;
    }

    maxStam(i) { return 100 - this.f[i].body * 0.45; }

    drain(i, n) { this.f[i].stam = clamp(this.f[i].stam - n, 0, this.maxStam(i)); }

    targets() { return this.pos === 'ground' ? ['head', 'body'] : ['head', 'body', 'legs']; }

    /* How good fighter i is at an intent right now, 0..1. */
    skill(i, intent) {
      const f = this.f[i], d = f.def, ground = this.pos === 'ground';
      const legs = 1 - f.legs / 260;
      let s;
      if (ground) {
        s = {
          strike: d.strike * 0.4 + d.grapple * 0.25 + d.wrestle * 0.35,
          shoot: d.grapple * 0.7 + d.wrestle * 0.3,
          slip: d.grapple * 0.5 + d.iq * 0.25 + d.wrestle * 0.25,
          sprawl: d.wrestle * 0.55 + d.grapple * 0.45,
          feint: d.iq * 0.4 + d.grapple * 0.6,
        }[intent];
      } else {
        s = {
          strike: d.strike * 0.65 + d.speed * 0.35 * legs,
          shoot: (d.wrestle * 0.8 + d.speed * 0.2) * legs,
          slip: d.speed * 0.45 * legs + d.iq * 0.25 + d.strike * 0.3,
          sprawl: (d.wrestle * 0.7 + d.speed * 0.3) * (0.5 + legs / 2),
          feint: d.iq * 0.55 + d.speed * 0.45,
        }[intent];
      }
      const P = f.perk, own = ground ? (P.mat || 0) + (this.ctrl !== i ? P.back || 0 : 0) : (P.edge && P.edge[intent]) || 0;
      return (s / 100 + ((d.edge && d.edge[intent]) || 0) + own) * (0.62 + 0.38 * (f.stam / 100)) * (f.rocked ? 0.85 : 1);
    }

    /* Timing ring. Tired, hurt or loaded-up fighters get a smaller window. */
    ringSpec(i, move) {
      const f = this.f[i];
      const window = 74 * (0.72 + 0.55 * this.skill(i, move.intent)) * (0.7 + 0.3 * (f.stam / 100)) *
        (move.commit ? 0.74 : 1) * (f.rocked ? 0.72 : 1);
      return { ms: RING_MS[move.intent] * this.rng.range(0.86, 1.18), window, wobble: f.rocked > 0, accelerate: !!move.commit };
    }

    finishRingSpec(i, step) {
      return { ms: 640 - step * 70, window: 63 * (0.7 + 0.3 * (this.f[i].stam / 100)), wobble: false, accelerate: false };
    }

    static grade(errorMs, window) {
      const e = Math.abs(errorMs);
      if (e <= window * 0.28) return { q: 1, label: 'perfect' };
      if (e <= window) return { q: 0.86 - 0.38 * ((e - window * 0.28) / (window * 0.72)), label: 'good' };
      const side = errorMs < 0 ? 'early' : 'late';
      if (e <= window * 2) return { q: 0.42 - 0.34 * ((e - window) / window), label: side };
      return { q: 0, label: side };
    }

    cpuTiming(i, commit) {
      const f = this.f[i];
      const mean = (f.def.timing || 0.55) + (f.stam / 100 - 0.75) * 0.25 - (f.rocked ? 0.15 : 0) - (commit ? 0.07 : 0);
      return clamp(mean + this.rng.gauss() * 0.2, 0, 1);
    }

    /* How well fighter i can see the other's tell: clear | half | none.
       A feint always looks like an attack; a sharp eye sometimes sees through it. */
    readTell(i, move) {
      const f = this.f[i], o = this.f[1 - i], r = this.rng;
      const clear = clamp(0.23 + (f.def.iq - o.def.iq) / 170 + f.readBonus + (f.perk.read || 0) + (f.plan === 'read' ? 0.15 : 0) +
        (this.round - 1) * 0.04 - (f.rocked ? 0.2 : 0) - (1 - f.stam / 100) * 0.18, 0.06, 0.75);
      const roll = r.next();
      f.readBonus = 0;
      const looks = move.intent === 'feint' ? move.tell : move.intent;
      if (roll < clear) {
        const seen = move.intent === 'feint' && r.next() < (f.def.iq - 35) / 120;
        return { clarity: 'clear', signs: [seen ? 'feint' : looks], looks };
      }
      if (roll < clear + 0.45) {
        const decoys = ['strike', 'shoot', 'slip', 'sprawl'].filter((k) => k !== looks);
        const signs = [looks, r.pick(decoys)];
        if (r.next() < 0.5) signs.reverse();
        return { clarity: 'half', signs, looks };
      }
      return { clarity: 'none', signs: [], looks };
    }

    tick(sec) {
      const used = Math.min(this.clock, sec);
      this.clock -= used;
      if (this.ctrl !== null) {
        this.f[this.ctrl].stats.control += used;
        this.f[this.ctrl].score += used * (this.rules.strict ? 0.012 : this.rules.whole ? 0.02 : 0.035);
      }
    }

    spend(i, move) {
      const f = this.f[i];
      let c = COST[move.intent] * (move.commit ? 1.55 : 1) * (1.45 - f.def.cardio / 125) * (f.plan === 'fire' ? 1.12 : 1);
      if (f.perk.burn) c += f.perk.burn;
      if (this.view(i) === 'bottom') c += 1.6;
      this.drain(i, c - 1.4);
    }

    /* Damage. Returns the hit, and flags knockdowns on `out`. */
    hit(out, by, target, mult, move) {
      const a = this.f[by], v = this.f[1 - by], r = this.rng;
      const knee = this.rules.knees && this.view(by) === 'top', thai = this.rules.thai && (this.pos === 'clinch' || target === 'legs');
      const base = { head: 9.2, body: 8.4, legs: 8.4 }[target] * (knee ? 1.18 : thai ? this.rules.thai : this.rules.noElbows && target === 'head' && this.ctrl !== null ? 0.78 : 1) * this.rules.sting;
      let d = base * POS_DMG[this.view(by)] * mult * (0.55 + 0.9 * (a.def.power / 100)) * (move.commit ? 1.38 : 1) *
        (0.68 + 0.52 * move.q) * (0.55 + 0.45 * (a.stam / 100)) * r.range(0.86, 1.14) * (a.plan === 'fire' ? 1.14 : 1);
      const P = a.perk, feet = this.pos !== 'ground';
      d *= ((P.hit && P.hit[target]) || 1) * (feet ? (P.stand || 1) * (v.perk.take || 1) * (move.intent === 'slip' ? P.counter || 1 : 1) : 1) * (P.prey ? clamp(Math.pow(69 / v.def.chin, P.prey), 0.7, 1.4) : 1);
      if (a.posture && this.view(by) === 'top') { d *= 1.3; a.posture = false; }
      v[target] = clamp(v[target] + d, 0, 100);
      a.stats.landed++; a.stats.dmg += d; a.score += d;
      const h = { by, target, dmg: d, rocked: false, down: false };
      if (target === 'head') {
        const stun = d * (1 + v.head / 95) * (1.35 - 0.75 * (v.def.chin / 100)) * r.range(0.72, 1.3) * (v.rocked ? 1.25 : 1) * (P.stun || 1);
        if (stun > 18.5 || v.head >= 100) h.down = true;
        else if (stun > 12.8) { h.rocked = true; v.rocked = 3; }
      } else if (target === 'body') {
        this.drain(1 - by, d * 0.75);
        if (v.body > 60 && d > 10.5 && r.next() < 0.45) h.down = true;
      } else if (v.legs >= 100) h.down = true;
      if (h.down) {
        a.stats.kd++; a.score += 14; v.rocked = 3;
        out.finish = { attacker: by, kind: 'tko', target };
      }
      out.hits.push(h);
      return h;
    }

    goGround(top, dom) { this.pos = 'ground'; this.ctrl = top; this.dom = clamp(dom, 0, 2); this.stall = 0; }
    goClinch(who) { this.pos = 'clinch'; this.ctrl = who; this.stall = 0; }
    goFeet(pos) { this.pos = pos; this.ctrl = null; this.dom = 0; this.stall = 0; }

    /* One exchange. m = {intent, target, commit, q}. */
    resolve(m0, m1) {
      const m = [m0, m1], r = this.rng;
      const out = { moves: m, from: this.pos, viewFrom: [this.view(0), this.view(1)], domFrom: this.dom, ctrlFrom: this.ctrl,
        winner: null, tier: 'none', kind: 'stall', hits: [], follow: null, finish: null, upset: false, note: null };
      const wasRocked = this.f.map((x) => x.rocked);

      m.forEach((mv, i) => {
        const s = this.f[i].stats;
        s.exchanges++; s.timed++; if (mv.q === 1) s.perfect++;
        if (mv.intent === 'strike') s.thrown++;
        if (mv.intent === 'shoot' && this.pos !== 'ground') s.tdTry++;
        if (PMC.matchup(mv, m[1 - i]) > 0) s.reads++;
      });

      const adv = PMC.matchup(m0, m1);
      let margin = adv * 0.58 + (m0.q - m1.q) * 0.32 + (this.skill(0, m0.intent) - this.skill(1, m1.intent)) * 0.6 + r.range(-0.06, 0.06);
      if (this.ctrl !== null) margin += (this.ctrl === 0 ? 1 : -1) * (this.pos === 'ground' ? 0.07 : 0.05);
      out.margin = margin; out.adv = adv;

      m.forEach((mv, i) => this.spend(i, mv));
      this.tick(r.range(26, 38));
      if (this.pos === 'ground' && this.f[this.ctrl].perk.weigh) this.drain(1 - this.ctrl, this.f[this.ctrl].perk.weigh);

      const w = margin > 0 ? 0 : 1, mag = Math.abs(margin);
      const passive = ['slip', 'sprawl', 'feint'];
      if (m0.intent === 'strike' && m1.intent === 'strike') this.trade(out, m, w, mag);
      else if (adv === 0 && passive.includes(m0.intent) && passive.includes(m1.intent)) out.kind = 'standoff';
      else if (mag < 0.09 || (m[w].froze && adv !== 0)) out.kind = 'miss';
      else {
        out.winner = w;
        out.upset = adv !== 0 && (adv > 0 ? 0 : 1) !== w;
        out.tier = !out.upset && mag >= 0.47 ? 'clean' : 'glance';
        if (out.upset && passive.includes(m[w].intent)) out.kind = 'escape';
        else this.win(out, w, m[w], m[1 - w], mag);
      }

      this.f.forEach((x, i) => {
        x.stats.thrown += out.hits.filter((h) => h.by === i).length && m[i].intent !== 'strike' ? 1 : 0;
        if (wasRocked[i] && x.rocked === wasRocked[i]) x.rocked--;
      });

      // Strict referees: four defensive choices in a row on the feet is a warning, then a point.
      out.cards = [];
      if (this.rules.strict && out.from !== 'ground') m.forEach((mv, i) => {
        const x = this.f[i];
        x.idle = mv.intent === 'slip' || mv.intent === 'sprawl' ? x.idle + 1 : 0;
        if (x.idle >= 4) { x.idle = 0; if (x.warned) x.points++; out.cards.push({ who: i, point: x.warned }); x.warned = true; x.stats.cards++; }
      });

      // The referee gets bored too.
      if (out.hits.length === 0 && out.from === this.pos && this.pos !== 'range') {
        if (++this.stall >= this.rules.ref + (this.rules.thai && this.pos === 'clinch' ? 2 : 0) + (this.pos === 'ground' ? this.f[this.ctrl].perk.hold || 0 : 0) && this.pos !== 'pocket') { out.note = this.pos === 'ground' ? 'standup' : 'break'; this.goFeet('range'); }
      } else this.stall = 0;

      // A small cage has nowhere to hide.
      if (this.rules.small && this.pos === 'range' && !out.finish && r.next() < 0.4) this.pos = 'pocket';

      if (this.clock <= 0) out.follow = null;
      return out;
    }

    trade(out, m, w, mag) {
      out.kind = 'trade';
      const even = mag < 0.16;
      out.winner = even ? null : w;
      out.tier = !even && mag > 0.42 ? 'clean' : 'glance';
      this.hit(out, w, m[w].target, even ? 0.62 : 0.85, m[w]);
      if (!out.finish) this.hit(out, 1 - w, m[1 - w].target, even ? 0.62 : 0.32, m[1 - w]);
      if (this.pos === 'range' && this.rng.next() < 0.35) this.pos = 'pocket';
    }

    win(out, w, mv, lost, mag) {
      const me = this.f[w], them = this.f[1 - w], clean = out.tier === 'clean', view = this.view(w);
      const open = lost.commit ? 1.18 : 1; // loading up leaves you open
      out.kind = mv.intent;

      if (mv.intent === 'shoot') return this.grappleWin(out, w, lost, mag, clean);

      const mult = { strike: clean ? 1 : 0.55, slip: clean ? 1.32 : 0.7, sprawl: clean ? 0.55 : 0.25, feint: clean ? 0.85 : 0.45 }[mv.intent] * open;
      const target = mv.intent === 'sprawl' ? 'head' : mv.target;
      this.hit(out, w, target, mult, mv);
      if (clean && this.rules.strict) me.score += 3;
      if (mv.intent === 'sprawl') this.drain(1 - w, 5);
      if (mv.intent === 'feint') me.readBonus = 0.3;
      if (out.finish) return;

      if (view === 'clinch' && clean) this.ctrl = w;
      if (view === 'bottom' && !clean && mv.intent !== 'strike' && this.dom > 0) this.dom--;
      if (clean && them) out.follow = { who: w, options: this.followOptions(w, mv.intent) };
    }

    grappleWin(out, w, lost, mag, clean) {
      const me = this.f[w], them = this.f[1 - w], view = this.view(w);
      if (lost.intent === 'strike' && view !== 'top') this.hit(out, 1 - w, 'head', 0.22, lost);
      if (out.finish) return;
      if (view === 'range' || view === 'pocket' || view === 'clinch') {
        if (clean || (view === 'clinch' && mag > 0.3) || (lost.intent === 'strike' && them.perk.caught)) {
          me.stats.td++; me.score += 4.5;
          out.kind = 'takedown';
          this.goGround(w, mag > 0.85 ? 1 : 0);
          if (this.rules.slam) { me.score += 3.5; this.hit(out, w, 'body', clean ? 0.6 : 0.35, { commit: false, q: 0.7 }); }
        } else { out.kind = 'tieup'; this.goClinch(w); me.score += 1; }
        return;
      }
      if (view === 'top') {
        me.score += 2.5;
        const could = this.dom >= 1 || me.perk.early;
        if (this.dom < 2) this.dom++;
        out.kind = 'pass';
        if (clean && could) out.follow = { who: w, options: ['sub', 'heavy', 'posture'] };
        return;
      }
      // bottom
      if (clean) {
        out.kind = 'reversal';
        out.follow = { who: w, options: this.dom < 2 ? ['sweep', 'sub', 'standup'] : ['sweep', 'standup'] };
      } else if (this.dom > 0 || them.perk.glue) { this.dom = Math.max(0, this.dom - 1); out.kind = 'reguard'; } else { out.kind = 'scramble'; this.goClinch(null); }
    }

    followOptions(w, intent) {
      const v = this.view(w);
      if (intent === 'sprawl' && (v === 'range' || v === 'pocket')) return ['headlock', 'knee', 'long'];
      return {
        range: ['press', 'long', 'clinch'],
        pocket: ['combo', 'clinch', 'long'],
        clinch: ['combo', 'pin', 'long'],
        top: [this.rules.knees ? 'gknee' : 'combo', 'heavy', 'standup'],
        bottom: intent === 'strike' ? ['standup', 'combo'] : ['standup', 'sweep'],
      }[v];
    }

    /* The winner of a clean exchange decides what happens next. */
    follow(w, key, q) {
      const me = this.f[w], out = { key, hits: [], finish: null };
      this.tick(6);
      if (key === 'combo' || key === 'knee' || key === 'gknee') {
        this.drain(w, 3.2);
        const target = key !== 'combo' ? 'head' : this.rng.weighted({ head: 0.7, body: 0.3 });
        if (q > 0.2) this.hit(out, w, target, (key === 'combo' ? 0.72 : key === 'gknee' ? 0.9 : this.rules.knees ? 1.05 : 0.85) * (0.35 + 0.65 * q), { commit: false, q });
        if (key === 'combo' && this.pos === 'range') this.pos = 'pocket';
      } else if (key === 'press') this.pos = 'pocket';
      else if (key === 'long') { this.goFeet('range'); this.drain(w, -4); }
      else if (key === 'clinch') this.goClinch(w);
      else if (key === 'pin') { this.ctrl = w; this.drain(1 - w, 7); me.score += 2.5; }
      else if (key === 'heavy') { this.drain(1 - w, 7); this.drain(w, -3); me.score += 1.5; this.tick(12); }
      else if (key === 'posture') me.posture = true;
      else if (key === 'standup') this.goFeet('range');
      else if (key === 'sweep') { this.goGround(w, 0); me.score += 4; }
      else if (key === 'headlock') { this.goGround(w, 0); me.score += 3; }
      else if (key === 'sub') { me.stats.subs++; me.score += 4; this.drain(w, 5); out.finish = { attacker: w, kind: 'sub' }; }
      return out;
    }

    /* Three-beat finishing sequence. qa/qd = attacker's and defender's timing. */
    resolveFinish(fin, qa, qd) {
      const a = this.f[fin.attacker], d = this.f[1 - fin.attacker], r = this.rng;
      const avg = (l) => l.reduce((n, x) => n + x, 0) / l.length;
      const edge = 0.45 * (avg(qa) - avg(qd));
      let s;
      if (fin.kind === 'tko') {
        const wear = fin.target === 'legs' ? d.legs : fin.target === 'body' ? d.body : d.head;
        s = edge + (wear - 58) / 135 + (a.def.power - d.def.chin) / 300 + r.range(-0.1, 0.1);
        this.drain(fin.attacker, 9);
      } else {
        s = edge + (a.def.grapple - d.def.grapple) / 170 + (1 - d.stam / 100) * 0.3 + (this.ctrl === fin.attacker ? this.dom * 0.06 : -0.03) - (this.rules.noElbows ? -0.02 : 0.08) + (this.rules.subs || 0) + (a.perk.sub || 0) + r.range(-0.1, 0.1);
        this.drain(fin.attacker, 4); this.drain(1 - fin.attacker, 6);
      }
      if (s > 0.06) {
        const method = fin.kind === 'sub' ? 'Submission' : fin.target === 'head' && avg(qa) > 0.8 && s > 0.35 ? 'KO' : 'TKO';
        this.end(fin.attacker, method, fin);
        return { stopped: true };
      }
      if (fin.kind === 'tko') { this.goGround(fin.attacker, 0); d.rocked = 2; }
      else if (this.ctrl === fin.attacker) this.dom = 0;
      return { stopped: false };
    }

    /* What a fight leaves behind, for medicals, brackets and scouts. */
    after() { return { dmg: this.f.map((x) => ({ head: x.head, body: x.body, legs: x.legs })), stats: this.f.map((x) => ({ ...x.stats, stam: x.stam })) }; }

    end(winner, method, fin) {
      let detail = '';
      if (method === 'Submission') detail = this.rng.pick(this.ctrl === fin.attacker ? ['rear naked choke', 'arm triangle', 'armbar'] : ['triangle choke', 'guillotine', 'armbar']);
      else if (fin) detail = { head: 'punches', body: 'body shot', legs: 'leg kicks' }[fin.target];
      this.result = { winner, method, detail, round: this.round, time: this.len - this.clock };
    }

    endRound() {
      const a = this.f[0].score, b = this.f[1].score, lean = this.rules.home === null ? 0 : this.rules.home ? -4 : 4;
      this.roundScores.push([a, b]);
      this.cards.push([0, 1, 2].map(() => {
        const d = a - b + lean + this.rng.gauss() * (this.rules.strict ? 1.5 : 3.5) * Math.sqrt(this.len / 300);
        const lo = Math.abs(d) > 46 ? 8 : 9;
        return (d >= 0 ? [10, lo] : [lo, 10]).map((n, i) => n - this.f[i].points);
      }));
      this.f.forEach((x) => (x.points = 0));
      if (this.round >= this.maxRounds) this.decide();
    }

    decide() {
      if (this.rules.whole) return this.pick();
      const totals = [0, 1, 2].map((j) => this.cards.reduce((t, c) => [t[0] + c[j][0], t[1] + c[j][1]], [0, 0]));
      const w0 = totals.filter((t) => t[0] > t[1]).length, w1 = totals.filter((t) => t[1] > t[0]).length;
      const winner = w0 >= 2 ? 0 : w1 >= 2 ? 1 : null;
      if (winner === null && this.rules.extra && !this.extra) { this.extra = true; this.maxRounds++; return; }
      const top = Math.max(w0, w1), low = Math.min(w0, w1);
      const method = winner === null ? 'Draw' : top === 3 ? 'Unanimous decision' : low === 1 ? 'Split decision' : 'Majority decision';
      this.result = { winner, method, detail: '', round: this.round, time: this.rules.seconds, totals };
    }

    /* No rounds, no points: three judges each name the man who did more, and the end is fresher in their minds. */
    pick() {
      const d = this.roundScores.reduce((t, s, i) => t + (s[0] - s[1]) * (1 + i * 0.15), 0) + (this.rules.home === null ? 0 : this.rules.home ? -6 : 6) - (this.f[0].points - this.f[1].points) * 8;
      const votes = [0, 1, 2].map(() => (d + this.rng.gauss() * 6 >= 0 ? 0 : 1)), n = votes.filter((v) => v === 0).length;
      this.result = { winner: n > 1 ? 0 : 1, method: n % 3 ? 'Split decision' : 'Unanimous decision', detail: '', round: this.round, time: this.len, votes };
    }

    /* Running totals of the three judges, seen from fighter i. */
    tally(i) { return [0, 1, 2].map((j) => this.cards.reduce((t, c) => [t[0] + c[j][i], t[1] + c[j][1 - i]], [0, 0])); }

    /* What a corner thinks the score is. Corners are optimists and sometimes wrong. */
    cornerScore(i) {
      return this.roundScores.map((s) => {
        const d = s[i] - s[1 - i] + 1.5 + this.rng.gauss() * 4;
        return d > 7 ? 'won' : d < -7 ? 'lost' : 'close';
      });
    }

    rest(plans) {
      this.f.forEach((f, i) => {
        f.plan = plans[i];
        this.drain(i, -(17 + f.def.cardio * 0.16 + (plans[i] === 'breathe' ? 14 : 0)) * this.rules.rest);
        f.head = Math.max(0, f.head - 4);
      });
      this.startRound();
    }
  }

  PMC.Fight = Fight;
})(typeof window !== 'undefined' ? window : globalThis);
