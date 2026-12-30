/* Two organizations that run on a calendar instead of a matchmaker.
   Titan League: W.league = {yr, pts, wins, seeds, alive, next, champ}. The Proving House: W.house = {yr, ids, coaches, out, last}.
   No drawing here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { ORGS, clamp, full } = PMC, K = PMC.kit, F = (W, id) => W.f[id], roster = PMC.roster, rng = () => PMC.worldRng();
  const year = (W) => PMC.date(W.wk).year, here = (f) => f && f.org === 'ttn';

  // ---------------------------------------------------------------- Titan League
  /* Week of the year it is drawn up, and the weeks it is fought. */
  const STAGES = (PMC.STAGES = [
    { id: 'one', at: 3, on: [9, 10], name: 'First round' }, { id: 'two', at: 14, on: [20, 21], name: 'Second round' },
    { id: 'qf', at: 23, on: [30], name: 'Quarter-finals' }, { id: 'sf', at: 31, on: [38], name: 'Semi-finals' }, { id: 'final', at: 39, on: [46], name: 'Final' },
  ]);
  const DRAFT = (PMC.DRAFT = 48), SAFE = 24;

  PMC.points = (W, id) => (W.league && W.league.pts[id]) || 0;
  PMC.table = (W) => roster(W, 'ttn').sort((a, b) => PMC.points(W, b.id) - PMC.points(W, a.id) || b.rt - a.rt);
  /* Where the season stands, for screens. */
  PMC.leagueNow = function (W) {
    const w = W.wk % 52, s = STAGES.find((x) => w <= x.on[x.on.length - 1]);
    return { yr: W.league ? W.league.yr : year(W), next: w >= DRAFT || !s ? null : s, weeks: s ? Math.max(0, s.on[0] - w) : 0, alive: W.league ? W.league.alive : null, over: w > 46 };
  };

  PMC.leagueWeek = function (W) {
    const w = W.wk % 52;
    if (w === 3) W.league = { yr: year(W), pts: {}, wins: {}, seeds: null, alive: null, next: null };
    if (!W.league) return;
    const s = STAGES.find((x) => x.at === w); if (s) stage(W, s);
    if (w === DRAFT) draft(W);
  };
  /* An old save joins in the middle of the year: whatever should have happened by now, happened. */
  PMC.joinLeague = function (W) {
    const w = W.wk % 52; W.league = null; if (w < 3) return;
    W.league = { yr: year(W), pts: {}, wins: {}, seeds: null, alive: null, next: null };
    for (const s of STAGES) { if (s.at > w) break; if (s.on[0] > w + 1) stage(W, s); else past(W, s); }
  };
  function past(W, s) {
    const L = W.league;
    if (s.id === 'one' || s.id === 'two') { const m = s.id === 'one' ? 17 : 13, l = roster(W, 'ttn').sort((a, b) => ((a.id * 31) % m) - ((b.id * 31) % m)); for (let i = 0; i + 1 < l.length; i += 2) award(W, l[i], l[i + 1], K.coin(l[i], l[i + 1])); return; }
    bracket(W, s); const a = L.alive; L.next = [];
    for (let i = 0; i < a.length; i += 2) L.next.push(a[K.coin(F(W, a[i]), F(W, a[i + 1])).winner === 1 ? i + 1 : i]);
    if (s.id === 'final') { L.champ = L.next[0]; W.champ.ttn = L.champ; }
  }

  const worth = (res) => 3 + (/KO|Sub/.test(res.method) ? clamp(4 - res.round, 1, 3) : 0);
  function award(W, a, b, res, fine) {
    const L = W.league, add = (f, n) => { if (here(f)) L.pts[f.id] = (L.pts[f.id] || 0) + n; };
    if (res.winner === null) { add(a, 1); add(b, 1); } else { const w = res.winner ? b : a; add(w, worth(res)); if (here(w)) L.wins[w.id] = (L.wins[w.id] || 0) + 1; }
    if (fine) add(F(W, W.me), -1);
  }

  function stage(W, s) {
    const cards = s.on.map((w) => ({ id: W.nid++, org: 'ttn', wk: W.wk + w - (W.wk % 52), place: rng().pick(ORGS.ttn.places), bouts: [], stage: s.id })), lastDay = cards[cards.length - 1].wk;
    const free = roster(W, 'ttn').filter((f) => !f.book && (!f.me || !W.resting));
    if (s.id === 'one' || s.id === 'two') {
      const n = s.id === 'one' ? 1 : 2, pool = free.filter((f) => f.free <= lastDay).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0) || PMC.points(W, b.id) - PMC.points(W, a.id) || b.rt - a.rt);
      let k = 0;
      while (pool.length > 1) {
        const a = pool.shift(), best = pool.map((b) => ({ b, v: K.judge(W, a, b, 'ttn').v })).sort((x, y) => y.v - x.v)[0], b = best.v > -50 ? best.b : pool[0];
        pool.splice(pool.indexOf(b), 1);
        const e = Math.max(a.free, b.free) > cards[0].wk ? cards[1] : cards[k++ % 2]; K.book(W, e, a, b, 'league', 0, { leg: n });
      }
      if (pool.length) { W.league.pts[pool[0].id] = PMC.points(W, pool[0].id) + 3; PMC.news(W, `Titan: nobody left for ${full(pool[0])}, so he gets three points for turning up.`, [pool[0].id], 'result'); if (pool[0].me && PMC.onBye) PMC.onBye(W); }
    } else {
      bracket(W, s); const a = W.league.alive; W.league.next = [];
      for (let i = 0; i + 1 < a.length; i += 2) if (F(W, a[i]) && F(W, a[i + 1])) K.book(W, cards[0], F(W, a[i]), F(W, a[i + 1]), s.id === 'final' ? 'final' : 'playoff', 0, { po: true, slot: i / 2, stage: s.id, ...(s.id === 'final' ? { title: true } : null) });
      // The rest fight for their contracts underneath.
      K.fillCard(W, cards[0], free.filter((f) => !f.book && f.free <= lastDay), 'ttn', a.length / 2 + 5);
    }
    cards.filter((e) => e.bouts.length).forEach((e) => { W.events.push(e); PMC.onSchedule && PMC.onSchedule(W, e); });
  }
  /* Who is still in it. Best against eighth, and nobody meets a neighbour before they must. */
  function bracket(W, s) {
    const L = W.league, can = (id) => { const f = F(W, id); return here(f) && !f.book && !(f.me && W.resting); };
    if (s.id === 'qf' || !L.seeds) {
      const t = PMC.table(W).filter((f) => can(f.id)).slice(0, 8).map((f) => f.id); L.seeds = t; L.alive = [0, 7, 3, 4, 1, 6, 2, 5].map((i) => t[i]).filter(Boolean);
      if (t.length) PMC.news(W, `Titan: the playoffs are set. ${full(F(W, t[0]))} goes in as the first seed with ${PMC.points(W, t[0])} points.`, [t[0]], 'title', true);
    } else L.alive = Array.from({ length: L.alive.length / 2 }, (_, i) => (L.next && L.next[i]) || L.alive[i * 2]);
    // Retired, signed away or gone missing: the next best man steps up.
    L.alive = L.alive.map((id) => { if (can(id)) return id; const sub = PMC.table(W).find((f) => can(f.id) && !L.alive.includes(f.id) && !L.seeds.includes(f.id)); if (!sub) return id; L.seeds.push(sub.id); return sub.id; });
  }

  PMC.leagueResult = function (W, e, b, A, B, res) {
    const L = W.league; if (!L) return;
    if (b.leg) return award(W, A, B, res, b.fine);
    const seed = (f) => { const i = L.seeds.indexOf(f.id); return i < 0 ? 99 : i; }, fat = b.fine && F(W, W.me), w = fat ? (A === fat ? B : A) : res.winner === null ? (seed(A) < seed(B) ? A : B) : res.winner ? B : A, l = w === A ? B : A; // too heavy for a playoff means out of it
    L.next[b.slot] = w.id;
    if (!b.title && b.stage !== 'final') return;
    L.champ = w.id; W.champ.ttn = w.id; W.defences.ttn = 0; W.titleWk.ttn = W.wk; w.titles = (w.titles || 0) + 1; w.hype = clamp(w.hype + 15, 0, 100);
    PMC.honour(w, 'ttn', 5); PMC.season(W, 'ttn', w, l);
  };

  /* December: the bottom of the table goes, the champion gets phone calls, and tapes are opened. */
  function draft(W) {
    const L = W.league, t = PMC.table(W), safe = new Set([...(L.seeds || []), W.champ.ttn]);
    const out = t.filter((f, i) => i >= SAFE && !safe.has(f.id) && !f.book), me = F(W, W.me), mine = here(me);
    out.forEach((f) => { K.letGo(W, f); if (f.me && PMC.onCut) PMC.onCut(W, 'ttn'); });
    if (out.length) PMC.news(W, `Titan League lets the bottom ${out.length > 1 ? out.length : 'man'} go: ${out.slice(0, 3).map(full).join(', ')}${out.length > 3 ? ` and ${out.length - 3} more` : ''}.`, out.map((f) => f.id), 'cut');
    if (mine && here(me) && PMC.onSeasonEnd) PMC.onSeasonEnd(W, t.indexOf(me) + 1);
    for (const id of [L.champ].concat(L.seeds || []).filter((x, i, a) => x && a.indexOf(x) === i)) {
      const f = F(W, id); if (!here(f) || f.book || (f.me && W.resting)) continue;
      const to = PMC.TOP.filter((o) => PMC.isOpen(W, o) && roster(W, o).length < ORGS[o].size + 3); if (!to.length || rng().next() > (id === L.champ ? 0.55 : f.run > 2 ? 0.16 : 0.04)) continue;
      const org = rng().pick(to), why = id === L.champ ? 'champ' : 'hot'; if (f.me) PMC.onInvite && PMC.onInvite(W, org, why); else PMC.sign(W, f, org, why);
    }
    const room = ORGS.ttn.size - roster(W, 'ttn').length, asked = me && W.apply === 'ttn'; if (asked) W.apply = null;
    const list = PMC.FEED.ttn.concat('rbc', 'free').flatMap((o) => roster(W, o)).filter((f) => !f.book && PMC.age(W, f) >= 20 && PMC.age(W, f) < 36 && f.hist.length > 3 && (f.org !== 'rbc' || W.champ.rbc === f.id) && !(ORGS[f.org].tier > 3 && W.champ[f.org] === f.id) && f.cut !== 'ttn' && (!f.me || (asked && PMC.canLeave(W, f))))
      .map((f) => ({ f, v: PMC.tape(W, f, 'ttn') + ORGS[f.org].lift / 260 + rng().next() * 1.6 + (f.me ? 0.7 : 0) })).sort((a, b) => b.v - a.v).slice(0, Math.max(0, room));
    list.forEach(({ f }) => (f.me ? PMC.onInvite && PMC.onInvite(W, 'ttn', 'draft') : PMC.sign(W, f, 'ttn', 'draft')));
    if (asked && !list.some((x) => x.f.me) && !mine && PMC.onTurnedDown) PMC.onTurnedDown(W, 'ttn');
  }

  // ---------------------------------------------------------------- The Proving House
  const CAST = (PMC.CAST = 7), MOVE_IN = 6;
  /* Nobody puts a beginner on television. */
  const known = (PMC.castable = (f) => f.pro[0] + f.pro[1] + f.pro[2] > 3 && !f.house);
  PMC.nextCast = (W) => W.wk + ((((CAST - W.wk) % 52) + 52) % 52 || 52);
  PMC.houseWeek = function (W) {
    if (W.wk % 52 !== CAST) return;
    const wk = W.wk + MOVE_IN, me = F(W, W.me), asked = me && W.apply === 'pvh'; if (asked) W.apply = null;
    const list = ['rbc', ...PMC.ABROAD, 'free'].flatMap((o) => roster(W, o)).filter((f) => K.ready(W, f, wk) && PMC.age(W, f) >= 19 && PMC.age(W, f) < 32 && known(f) && W.champ[f.org] !== f.id && (!f.me || (!W.resting && PMC.canLeave(W, f))))
      .map((f) => ({ f, v: PMC.tape(W, f, 'pvh') + ORGS[f.org].lift / 110 + rng().next() * 1.8 + (f.me ? (asked ? 1.1 : -1.2) : 0) })).sort((a, b) => b.v - a.v).slice(0, 8).map((x) => x.f);
    if (asked && !list.includes(me) && PMC.onTurnedDown) PMC.onTurnedDown(W, 'pvh');
    if (list.length < 8) return;
    list.sort((a, b) => PMC.level(b) - PMC.level(a));
    const top = PMC.ranking(W, 'apx'), c1 = F(W, W.champ.apx) || top[0], c2 = top.find((f) => f !== c1), seeds = list.map((f) => f.id);
    list.forEach((f) => (f.book = wk));
    W.house = { yr: year(W), ids: seeds, coaches: [c1, c2].filter(Boolean).map((f) => f.id), out: [], last: null };
    const e = { id: W.nid++, org: 'pvh', wk, place: ORGS.pvh.places[0], house: true, yr: year(W), brackets: [{ name: 'The Proving House', ids: seeds.slice(), alive: seeds.slice(), carry: {}, log: [], ok: !list.includes(me) }] };
    W.events.push(e);
    PMC.news(W, `The Proving House has its cast: ${full(list[0])}, ${full(list[1])} and six others move in.${c1 && c2 ? ` ${full(c1)} and ${full(c2)} coach.` : ''}`, seeds, 'sign');
    if (list.includes(me) && PMC.onHouse) PMC.onHouse(W, e, asked);
  };

  /* Fights in the house are television, not history. They cost you something all the same. */
  PMC.exhibition = function (W, A, B, res) {
    [[A, 0], [B, 1]].forEach(([f, i]) => {
      const won = res.winner === i, ko = /KO/.test(res.method), stop = ko || res.method === 'Submission';
      f.hype = clamp(f.hype + (won ? (stop ? 13 : 9) : 2), 0, 100); f.st[7] = Math.min(97, f.st[7] + 0.25); f.last = W.wk;
      if (!won && ko) { f.kod++; f.st[6] = Math.max(15, f.st[6] - 1); f.cap[6] = Math.max(15, f.cap[6] - 1); }
    });
  };
  /* One evening of the show. Afterwards W.house and W.events have moved on. */
  PMC.houseRound = function (W, e, b, mine) {
    if (!mine) b.alive = b.alive.map((id) => { const f = F(W, id); if (f && f.org !== 'out') return id; const s = roster(W, 'free').concat(roster(W, 'rbc')).find((x) => !x.book && !x.me && known(x) && !b.ids.includes(x.id)); s.book = e.wk; b.ids.push(s.id); return s.id; });
    const before = b.alive.slice(), next = PMC.bracketRound(W, e, b, mine), H = W.house;
    before.filter((id) => !next.includes(id)).forEach((id) => { const f = F(W, id); f.book = 0; f.free = W.wk + 5; if (H) H.out.push(id); });
    next.forEach((id) => { const c = b.carry[id]; if (c) ['head', 'body', 'legs'].forEach((k) => (c[k] *= 0.45)); });
    if (next.length > 2) { e.wk = W.wk + 3; b.ok = true; next.forEach((id) => (F(W, id).book = e.wk)); W.events.push(e); return; }
    const [x, y] = next, f = { id: W.nid++, org: 'pvh', wk: W.wk + 6, place: rng().pick(ORGS.apx.places), yr: e.yr, last: b.log.slice(-2).map((l) => l[1]), bouts: [] };
    K.book(W, f, F(W, x), F(W, y), 'house', 0, { final: true }).ok = true; W.events.push(f);
    PMC.news(W, `The Proving House: ${full(F(W, x))} and ${full(F(W, y))} are the last two left. They fight for the contract in six weeks.`, [x, y], 'title');
  };
  PMC.houseFinal = function (W, e, b, A, B, res) {
    const w = res.winner === 1 ? B : A, l = w === A ? B : A; // the rules leave almost no draws; if there is one, the better seed stays
    if (W.house) { W.house.out.push(l.id); W.house.last = w.id; }
    w.house = e.yr; PMC.honour(w, 'pvh', 5); PMC.season(W, 'pvh', w, l);
    PMC.news(W, `${full(w)} wins The Proving House and an Apex contract.`, [w.id, l.id], 'title', true);
    if (!w.me) PMC.sign(W, w, 'apx', 'house');
    if (!l.me && PMC.isOpen(W, 'vfc') && roster(W, 'vfc').length < ORGS.vfc.size && rng().next() < 0.55) PMC.sign(W, l, 'vfc', 'house2');
  };
})(typeof window !== 'undefined' ? window : globalThis);
