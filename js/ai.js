/* The opponent's brain. It commits to a move BEFORE you pick yours, using only
   what it has seen you do: by position, by what you did last, and by how you
   react to the tells it shows. It never sees your current choice. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const I = PMC.INTENTS;
  const zero = () => ({ strike: 0, shoot: 0, slip: 0, sprawl: 0, feint: 0 });
  const PRIOR = { strike: 0.32, shoot: 0.15, slip: 0.2, sprawl: 0.15, feint: 0.18 };

  class Brain {
    constructor(def, rng) {
      this.def = def; this.rng = rng;
      this.mem = {}; // key -> decayed counts of the rival's intents
      this.total = zero(); // undecayed, for the post-fight report
      this.last = null; // rival's previous intent
      this.lastOut = null;
      this.n = 0;
    }

    /* He has watched your last fights. A sharp mind arrives already expecting your habits. */
    prime(counts) {
      const n = I.reduce((t, k) => t + (counts[k] || 0), 0);
      if (n < 8) return;
      const m = (this.mem.all = zero());
      I.forEach((k) => (m[k] = (counts[k] / n) * 4));
      this.n = 3;
    }

    learn(key, intent) {
      const m = (this.mem[key] = this.mem[key] || zero());
      I.forEach((k) => (m[k] *= 0.9));
      m[intent] += 1;
    }

    /* Called after every exchange. look = the tell this fighter showed. */
    observe(view, look, rivalIntent, out, me) {
      this.learn('all', rivalIntent);
      this.learn('pos:' + view, rivalIntent);
      this.learn('tell:' + look, rivalIntent);
      if (this.last) this.learn('after:' + this.last, rivalIntent);
      this.total[rivalIntent]++;
      this.last = rivalIntent;
      this.n++;
      this.lastOut = { won: out.winner === me, lost: out.winner === 1 - me, kind: out.kind, mine: out.moves[me].intent };
    }

    /* Probability of each rival intent, given where we are and what we show. */
    predict(view, look) {
      const sum = zero();
      let weight = 0;
      const add = (key, w) => {
        const m = this.mem[key];
        if (!m) return;
        const n = I.reduce((t, k) => t + m[k], 0);
        const trust = w * (n / (n + 1.5));
        I.forEach((k) => (sum[k] += trust * (m[k] / n)));
        weight += trust;
      };
      add('all', 0.6); add('pos:' + view, 1); add('tell:' + look, 1.5);
      if (this.last) add('after:' + this.last, 0.8);
      const c = weight ? this.def.adapt * (this.n / (this.n + 3)) : 0;
      const p = zero();
      I.forEach((k) => (p[k] = (1 - c) * PRIOR[k] + (weight ? c * (sum[k] / weight) : 0)));
      return p;
    }

    /* Rough worth of my intent against theirs, from this fighter's viewpoint. */
    payoff(mine, theirs, fight, me) {
      const adv = PMC.advantage(mine, theirs), d = this.def, rival = fight.f[1 - me].def;
      const view = fight.view(me);
      const worth = (intent, who, other, v) => {
        if (intent === 'shoot') {
          const mat = (who.wrestle + who.grapple - other.wrestle - other.grapple) / 200;
          return v === 'top' ? 0.8 : v === 'bottom' ? 1.1 : 0.85 + mat * 1.6 + (who.ground ? (who.ground - 0.8) * 0.5 : 0);
        }
        const w = { strike: 1, slip: 1.3, sprawl: 0.75, feint: 0.85 }[intent];
        return v === 'bottom' && intent !== 'sprawl' ? w * 0.7 : w;
      };
      const flip = { top: 'bottom', bottom: 'top' }[view] || view;
      const mw = worth(mine, d, rival, view), tw = worth(theirs, rival, d, flip);
      const skill = (fight.skill(me, mine) - fight.skill(1 - me, theirs)) * 1.1;
      if (adv > 0) return mw + skill * 0.4;
      if (adv < 0) return -tw + skill * 0.4;
      if (mine === 'strike' && theirs === 'strike') return skill + (d.power - rival.power) / 150;
      if ((mine === 'strike' && theirs === 'shoot') || (mine === 'shoot' && theirs === 'strike')) return skill;
      return 0;
    }

    choose(fight, me) {
      const f = fight.f[me], o = fight.f[1 - me], d = this.def, view = fight.view(me);
      const options = [];
      for (const intent of I) {
        for (const look of intent === 'feint' ? ['strike', 'shoot'] : [intent]) {
          const p = this.predict(view, look);
          let v = I.reduce((t, k) => t + p[k] * this.payoff(intent, k, fight, me), 0);
          v += (d.bias[intent] || 0) * 0.8 + ((f.perk.bias && f.perk.bias[intent]) || 0);
          if (f.stam < 35 && (intent === 'shoot' || intent === 'strike')) v -= 0.2;
          if (o.rocked && intent === 'strike') v += 0.35;
          if (f.rocked && (intent === 'shoot' || intent === 'slip')) v += 0.25;
          if (view === 'bottom' && (intent === 'shoot' || intent === 'sprawl')) v += 0.2;
          if (fight.rules.strict && f.idle >= 3 && fight.pos !== 'ground' && (intent === 'slip' || intent === 'sprawl')) v -= 0.8;
          v += this.mood(intent);
          options.push({ intent, look, v });
        }
      }
      const temp = 0.42 - (d.iq / 100) * 0.24;
      const best = Math.max(...options.map((x) => x.v));
      const weights = {};
      options.forEach((x, i) => (weights[i] = Math.exp((x.v - best) / temp)));
      const pickd = options[+this.rng.weighted(weights)];

      let commit = d.commit;
      if (o.rocked) commit += 0.35;
      if (f.stam < 40) commit -= 0.3 * (d.iq / 100);
      if (fight.round === fight.maxRounds && this.behind(fight, me)) commit += 0.3;
      return {
        intent: pickd.intent,
        tell: pickd.look,
        target: this.target(fight, me),
        commit: pickd.intent !== 'feint' && this.rng.next() < commit,
      };
    }

    /* Personality that a sharp player can exploit. */
    mood(intent) {
      const l = this.lastOut;
      if (!l) return 0;
      if (this.def.trait === 'temper' && l.lost && intent === 'strike') return 0.25;
      if (this.def.trait === 'chain' && l.mine === 'shoot' && !l.won && intent === 'shoot') return 0.28;
      return 0;
    }

    behind(fight, me) {
      if (fight.rules.open) return fight.tally(me).filter((t) => t[1] > t[0]).length > 1;
      return fight.roundScores.filter((s) => s[1 - me] > s[me] + 4).length > fight.roundScores.length / 2;
    }

    target(fight, me) {
      const o = fight.f[1 - me], t = { ...this.def.targets };
      if (o.rocked) return 'head';
      if (this.def.iq > 50) { t.body *= 1 + o.body / 50; t.legs *= 1 + o.legs / 50; t.head *= 1 + o.head / 70; }
      if (fight.pos === 'ground') delete t.legs;
      return this.rng.weighted(t);
    }

    follow(options, fight, me) {
      const d = this.def, o = fight.f[1 - me], w = {};
      const mat = d.ground, stand = 2 - d.ground;
      const taste = {
        press: 0.9, long: d.trait === 'outfighter' ? 1.2 : 0.4, clinch: mat * 0.8, combo: stand + (o.rocked ? 2 : 0), knee: stand + (fight.rules.knees ? 0.5 : 0), gknee: 1.1 + (o.rocked ? 2 : 0),
        headlock: mat, pin: mat * 0.6, heavy: 0.6, standup: view(fight, me) === 'top' ? Math.max(0, stand - 1) : 1.3,
        sweep: mat * 1.2, sub: d.grapple / (fight.rules.subs ? 32 : 60), posture: 0.7,
      };
      const P = fight.f[me].perk.taste || {};
      options.forEach((k) => (w[k] = (taste[k] || 0.1) * (P[k] || 1)));
      return this.rng.weighted(w);
    }

    plan(fight, me) {
      if (fight.f[me].stam < 60) return 'breathe';
      if (this.behind(fight, me)) return 'fire';
      return this.def.iq > 55 ? 'read' : 'fire';
    }

    /* If this fighter is on to you, which move is he waiting for? */
    onTo() {
      const m = this.mem.all;
      if (!m || this.n < 5 || this.def.adapt < 0.5) return null;
      const n = I.reduce((t, k) => t + m[k], 0);
      const k = I.reduce((a, b) => (m[a] > m[b] ? a : b));
      return m[k] / n > 0.46 ? k : null;
    }
  }

  const view = (fight, i) => fight.view(i);
  PMC.Brain = Brain;
})(typeof window !== 'undefined' ? window : globalThis);
