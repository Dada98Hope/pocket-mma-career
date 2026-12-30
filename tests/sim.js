/* Balance check: node tests/sim.js [fights] [opponent id]
   Run one process per opponent to use several cores.
   Plays the opponents against scripted "players" and prints how it goes. */
const path = require('path');
for (const f of ['data', 'engine', 'ai']) require(path.join(__dirname, '..', 'js', f + '.js'));
const PMC = globalThis.PMC, I = PMC.INTENTS, N = +process.argv[2] || 1500;
const clamp = PMC.clamp;

const beatenBy = (x) => I.filter((k) => PMC.BEATS[k].includes(x));
const player = {
  // reads tells like a thinking human: attack signs could be feints
  reader: { q: 0.76, pick: (t, r, view) => {
    if (r.next() < 0.12) return r.pick(I);
    if (t.clarity === 'none') return r.weighted({ strike: 3, shoot: 2, slip: 2, sprawl: 1, feint: 2 });
    const s = r.pick(t.signs);
    return { strike: r.weighted({ slip: 5, strike: 2, shoot: 2 }), shoot: r.weighted({ sprawl: 5, strike: 3 }),
      slip: r.weighted({ shoot: 1, feint: 1 }), sprawl: r.weighted({ strike: 1, feint: 1 }), feint: r.weighted({ strike: 1, shoot: 1 }) }[s];
  } },
  beginner: { q: 0.58, pick: (t, r) => (r.next() < 0.5 && t.clarity === 'clear' ? r.pick(beatenBy(t.signs[0])) : r.weighted({ strike: 4, shoot: 2, slip: 1, sprawl: 1, feint: 1 })) },
  random: { q: 0.6, pick: (t, r) => r.pick(I) },
  // perfect thumb, no brain: timing alone must not beat the hard opponent
  randomSharp: { q: 0.95, pick: (t, r) => r.pick(I) },
  readerSharp: { q: 0.92, pick: (t, r, v) => player.reader.pick(t, r, v) },
  onlyStrike: { q: 0.7, pick: () => 'strike' },
  onlySlip: { q: 0.7, pick: () => 'slip' },
  onlyShoot: { q: 0.7, pick: () => 'shoot' },
  naiveTell: { q: 0.7, pick: (t, r) => (t.clarity === 'clear' ? beatenBy(t.signs[0])[0] : r.pick(I)) },
};

function run(style, opp, pol, seed, tally) {
  const fight = new PMC.Fight({ a: style, b: opp, seed });
  const r = fight.rng, brain = new PMC.Brain(opp, r);
  const pq = (c) => clamp(pol.q + r.gauss() * 0.2 - (c ? 0.08 : 0) - (fight.f[0].rocked ? 0.12 : 0) + (fight.f[0].stam / 100 - 0.75) * 0.15, 0, 1);
  while (!fight.result) {
    const mv = brain.choose(fight, 1), tell = fight.readTell(0, mv), vw = fight.view(1);
    const intent = pol.pick(tell, r, fight.view(0));
    const commit = r.next() < 0.15;
    const me = { intent, commit, target: r.pick(fight.targets()), q: pq(commit) };
    mv.q = fight.cpuTiming(1, mv.commit);
    const out = fight.resolve(me, mv);
    brain.observe(vw, tell.looks, intent, out, 1);
    tally.ex++; tally.intents[mv.intent]++;
    let fin = out.finish;
    if (!fin && out.follow) {
      const w = out.follow.who;
      const key = w === 1 ? brain.follow(out.follow.options, fight, 1) : r.pick(out.follow.options);
      const fo = fight.follow(w, key, w === 1 ? fight.cpuTiming(1) : pq());
      fin = fo.finish;
    }
    if (fin) {
      tally.fin++;
      const p = [0, 1, 2].map(() => pq()), c = [0, 1, 2].map(() => fight.cpuTiming(1));
      fight.resolveFinish(fin, fin.attacker ? c : p, fin.attacker ? p : c);
    }
    if (!fight.result && fight.clock <= 0) {
      tally.stam += fight.f[0].stam; tally.rounds++;
      fight.endRound();
      if (!fight.result) fight.rest([r.pick(['breathe', 'read', 'fire']), brain.plan(fight, 1)]);
    }
  }
  return fight;
}

const pct = (n, d) => String(Math.round((100 * n) / d)).padStart(3) + '%';
const only = process.argv[3];
for (const opp of PMC.OPPONENTS.filter((o) => !only || o.id === only)) {
  console.log(`\n${opp.name} (${opp.level})`);
  for (const [name, pol] of Object.entries(player)) {
    let line = '  ' + name.padEnd(11);
    const all = { ex: 0, fin: 0, stam: 0, rounds: 0, intents: Object.fromEntries(I.map((k) => [k, 0])) };
    const how = { KO: 0, TKO: 0, Submission: 0, dec: 0 };
    for (const style of PMC.STYLES) {
      let w = 0;
      for (let s = 0; s < N; s++) {
        const f = run(style, opp, pol, s * 7919 + 13, all);
        if (f.result.winner === 0) w++;
        how[f.result.method in how ? f.result.method : 'dec']++;
      }
      line += ` ${style.id}${pct(w, N)}`;
    }
    const T = N * 3;
    line += ` | KO${pct(how.KO + how.TKO, T)} sub${pct(how.Submission, T)} dec${pct(how.dec, T)} | ex/fight ${(all.ex / T).toFixed(1)} scares ${(all.fin / T).toFixed(1)} stam@bell ${Math.round(all.stam / all.rounds)}`;
    line += ' | ' + I.map((k) => k + pct(all.intents[k], all.ex)).join(' ');
    console.log(line);
  }
}
