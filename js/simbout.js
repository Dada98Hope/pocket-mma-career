/* Two computer fighters, the same engine you fight in, no graphics. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  PMC.simBout = function (a, b, o) {
    const fight = new PMC.Fight({ a, b, ...o }), r = fight.rng, brains = [new PMC.Brain(a, r), new PMC.Brain(b, r)];
    const plan = (i) => brains[i].plan(fight, i);
    while (!fight.result) {
      const mv = [brains[0].choose(fight, 0), brains[1].choose(fight, 1)], views = [fight.view(0), fight.view(1)];
      mv.forEach((m, i) => (m.q = fight.cpuTiming(i, m.commit)));
      const out = fight.resolve(mv[0], mv[1]);
      brains[0].observe(views[0], mv[0].tell, mv[1].intent, out, 0); brains[1].observe(views[1], mv[1].tell, mv[0].intent, out, 1);
      let fin = out.finish;
      if (!fin && out.follow) { const w = out.follow.who; fin = fight.follow(w, brains[w].follow(out.follow.options, fight, w), fight.cpuTiming(w)).finish; }
      if (fin) { const t = (i) => [0, 1, 2].map(() => fight.cpuTiming(i)); fight.resolveFinish(fin, t(fin.attacker), t(1 - fin.attacker)); }
      if (!fight.result && fight.clock <= 0) { fight.endRound(); if (!fight.result) fight.rest([plan(0), plan(1)]); }
    }
    return { ...fight.result, ...fight.after() };
  };
})(typeof window !== 'undefined' ? window : globalThis);
