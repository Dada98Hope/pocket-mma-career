/* Bots play whole careers: node tests/career.js [reader|beginner] [seed] [careers]
   Other people's fights use a quick model here so a career takes seconds. */
const path = require('path');
for (const f of ['data', 'engine', 'ai', 'orgs', 'people', 'simbout', 'world', 'seasons', 'annals', 'career', 'contracts', 'weight']) require(path.join(__dirname, '..', 'js', f + '.js'));
const P = PMC, C = P.career, I = P.INTENTS, who = process.argv[2] || 'reader', seed0 = +process.argv[3] || 1, N = +process.argv[4] || 1;
P.testFast = true;
const beat = (x) => I.filter((k) => P.BEATS[k].includes(x));
const Q = { reader: 0.74, beginner: 0.6 }[who];
const think = {
  reader: (t, r) => { if (r.next() < 0.12) return r.pick(I); if (t.clarity === 'none') return r.weighted({ strike: 3, shoot: 2, slip: 2, sprawl: 1, feint: 2 }); const s = r.pick(t.signs);
    return { strike: r.weighted({ slip: 5, strike: 2, shoot: 2 }), shoot: r.weighted({ sprawl: 5, strike: 3 }), slip: r.weighted({ shoot: 1, feint: 1 }), sprawl: r.weighted({ strike: 1, feint: 1 }), feint: r.weighted({ strike: 1, shoot: 1 }) }[s]; },
  beginner: (t, r) => (r.next() < 0.5 && t.clarity === 'clear' ? r.pick(beat(t.signs[0])) : r.weighted({ strike: 4, shoot: 2, slip: 1, sprawl: 1, feint: 1 })),
}[who];
function play(W, t) {
  const k = C.corner(W, t), a = k.me, b = k.him, f = new P.Fight({ a, b, seed: Math.floor(P.worldRng().next() * 4e9), rules: t.rules, carry: t.carry, stam: t.stam }), r = f.rng, br = new P.Brain(b, r); if (k.film) br.prime(k.film);
  const q = () => P.clamp(Q + r.gauss() * 0.2 + (f.f[0].stam / 100 - 0.75) * 0.15, 0, 1);
  while (!f.result) {
    const mv = br.choose(f, 1), tell = f.readTell(0, mv), v = f.view(1), me = { intent: think(tell, r), commit: r.next() < 0.15, target: r.pick(f.targets()), q: q() };
    mv.q = f.cpuTiming(1, mv.commit); const o = f.resolve(me, mv); br.observe(v, tell.looks, me.intent, o, 1);
    let fin = o.finish; if (!fin && o.follow) { const w = o.follow.who; fin = f.follow(w, w ? br.follow(o.follow.options, f, 1) : r.pick(o.follow.options), w ? f.cpuTiming(1) : q()).finish; }
    if (fin) { const p = [q(), q(), q()], c = [0, 1, 2].map(() => f.cpuTiming(1)); f.resolveFinish(fin, fin.attacker ? c : p, fin.attacker ? p : c); }
    if (!f.result && f.clock <= 0) { f.endRound(); if (!f.result) f.rest(['breathe', br.plan(f, 1)]); }
  }
  return { ...f.result, ...f.after(), used: br.total };
}
for (let n = 0; n < N; n++) {
  const W = C.create({ seed: seed0 * 1000 + n, kind: ['kick', 'wrest', 'bjj'][n % 3], gym: n % 8, tone: 1, hair: 'short', fn: 'Test', ln: 'Player' }), f = C.me(W), log = [], why = {};
  const dry = []; let offers = 0, yes = 0, org = f.org, asks = 0;
  const bump = (k) => (why[k] = (why[k] || 0) + 1);
  while (!W.over) {
    for (const m of C.open(W)) { if (m.done) continue; offers++;
      if (m.kind === 'sign' && m.deal) { bump('offer-' + m.org + (m.why === 'renew' ? '-renew' : '')); if (!(m.deal.fights > 0 && m.deal.show > 0)) throw Error('bad deal'); const greedy = n % 2; for (const k of ['money', 'out', 'money', 'fewer', 'money']) if (C.mood(m.talk)[2] >= (greedy ? 1 : 2) && !C.haggle(W, m, k)) { bump('walked'); break; } if (m.done) continue; } const g = m.opp && W.f[m.opp]; const no = g && m.kind !== 'short' && /very hard/.test(P.coachView(W, g)); if (!no) yes++; const e = W.events.find((x) => x.id === m.ev); if (e && e.bouts && m.opp) { const b = e.bouts.find((x) => x.a === W.me || x.b === W.me); if (!b) throw Error('offer without bout'); why[b.why] = (why[b.why] || 0) + 1; if (/undefined/.test(m.text)) throw Error(m.text); } C.answer(W, m, !no); }
    while (W.pend) { if (C.needsScale(W)) { const s = C.scale(W); let g = 0; while (s.lb > s.lim && s.left && g++ < 9) C.sweat(W, s.lb - s.lim > s.left * 2.1 ? 'sauna' : s.lb - s.lim < 2 ? 'run' : 'bath'); const z = C.stepOn(W); bump('scale-' + z); dry.push(s.dry); if (z === 'his') C.hisMiss(W, true); if (!W.pend) break; } const t = C.tonight(W), o = C.finish(W, play(W, t)); if (o.house) bump(o.through ? 'houseWin' : 'houseOut'); if (o.lines.some((l) => /undefined|NaN/.test(l))) throw Error(o.lines.join()); if (W.league && W.pend === null && t.org === 'ttn') bump('ttn-' + (o.r)); if (o.board) { why[t.org + (o.passed ? 'PASS' : 'fail')] = (why[t.org + (o.passed ? 'PASS' : 'fail')] || 0) + 1; } }
    if (f.org !== org) { log.push(`${P.age(W, f)}:${f.org}`); org = f.org; }
    if (!f.book && !W.asked && W.wk > f.free) { C.ask(W); asks++; }
    if (W.camp) { const v = C.campView(W); if (v) { W.camp.pace = v.left <= 1 ? 'easy' : v.tired < 45 ? 'hard' : 'steady'; W.camp.plan = v.solo ? 'weapon' : 'counter'; const w = C.weightView(W); if (w) W.camp.diet = w.over > 9 ? 'strict' : w.over > 3 ? 'lean' : 'eat'; if (v.knock && !W.knocks) W.knocks = 1; } }
    if (!f.book && !W.apply) { const d = C.doors(W).find((x) => /list|worth/.test(x.view) && !x.locked); if (d) C.send(W, d.org); }
    if (C.open(W).length) continue; // a tryout can end in an offer
    if (P.age(W, f) >= 36) C.retire(W); else if (!C.advance(W)) throw Error('stuck: ' + JSON.stringify([W.pend && W.pend.type, C.open(W).length]));
    if (n === 0 && W.wk % 200 === 0) { const s = JSON.stringify(W); JSON.parse(s); }
  }
  const s = W.over.sum;
  console.log(`${who} ${W.seed} goat#${s.goat ? s.goat.n + '/' + s.goat.pts : '-'} cap${P.ovr({ st: f.cap }).toFixed(0)} am ${s.am.join('-')} pro ${s.pro.join('-')} ko${s.ko} sub${s.sub} titles${s.titles} best ${s.top ? s.top.org + '#' + s.top.n : '-'} $${s.earn} fights/yr ${(f.hist.length / 20).toFixed(1)} | ${log.join(' ')} | dry ${(dry.reduce((a, b) => a + b, 0) / (dry.length || 1)).toFixed(0)} | offers ${offers} yes ${yes} | ${Object.entries(why).map(([k, v]) => k + v).join(' ')}`);
}
