/* The sport remembers: who held which belt and for how long, who won what each year, and who was the greatest.
   W.annals = {reigns:{org:[...]}, marks:{org:[cards, fights, knockouts, submissions]}, years:[...]}. W.past keeps the legends who left.
   Every professional carries f.o = {org: [wins, losses, draws, knockouts, submissions, titles, defences]}. No drawing here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { ORGS, full } = PMC, active = (f) => f.org !== 'out';

  // ---------------------------------------------------------------- the greatest of all time
  /* What one win is worth, by where it happened. "free" is the small shows nobody filmed. */
  const VALUE = (PMC.VALUE = { free: 1, rbc: 2, cvt: 3, nfn: 3, sws: 3, pvh: 3, kzn: 5, lcc: 5, ttn: 6, vfc: 8, apx: 12 });
  const G = (PMC.GOAT = { title: 6, defence: 4, finish: 2, loss: 0.5, fight: 1, streak: 3 });
  PMC.goat = function (f) {
    const s = { wins: 0, ko: 0, sub: 0, titles: 0, defences: 0, losses: 0 }, n = (s.n = { w: 0, l: 0, d: 0, ko: 0, sub: 0, t: 0, df: 0 });
    for (const org in f.o || {}) {
      const v = VALUE[org] || 1, [w, l, d, ko, sub, t, df] = f.o[org];
      s.wins += w * v; s.losses -= l * v * G.loss; s.ko += ko * G.finish; s.sub += sub * G.finish; s.titles += t * v * G.title; s.defences += df * v * G.defence;
      n.w += w; n.l += l; n.d += d; n.ko += ko; n.sub += sub; if (org !== 'pvh') n.t += t; n.df += df;
    }
    s.fights = (n.w + n.l + n.d) * G.fight; s.streak = (f.bs || 0) * G.streak; n.bs = f.bs || 0;
    s.total = Math.max(0, Math.round(s.wins + s.ko + s.sub + s.titles + s.defences + s.fights + s.losses + s.streak));
    return s;
  };
  /* Everyone who ever fought for money, as far as anyone remembers. */
  PMC.everyone = (W) => Object.values(W.f).filter((f) => f.o).concat(Object.values(W.past).filter((f) => !W.f[f.id]));
  PMC.goatList = (W) => PMC.everyone(W).map((f) => ({ f, pts: PMC.goat(f).total })).sort((a, b) => b.pts - a.pts || a.f.id - b.f.id);
  PMC.person = (W, id) => W.f[id] || (W.past && W.past[id]);

  // ---------------------------------------------------------------- keeping count
  const line = (f, org) => { f.o = f.o || {}; return (f.o[org] = f.o[org] || [0, 0, 0, 0, 0, 0, 0]); };
  const marks = (W, org) => (W.annals.marks[org] = W.annals.marks[org] || [0, 0, 0, 0]);
  PMC.tally = function (W, f, org, won, lost, how) {
    const q = line(f, org), v = VALUE[org] || 1, ko = /KO/.test(how), sub = how === 'Submission', m = marks(W, org); q[won ? 0 : lost ? 1 : 2]++;
    f.ps = won ? (f.ps || 0) + 1 : 0; if (f.ps > (f.bs || 0)) f.bs = f.ps;
    f.yr = (f.yr || 0) + (won ? v + (ko || sub ? 2 : 0) : lost ? -v / 2 : 0);
    if (won) { if (ko) { q[3]++; m[2]++; } if (sub) { q[4]++; m[3]++; } m[1]++; } else if (!lost) m[1] += 0.5; // a draw is counted once from each side
  };
  /* i: 5 a title won, 6 a defence. */
  PMC.honour = (f, org, i) => { line(f, org)[i]++; f.yr = (f.yr || 0) + (VALUE[org] || 0) * (i === 5 ? 3 : 2.5); };
  PMC.card = (W, e) => { if (!e.tryout) marks(W, e.org)[0]++; };
  /* The upset of the year so far. Bigger stages make bigger upsets. */
  PMC.shock = function (W, w, l, odds, org) {
    const v = (0.5 - odds) * (ORGS[org].tier + 1); if (odds > 0.4 || (W.annals.up && W.annals.up.v >= v)) return;
    W.annals.up = { v, w: w.id, l: l.id, wn: full(w), ln: full(l), org };
  };
  PMC.openBooks = (W) => { W.annals = { reigns: {}, marks: {}, years: [], up: null }; W.past = {}; };

  /* A champion of one year, where belts are not defended. */
  PMC.season = (W, org, w, l) => { (W.annals.reigns[org] = W.annals.reigns[org] || []).push({ id: w.id, n: full(w), w: W.wk, b: l ? full(l) : '', bi: l ? l.id : 0, y: PMC.date(W.wk).year }); };
  PMC.LINEAGE = PMC.LIVE.filter((o) => ORGS[o].belt && !ORGS[o].season); // belts that are lost and won
  /* Once a week, compare the belts with the book and write down what changed. */
  PMC.chronicle = function (W) {
    for (const org of PMC.LINEAGE) {
      const list = (W.annals.reigns[org] = W.annals.reigns[org] || []), now = list[list.length - 1], id = W.champ[org] || null, was = now && now.e === undefined ? now : null;
      if (was && was.id === id) { was.d = W.defences[org] || 0; continue; }
      if (was) { const f = W.f[was.id]; was.e = W.wk; was.h = !f || !active(f) ? 'retired' : f.org !== org ? (f.org === 'free' ? 'left' : f.org) : id ? 'lost' : 'stripped'; }
      if (id && W.f[id]) { const f = W.f[id], h = f.hist.slice().reverse().find((x) => x.org === org && x.t && W.wk - x.w < 6); list.push({ id, n: full(f), w: W.wk, d: W.defences[org] || 0, b: h ? h.n : '', bi: h ? h.o : 0 }); }
    }
    if (W.wk % 52 === 0) newYear(W);
  };

  function newYear(W) {
    const y = PMC.date(W.wk).year - 1, A = W.annals, last = A.years[A.years.length - 1]; if (last && last.y >= y) return;
    const best = Object.values(W.f).filter((f) => f.o && active(f)).reduce((a, b) => ((b.yr || 0) > ((a && a.yr) || 0) ? b : a), null), e = { y };
    if (A.up) e.up = { w: A.up.w, l: A.up.l, wn: A.up.wn, ln: A.up.ln, org: A.up.org };
    if (best) {
      const l = best.hist.filter((h) => h.pro && W.wk - h.w <= 52), n = (x) => l.filter((h) => h.r === x).length;
      e.foy = { id: best.id, n: full(best), org: best.org, r: `${n('W')}-${n('L')}${n('D') ? '-' + n('D') : ''}` }; (best.aw = best.aw || []).push(y);
      PMC.news(W, `${full(best)} is the ${y} Fighter of the Year.`, [best.id], 'title', true); if (best.me && PMC.onAward) PMC.onAward(W, y);
    }
    const g = PMC.goatList(W)[0];
    if (g) { e.goat = { id: g.f.id, n: full(g.f), p: g.pts }; if (last && last.goat && last.goat.id !== g.f.id) PMC.news(W, `The old argument has a new answer: ${full(g.f)} passes ${last.goat.n} as the greatest of all time.`, [g.f.id], 'title', true); }
    A.years.push(e); A.up = null; for (const id in W.f) if (W.f[id].yr) W.f[id].yr = 0;
    prune(W);
  }

  // ---------------------------------------------------------------- those who left
  PMC.remember = function (W, f) {
    if (!f.o || f.me || !W.past || (f.pro[0] + f.pro[1] + f.pro[2] < 10 && !f.titles)) return;
    const { id, fn, ln, nk, kind, tone, hair, hc, gym, born, left, how, am, pro, ko, sub, o, bs, titles, aw, loc, last } = f;
    W.past[id] = { id, fn, ln, nk, kind, tone, hair, hc, gym, born, left, how, am, pro, ko, sub, o, bs, titles, aw, loc, last, org: 'out', hist: f.hist.slice(-3) };
  };
  /* Nobody remembers everybody. Champions, the great ones and the record holders stay. */
  function prune(W) {
    const keep = new Set(), all = Object.values(W.past), top = (l, n) => l.slice(0, n).forEach((f) => keep.add(f.id));
    top(all.map((f) => ({ id: f.id, p: PMC.goat(f).total })).sort((a, b) => b.p - a.p), 140);
    for (const org in VALUE) for (const i of [0, 3, 4, 6]) top(all.filter((f) => f.o[org] && f.o[org][i]).sort((a, b) => b.o[org][i] - a.o[org][i]), 4);
    all.forEach((f) => { if (!keep.has(f.id) && !Object.keys(f.o).some((o) => ORGS[o] && ORGS[o].tier > 3 && f.o[o][5])) delete W.past[f.id]; });
  }

  /* An organization's own record book. */
  PMC.records = function (W, org) {
    const all = PMC.everyone(W).filter((f) => f.o[org]), best = (i) => all.filter((f) => f.o[org][i]).sort((a, b) => b.o[org][i] - a.o[org][i] || a.o[org][1] - b.o[org][1]).slice(0, 1).map((f) => ({ f, n: f.o[org][i] }))[0];
    const long = (W.annals.reigns[org] || []).filter((x) => x.d !== undefined).map((x) => ({ x, n: (x.e === undefined ? W.wk : x.e) - x.w })).sort((a, b) => b.n - a.n)[0];
    return { wins: best(0), ko: best(3), sub: best(4), titles: best(5), defences: best(6), long, marks: (W.annals.marks[org] || [0, 0, 0, 0]).map(Math.round) };
  };
  /* Who held the belt when that year ended. */
  PMC.championsOf = (W, y) => PMC.LIVE.map((org) => { const end = (y + 1 - PMC.epoch) * 52, l = W.annals.reigns[org] || [], x = l.find((q) => q.y === y) || l.find((q) => q.d !== undefined && q.w <= end && (q.e === undefined || q.e > end)); return x && { org, x }; }).filter(Boolean);

  // ---------------------------------------------------------------- careers saved before anyone wrote things down
  /* The past they never had: a sister world is run from 2006 to today, and its history becomes theirs. */
  const D = 832; // weeks from 2006 to 2022, when older saves begin
  PMC.pastBuilder = function (W) { const keep = PMC.worldRng().state(), b = PMC.worldBuilder((W.seed ^ 0x5bd1e995) >>> 0, W.wk + D); return { get year() { return b.year; }, get done() { return b.done; }, W: b.W, step: () => b.step(), end() { PMC.setWorldRng(keep); PMC.epoch = 2022; return b.W; } }; };
  PMC.graft = function (W, P) {
    const ids = {}, fresh = PMC.WORLD.filter((o) => !PMC.roster(W, o).length), to = (id) => (id ? ids[id] || (ids[id] = W.nid++) : 0), NEW = [...fresh, 'pvh'];
    const move = (f) => { const g = { ...f, id: to(f.id), hist: f.hist.map((h) => ({ ...h, w: h.w - D, o: to(h.o) })) }; ['born', 'last', 'since', 'free', 'left'].forEach((k) => { if (g[k] !== undefined) g[k] -= D; }); g.book = 0; g.yr = 0; return g; };
    PMC.openBooks(W); W.epoch = 2022;
    for (const f of Object.values(P.f)) if (fresh.includes(f.org)) { const g = move(f); W.f[g.id] = g; } else if (f.titles && active(f)) { f.how = 'retired'; f.left = f.last + 4; PMC.remember(P, f); } // great names of the parts you know, before your time
    for (const f of Object.values(P.past)) if (!(P.f[f.id] && fresh.includes(P.f[f.id].org))) { const g = move(f); W.past[g.id] = g; }
    for (const org in P.annals.reigns) {
      const mine = NEW.includes(org), l = P.annals.reigns[org].filter((x) => mine || x.w < D).map((x) => { const y = { ...x, id: to(x.id), bi: to(x.bi), w: x.w - D }; if (x.e !== undefined) y.e = x.e - D; if (!mine && x.d !== undefined && (y.e === undefined || y.e > 0)) { y.e = 0; y.h = 'retired'; } return y; });
      W.annals.reigns[org] = l.concat(mine ? [] : known(W, org));
    }
    const who = (x, k, l) => { const y = { ...x }; [k, l].forEach((q) => { if (q) y[q] = to(y[q]); }); return y; };
    W.annals.marks = P.annals.marks; W.annals.years = P.annals.years.filter((y) => y.y < 2022).map((y) => ({ y: y.y, ...(y.foy && { foy: who(y.foy, 'id') }), ...(y.goat && { goat: who(y.goat, 'id') }), ...(y.up && { up: who(y.up, 'w', 'l') }) }));
    for (let y = 2022; y < 2022 + Math.floor(W.wk / 52); y++) W.annals.years.push({ y });
    for (const org of fresh) { W.champ[org] = P.champ[org] ? to(P.champ[org]) : null; W.defences[org] = P.defences[org] || 0; W.titleWk[org] = (P.titleWk[org] || 0) - D; }
    for (const id in W.f) if (!W.f[id].o) rebuild(W.f[id]);
  };
  /* Title fights that people in your world still remember. */
  function known(W, org) {
    if (ORGS[org].season) return [];
    const seen = {}, l = Object.values(W.f).flatMap((f) => f.hist.filter((h) => h.org === org && h.t && h.r === 'W').map((h) => ({ f, h }))).sort((a, b) => a.h.w - b.h.w), out = [];
    if (org === 'nal') return l.filter(({ h }) => { const y = Math.floor(h.w / 52); return !seen[y] && (seen[y] = 1); }).map(({ f, h }) => ({ id: f.id, n: full(f), w: h.w, b: h.n, bi: h.o, y: PMC.date(h.w).year }));
    for (const { f, h } of l) { const last = out[out.length - 1]; if (last && last.id === f.id) { last.d++; continue; } if (last) { last.e = h.w; last.h = last.id === h.o ? 'lost' : 'left'; } out.push({ id: f.id, n: full(f), w: h.w, d: 0, b: h.n, bi: h.o }); }
    const c = W.champ[org], last = out[out.length - 1];
    if (last && last.id !== c) { last.e = W.wk; last.h = 'left'; }
    if (c && W.f[c] && (!last || last.id !== c)) out.push({ id: c, n: full(W.f[c]), w: W.titleWk[org] || W.wk, d: W.defences[org] || 0, b: '', bi: 0 }); else if (last && last.id === c) last.d = Math.max(last.d, W.defences[org] || 0);
    return out;
  }
  /* A fighter from an old save: what his remembered fights say, and an honest guess for the rest. */
  function rebuild(f) {
    if (!(f.pro[0] + f.pro[1] + f.pro[2])) return;
    const l = f.hist.filter((h) => h.pro), c = (fn) => l.filter(fn).length, base = f.loc || (ORGS[f.org] && ORGS[f.org].tier > 2 ? 'rbc' : ORGS[f.org] && f.org !== 'out' ? f.org : 'rbc');
    f.o = {}; let run = 0;
    for (const h of l) { const q = line(f, h.org), w = h.r === 'W'; q[w ? 0 : h.r === 'L' ? 1 : 2]++; if (w && /KO/.test(h.m)) q[3]++; if (w && h.m === 'Submission') q[4]++; if (w && h.t && ORGS[h.org].belt) q[q[5] ? 6 : 5]++; run = w ? run + 1 : 0; f.bs = Math.max(f.bs || 0, run); }
    f.ps = run;
    const q = line(f, base), rest = [f.pro[0] - c((h) => h.r === 'W'), f.pro[1] - c((h) => h.r === 'L'), f.pro[2] - c((h) => h.r === 'D')].map((n) => Math.max(0, n)), share = f.pro[0] / Math.max(1, f.pro[0] + f.am[0]);
    rest.forEach((n, i) => (q[i] += n)); q[3] += Math.max(0, Math.min(rest[0], Math.round((f.ko - c((h) => h.r === 'W' && /KO/.test(h.m))) * share))); q[4] += Math.max(0, Math.min(rest[0], Math.round((f.sub - c((h) => h.r === 'W' && h.m === 'Submission')) * share)));
  }
})(typeof window !== 'undefined' ? window : globalThis);
