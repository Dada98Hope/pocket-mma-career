/* The world: events, matchmaking, rankings, signings, news. It runs the same whether or not you exist.
   W is plain data so it can be saved. Player-only things live in career.js. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp, ovr, full, ORGS } = PMC;
  let r = PMC.makeRng(1);
  PMC.worldRng = () => r;
  PMC.setWorldRng = (seed) => (r = PMC.makeRng(seed));

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  PMC.epoch = 2006; // the year of week zero; older saves began in 2022 and look back into negative weeks
  PMC.date = (wk) => { const w = ((wk % 52) + 52) % 52, m = Math.min(11, Math.floor(w / 4.34)); return { week: w + 1, month: MONTHS[m], inMonth: Math.floor(w - m * 4.34) + 1, year: PMC.epoch + Math.floor(wk / 52) }; };
  PMC.when = (wk) => { const d = PMC.date(wk); return `${d.month} ${d.year}`; };

  const active = (f) => f.org !== 'out';
  /* Some organizations open their doors later than others. */
  const isOpen = (PMC.isOpen = (W, org) => !W.off || !W.off.includes(org)), opened = (W, list) => list.filter((o) => isOpen(W, o));
  const roster = (PMC.roster = (W, org) => Object.values(W.f).filter((f) => f.org === org));
  const F = (W, id) => W.f[id];
  const met = (a, b) => a.hist.filter((h) => h.o === b.id);

  /* Ranked = fought here within a year. Champions sit above the list. */
  PMC.ranking = function (W, org) {
    if (org === 'ttn') return PMC.table(W); // points decide there
    const min = org === 'byc' ? 3 : ORGS[org].tier > 2 ? 2 : 1;
    return roster(W, org).filter((f) => W.wk - f.last < 60 && f.hist.filter((h) => h.org === org).length >= min).sort((a, b) => proven(b) - proven(a));
  };
  /* A short record counts for less until it is a longer one. */
  const proven = (f) => f.rt - Math.max(0, 7 - f.hist.length) * 14;
  PMC.rankOf = function (W, f) {
    if (W.champ[f.org] === f.id) return 'Champion';
    const list = PMC.ranking(W, f.org).filter((x) => f.org === 'ttn' || x.id !== W.champ[f.org]), i = list.indexOf(f);
    return i < 0 ? null : i + 1;
  };

  const news = (PMC.news = function (W, text, who, kind, big) {
    if (W.fast) return;
    W.news.unshift({ wk: W.wk, t: text, who: who || [], k: kind || 'result', big: !!big });
    if (W.news.length > 120) W.news.length = 120;
  });

  // ---------------------------------------------------------------- building the world
  const YEARS = 21;
  /* Twenty-one years of history before you arrive, one year at a time so the screen can keep up. */
  PMC.worldBuilder = function (seed, weeks) {
    r = PMC.makeRng(seed); PMC.epoch = 2006;
    const W = { v: 4, epoch: 2006, seed, wk: 0, nid: 1, f: {}, events: [], news: [], champ: {}, defences: {}, titleWk: {}, me: null, fast: true, off: PMC.LIVE.filter((o) => ORGS[o].founded > 2006) }, end = weeks || YEARS * 52;
    PMC.openBooks(W);
    const add = (n, org, ages, pot) => { for (let i = 0; i < n; i++) join(W, { org, age: Math.floor(r.range(ages[0], ages[1])), pot: clamp(pot + r.gauss() * 8.5, 42, 90) }); };
    add(ORGS.byc.size, 'byc', [16, 24], 59); add(ORGS.nal.size, 'nal', [17, 25], 64); add(ORGS.rbc.size, 'rbc', [20, 35], 66); add(50, 'free', [22, 36], 60);
    opened(W, PMC.WORLD).forEach((org) => found(W, org));
    return {
      W, get year() { return PMC.date(W.wk).year; }, get done() { return W.wk >= end; },
      step() {
        for (let i = 0; i < 52 && W.wk < end; i++) {
          if (W.wk % 52 === 0) W.off.filter((o) => ORGS[o].founded <= PMC.date(W.wk).year).forEach((o) => { W.off.splice(W.off.indexOf(o), 1); if (!ORGS[o].show) found(W, o); });
          PMC.tick(W);
        }
        if (W.wk % 208 === 0 || this.done) for (const id in W.f) if (W.f[id].org === 'out') delete W.f[id];
        if (this.done) { W.fast = false; W.off = []; }
        return this.done;
      },
    };
  };
  PMC.newWorld = function (seed) { const b = PMC.worldBuilder(seed); while (!b.step()); return b.W; };

  /* Most of the roster abroad grew up there. The rest earned a ticket. */
  function found(W, org) {
    const O = ORGS[org], up = O.tier > 5 ? 14 : O.tier > 4 ? 11 : O.season ? 8 : O.tier > 3 ? 6 : 0, home = O.locals || 0;
    for (let i = 0; i < home; i++) join(W, { org, loc: org, age: Math.floor(r.range(20, 34)), pot: clamp(69 + up + r.gauss() * 7, 52 + up, 94) });
    for (let i = 0; i < O.size - home - (O.season ? 0 : 6); i++) join(W, { org, age: Math.floor(r.range(23, 33)), pot: clamp(70 + up + r.gauss() * (up > 6 ? 4.5 : 6), 55 + up, up > 6 ? 95 : 93), kind: r.weighted(O.kinds) });
  }
  function join(W, o) {
    const f = PMC.makeFighter(W, r, o);
    f.rt = o.org === 'byc' ? 985 + (ovr(f) - 50) * 1.5 + r.gauss() * 12 : ORGS[o.org].mid ? 1000 + (ovr(f) - ORGS[o.org].mid) * 7 + r.gauss() * 25 : 1000 + (ovr(f) - 55) * 6 + r.gauss() * 30; // nobody knows a newcomer
    if (ORGS[o.org].tier > 1) { const y = Math.max(0, PMC.age(W, f) - 20); for (let i = 0; i < y * 1.6; i++) f.pro[r.next() < 0.4 + (ovr(f) - 55) / 60 ? 0 : 1]++; if (f.pro[0] + f.pro[1]) f.o = { free: [f.pro[0], f.pro[1], 0, 0, 0, 0, 0] }; }
    W.f[f.id] = f;
    return f;
  }

  // ---------------------------------------------------------------- one week
  PMC.tick = function (W) {
    W.wk++;
    if (W.wk % 4 === 0) life(W);
    const today = W.events.filter((e) => e.wk === W.wk);
    W.events = W.events.filter((e) => e.wk > W.wk);
    W.pend = null;
    today.forEach((e) => runEvent(W, e));
    pullouts(W);
    opened(W, PMC.LIVE).forEach((id) => { if (ORGS[id].every && W.wk % ORGS[id].every === ORGS[id].phase) schedule(W, id); });
    if (isOpen(W, 'ttn')) PMC.leagueWeek(W);
    if (isOpen(W, 'pvh')) PMC.houseWeek(W);
    opened(W, PMC.WORLD).filter((id) => ORGS[id].tryout).forEach((id) => { if ((W.wk + CALL) % 26 === ORGS[id].tryout.offset) callTryout(W, id); });
    if (W.wk % 4 === 0) moves(W);
    PMC.chronicle(W);
    if (!W.fast && W.wk % 26 === 0) tidy(W);
  };

  // ---------------------------------------------------------------- results
  const HOW = { 'Unanimous decision': 'a unanimous decision', 'Split decision': 'a split decision', 'Majority decision': 'a majority decision', KO: 'knockout', TKO: 'TKO', Submission: 'submission', Draw: 'a draw' };
  PMC.how = (h) => HOW[h] || h;

  /* A quick coin weighted by skill, only used to write history before you arrive. */
  function coin(a, b) {
    const p = 1 / (1 + Math.exp(-(ovr(a) - ovr(b)) / 7)), x = r.next();
    if (x > 0.985) return { winner: null, method: 'Draw', round: 3 };
    return { winner: r.next() < p ? 0 : 1, method: r.weighted({ 'Unanimous decision': 48, 'Split decision': 9, TKO: 28, KO: 4, Submission: 11 }), round: 1 + Math.floor(r.next() * 3) };
  }
  const simulate = (W, a, b, org, o) => (W.fast || PMC.testFast ? coin(a, b) : PMC.simBout(PMC.toDef(W, a), PMC.toDef(W, b), { seed: Math.floor(r.next() * 4e9), rules: ORGS[org].rules, ...o }));

  /* Ratings only mean something inside one organization. This compares across them. */
  const level = (PMC.level = (f) => f.rt + (ORGS[f.org] ? ORGS[f.org].lift : 0));

  PMC.applyResult = function (W, a, b, res, o) {
    const org = o.org, pro = !ORGS[org].amateur, stop = /KO|Sub/.test(res.method), exp = 1 / (1 + Math.pow(10, (level(b) - level(a)) / 400));
    const s = res.winner === null ? 0.5 : res.winner === 0 ? 1 : 0;
    const K = (f) => (f.hist.length < 8 ? 56 : 36) * (stop && s !== 0.5 ? 1.15 : 1);
    const da = K(a) * (s - exp), db = K(b) * (exp - s);
    [[a, b, s, da], [b, a, 1 - s, db]].forEach(([f, g, w, d]) => {
      f.rt += d;
      const rec = pro ? f.pro : f.am, won = w === 1, lost = w === 0;
      rec[won ? 0 : lost ? 1 : 2]++;
      if (pro) PMC.tally(W, f, org, won, lost, res.method);
      f.run = won ? Math.max(1, f.run + 1) : lost ? Math.min(-1, f.run - 1) : 0;
      if (won && /KO/.test(res.method)) f.ko++; if (won && res.method === 'Submission') f.sub++;
      if (lost && /KO/.test(res.method)) { f.kod++; f.st[6] = Math.max(15, f.st[6] - 1.6); f.cap[6] = Math.max(15, f.cap[6] - 1.6); }
      f.hype = clamp(f.hype + (won ? (stop ? 9 : 4) + Math.max(0, (0.5 - (f === a ? exp : 1 - exp)) * 14) + (o.title ? 12 : 0) : lost ? -6 : 0), 0, 100);
      f.st[7] = Math.min(97, f.st[7] + 0.25); // every fight teaches
      f.hist.push({ w: W.wk, o: g.id, n: full(g), r: won ? 'W' : lost ? 'L' : 'D', m: res.method, rd: res.round, org, pro, t: o.title ? 1 : 0, s: o.short ? 1 : 0 });
      if (!f.me && f.hist.length > 10) f.hist.shift();
      const hurt = res.dmg ? (res.dmg[f === a ? 0 : 1].head + res.dmg[f === a ? 0 : 1].legs * 0.6) / 28 : 1.5;
      f.rt = Math.round(f.rt * 10) / 10; f.hype = Math.round(f.hype * 10) / 10; f.st[6] = Math.round(f.st[6] * 100) / 100; f.cap[6] = Math.round(f.cap[6] * 10) / 10; // short numbers, small save
      f.free = Math.max(f.free, W.wk + Math.round(7 + hurt + (lost && /KO/.test(res.method) ? 6 : 0)));
      f.last = W.wk; f.book = 0;
    });
    if (s === 0.5) return;
    const w = s ? a : b, l = s ? b : a, odds = s ? exp : 1 - exp;
    if (pro) PMC.shock(W, w, l, odds, org);
    let line = `${full(w)} beat ${full(l)} by ${HOW[res.method]}${stop ? ` in round ${res.round}` : ''}`, kind = 'result', big = false;
    if (o.title) { kind = 'title'; big = true; line += ORGS[org].season ? ' to win the season and a million dollars' : W.champ[org] === w.id ? ' to keep the belt' : ' for the belt'; } else if (odds < 0.37) { kind = 'upset'; line = `Upset: ${line}`; } else if (w.run >= 6) line += `. That is ${w.run} in a row`;
    news(W, `${ORGS[org].short}: ${line}.`, [w.id, l.id], kind, big);
  };

  /* In some places the crowd picks a side. Win there often enough and it can become yours. */
  PMC.adored = (f, org) => f.loc === org || f.hist.filter((h) => h.org === org && h.r === 'W').length >= 4;
  PMC.fightRules = function (org, title, a, b, x5) {
    let R = PMC.rulesFor(org, title); if (x5 && x5.five) R = { ...R, rounds: 5 }; if (x5 && x5.final && org === 'pvh') R = { ...R, rounds: 3 };
    const x = ORGS[org].away ? PMC.adored(a, org) - PMC.adored(b, org) : 0;
    return x ? { ...R, home: x > 0 ? 0 : 1 } : R;
  };

  function runEvent(W, e) {
    PMC.card(W, e);
    if (e.tryout) { if (e.ids.includes(W.me) && e.ok) W.pend = { type: 'tryout', ev: e, step: 0, tests: [] }; else PMC.runTryout(W, e); return; }
    if (e.house) { const b = e.brackets[0]; if (b.alive.includes(W.me)) W.pend = { type: 'bracket', ev: e, br: b }; else PMC.houseRound(W, e, b); return; }
    if (e.brackets) { e.brackets.forEach((b) => (b.ids.includes(W.me) ? (W.pend = { type: 'bracket', ev: e, br: b }) : playBracket(W, e, b))); return; }
    for (const b of e.bouts) {
      const A = F(W, b.a), B = F(W, b.b);
      if (!A || !B || A.org === 'out' || B.org === 'out') continue;
      if (b.a === W.me || b.b === W.me) { if (b.ok) { W.pend = { type: 'bout', ev: e, b }; continue; } A.book = B.book = 0; continue; }
      const res = simulate(W, A, B, e.org, { rules: PMC.fightRules(e.org, b.title, A, B, b), stam: [b.short === b.a ? 86 : 0, b.short === b.b ? 86 : 0] });
      PMC.applyResult(W, A, B, res, { org: e.org, title: b.title, short: b.short });
      PMC.afterBout(W, e, b, A, B, res);
      const w = res.winner === 0 ? A : res.winner === 1 ? B : null;
      if (w && w.org !== e.org && e.org !== 'pvh') sign(W, w, e.org, w.org === 'free' && e.org === 'rbc' ? 'trial' : 'replace');
    }
  }

  /* What a result means beyond the record: belts, league points, the end of the show. Yours go through here too. */
  PMC.afterBout = function (W, e, b, A, B, res) {
    if (e.org === 'pvh') PMC.houseFinal(W, e, b, A, B, res); else if (b.leg || b.po) PMC.leagueResult(W, e, b, A, B, res); else if (b.title) PMC.settleTitle(W, e.org, A, B, res);
  };
  PMC.settleTitle = function (W, org, A, B, res) {
    W.titleWk[org] = W.wk;
    const held = W.champ[org]; if (res.winner === null) { if (held) { W.defences[org]++; PMC.honour(F(W, held), org, 6); } return; }
    const w = res.winner === 0 ? A : B;
    if (held === w.id) { W.defences[org]++; PMC.honour(w, org, 6); } else { W.champ[org] = w.id; W.defences[org] = 0; w.titles = (w.titles || 0) + 1; PMC.honour(w, org, 5); }
  };

  // ---------------------------------------------------------------- brackets: three fights, one weekend
  const heal = (PMC.heal = (d) => ({ head: d.head * 0.55, body: d.body * 0.6, legs: d.legs * 0.75 }));
  PMC.bracketPairs = (b) => { const s = b.alive, n = s.length; return Array.from({ length: n / 2 }, (_, i) => [s[i], s[n - 1 - i]]); };
  /* Plays one round. `mine` is your finished result when you are in it. */
  PMC.bracketRound = function (W, e, b, mine) {
    const next = [];
    for (const [x, y] of PMC.bracketPairs(b)) {
      const A = F(W, x), B = F(W, y), me = x === W.me || y === W.me;
      let res = me ? mine : simulate(W, A, B, e.org, { carry: [b.carry[x], b.carry[y]] });
      if (res.winner === null) res = { ...res, winner: r.next() < 0.5 ? 0 : 1, method: 'Split decision' }; // someone must go through
      const last = b.alive.length === 2;
      if (e.house) PMC.exhibition(W, A, B, res); else PMC.applyResult(W, A, B, res, { org: e.org, title: last && e.final });
      const w = res.winner === 0 ? x : y, l = res.winner === 0 ? y : x;
      if (res.dmg) b.carry[w] = heal(res.dmg[res.winner]);
      next.push(w); b.log.push([w, l, res.method, res.round]);
      if (last) {
        const f = F(W, w); f.bw = W.wk; f.brk = (f.brk || 0) + 1; f.hype = clamp(f.hype + 12, 0, 100);
        if (e.final) { W.champ.nal = w; f.titles = (f.titles || 0) + 1; PMC.season(W, 'nal', f, F(W, l)); news(W, `${full(f)} is the ${PMC.date(W.wk).year} national amateur champion.`, [w], 'title', true); } else news(W, `National: ${full(f)} won three in a weekend to take ${b.name}.`, [w], 'title');
      }
    }
    b.alive = next;
    return next;
  };
  function playBracket(W, e, b) { b.ids.concat().forEach((id) => { if (!F(W, id) || F(W, id).org === 'out') { const s = roster(W, e.org).find((f) => !b.ids.includes(f.id) && !f.me); if (s) { b.ids[b.ids.indexOf(id)] = s.id; } } }); b.alive = b.ids.slice(); while (b.alive.length > 1) PMC.bracketRound(W, e, b); }

  // ---------------------------------------------------------------- matchmaking
  const ready = (W, f, wk) => active(f) && !f.book && f.free <= wk;
  /* Do they even think of you? Saying no too often means the phone goes quiet. */
  const willCall = (W, f, org) => !f.me || (!W.resting && (W.asked || r.next() * 55 < (W.rep[org] === undefined ? 60 : W.rep[org])));

  function schedule(W, org) {
    const O = ORGS[org], wk = W.wk + O.lead, place = r.pick(O.places);
    const pool = roster(W, org).filter((f) => ready(W, f, wk) && willCall(W, f, org));
    const e = { id: W.nid++, org, wk, place };
    // Two unsigned fighters per card get a trial fight. Win it and you have a contract.
    if (org === 'rbc') pool.push(...roster(W, 'free').filter((f) => ready(W, f, wk) && W.wk - f.last > 10 && (!f.me || W.asked) && willCall(W, f, org)).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0) || b.rt - a.rt + (a.last - b.last) * 3).slice(0, 2));
    if (O.guest) guests(W, pool, wk, org);
    if (O.brackets) {
      const fin = wk % 52 >= 45 && wk % 52 <= 48;
      e.final = fin;
      const wait = (f) => (W.wk - f.last) / 6 + r.next() * 2 + (f.me && W.asked ? 50 : 0);
      let pick = fin ? PMC.ranking(W, 'nal').filter((f) => pool.includes(f)).slice(0, 8) : pool.sort((a, b) => wait(b) - wait(a)).slice(0, O.brackets * 8);
      if (pick.length < 8) return;
      pick.length -= pick.length % 8;
      pick.sort((a, b) => b.rt + r.next() * 40 - a.rt - r.next() * 40);
      e.brackets = [];
      for (let i = 0; i < pick.length; i += 8) {
        const s = pick.slice(i, i + 8).sort((a, b) => b.rt - a.rt);
        e.brackets.push({ name: fin ? 'the National Finals' : `Bracket ${'ABCD'[i / 8]}`, ids: s.map((f) => f.id), alive: s.map((f) => f.id), carry: {}, log: [], ok: !s.some((f) => f.me) });
        s.forEach((f) => (f.book = wk));
      }
    } else {
      e.bouts = [];
      if (O.belt) titleShot(W, e, pool, wk, org);
      const wait = (f) => (W.wk - f.last) / 7 + r.next() * 2 + (f.me && W.asked ? 50 : 0) + (f.hype > 50 ? 0.5 : 0) + (f.org !== org && f.org !== 'free' ? 40 : 0);
      const queue = pool.filter((f) => !f.book).sort((a, b) => wait(b) - wait(a)).slice(0, Math.floor(O.bouts * 2.6));
      fillCard(W, e, queue, org, O.bouts);
    }
    W.events.push(e);
    if (W.onCard) W.onCard = 0;
    PMC.onSchedule && PMC.onSchedule(W, e);
  }
  function fillCard(W, e, queue, org, n) {
      while (e.bouts.length < n && queue.length > 1) {
        const a = queue.shift();
        const best = queue.map((b) => ({ b, ...judge(W, a, b, org) })).sort((x, y) => y.v - x.v)[0];
        if (!best || best.v < -3.2) { continue; }
        queue.splice(queue.indexOf(best.b), 1);
        book(W, e, a, best.b, best.why, best.fav);
      }
  }

  /* Kaizen has no tryouts. It puts outsiders on its own cards and sees what happens. */
  function guests(W, pool, wk, org) {
    const me = F(W, W.me), asked = W.apply === org && me && ready(W, me, wk);
    const list = PMC.ABROAD.concat('free').flatMap((x) => roster(W, x)).filter((f) => ready(W, f, wk) && (f.me ? asked && PMC.canLeave(W, f, org) : f.org !== 'free' && f.hype > 34 && f.run > 1 && W.champ[f.org] !== f.id))
      .map((f) => ({ f, v: PMC.tape(W, f, org) + r.next() * 1.2 + (f.me ? 0.8 : 0) })).filter((x) => x.v > 2.6).sort((a, b) => b.v - a.v).slice(0, 2).map((x) => x.f);
    pool.push(...list);
    if (asked) { W.apply = null; if (!list.includes(me)) PMC.onTurnedDown && PMC.onTurnedDown(W, org); }
  }
  /* An exclusive contract means nobody else can have you until it runs out. */
  /* Small organizations never hold you back from the two at the top, and the majors never from Apex. */
  PMC.clause = (from, to) => (ORGS[from].tier === 3 ? PMC.TOP.includes(to) : (from === 'kzn' || from === 'lcc') && to === 'apx');
  PMC.canLeave = (W, f, to) => !f.me || !W.deal || W.deal.org !== f.org || W.deal.out || W.deal.left < 1 || PMC.clause(f.org, to);

  function book(W, e, a, b, why, fav, extra) {
    const x = { a: a.id, b: b.id, why, fav: fav || 0, ok: !a.me && !b.me, ...extra };
    a.book = b.book = e.wk; e.bouts.push(x);
    return x;
  }

  /* What a matchmaker is thinking when he puts two names together. The biggest reason is the one you get told. */
  function judge(W, a, b, org) {
    const gap = Math.abs(level(a) - level(b)), past = met(a, b);
    if (a.gym === b.gym || (a.org !== org && b.org !== org)) return { v: -99 };
    if (past.length > 2 || past.some((h) => W.wk - h.w < 45)) return { v: -99 };
    const m = { even: 0.29 };
    let fav = 0;
    const young = (f, g) => f.hype > 24 && PMC.age(W, f) < 25 && f.run > 1 && g.rt < f.rt - 15 && g.rt > f.rt - 170 && (g.run < 1 || PMC.age(W, g) > PMC.age(W, f) + 3);
    if (young(a, b)) { m.prospect = 0.9; fav = a.id; } else if (young(b, a)) { m.prospect = 0.9; fav = b.id; }
    if (a.run < 0 && b.run < 0) m.rebound = 0.45;
    if (a.run > 1 && b.run > 1) m.streak = 0.5;
    if (['brawler', 'kick', 'boxer'].includes(a.kind) && ['brawler', 'kick', 'boxer'].includes(b.kind)) m.brawl = 0.3;
    if ((a.kind === 'wrest' || a.kind === 'bjj') !== (b.kind === 'wrest' || b.kind === 'bjj')) m.clash = 0.24;
    if (past.length) m.rematch = past.length === 2 && past[0].r !== past[1].r ? 0.6 : 0.3;
    if (W.call && ((a.me && b.id === W.call) || (b.me && a.id === W.call))) m.callout = 1.6;
    if (a.org === 'free' || b.org === 'free') m.trial = 1.2;
    if (gap > 130) m.fill = 0.6;
    if (ORGS[org].guest && (a.org !== org || b.org !== org) && !m.trial) { m.guest = 0.3; fav = 0; }
    const why = m.guest ? 'guest' : Object.keys(m).reduce((x, y) => (m[x] >= m[y] ? x : y));
    // Beginners meet beginners, and boys do not fight men, if anyone else is around.
    const n = (f) => f.am[0] + f.am[1] + f.am[2] + (f.pro[0] + f.pro[1]) * 2, few = Math.min(n(a), n(b)), ages = [PMC.age(W, a), PMC.age(W, b)];
    let green = few < 5 ? Math.min(2.6, Math.max(0, Math.abs(n(a) - n(b)) - 2) * (0.34 - few * 0.05)) : 0;
    if (Math.min(...ages) < 18) green += Math.max(0, Math.abs(ages[0] - ages[1]) - 2) * 0.35;
    return { v: Object.values(m).reduce((s, x) => s + x, 0) - gap / (m.prospect ? 75 : 55) - green + r.next() * 0.5, why, fav: why === 'prospect' ? fav : 0 };
  }

  function titleShot(W, e, pool, wk, org) {
    const list = PMC.ranking(W, org), c = F(W, W.champ[org]);
    if (c && c.org !== org) W.champ[org] = null;
    const champ = c && c.org === org ? c : null, can = list.filter((f) => f !== champ && pool.includes(f) && !f.book).slice(0, 5), vote = ORGS[org].vote;
    const set = W.events.some((x) => x.org === org && x.bouts && x.bouts.some((b) => b.title)); // one belt, one fight for it at a time
    if (vote) can.sort((a, b) => b.hype - a.hype); // the crowd picks, and it does not read rankings
    if (!set && champ && pool.includes(champ) && wk - (W.titleWk[org] || 0) > 13 && can.length) {
      const ch = can.find((f) => f.gym !== champ.gym && f.run > 0 && !met(f, champ).some((h) => W.wk - h.w < 26));
      if (ch) { book(W, e, champ, ch, vote ? 'vote' : 'title', 0, { title: true }); return; }
    } else if (!set && !champ && can.length > 1) { const [a, b] = can; if (a.gym !== b.gym) { book(W, e, a, b, 'vacant', 0, { title: true }); return; } }
    if (can.length > 2 && r.next() < 0.5) { const [a, b] = can.slice(1); if (a.gym !== b.gym && !met(a, b).some((h) => W.wk - h.w < 30)) book(W, e, a, b, 'contender', 0, ORGS[org].top ? { five: true } : null); }
  }

  /* People get hurt in training. Somebody has to fill the hole, sometimes with a week to prepare. */
  const minor = (W, x, y) => Math.min(PMC.age(W, x), PMC.age(W, y)) < 18 && Math.abs(PMC.age(W, x) - PMC.age(W, y)) > 3;
  function pullouts(W) {
    for (const e of W.events) {
      if (e.wk !== W.wk + (ORGS[e.org].tier > 2 ? 2 : 1) || !e.bouts || e.org === 'pvh') continue;
      for (const b of e.bouts.slice()) {
        if (b.po) continue; // nobody pulls out of a playoff
        const f = [F(W, b.a), F(W, b.b)].find((x) => !x || !active(x) || (!x.me && r.next() < 0.022));
        if (!f) continue;
        const stay = F(W, b.a) === f ? F(W, b.b) : F(W, b.a);
        f.book = 0; f.free = W.wk + 6 + Math.floor(r.next() * 10);
        const why = r.pick(['a broken hand', 'a bad knee', 'a rib injury', 'a staph infection', 'a cut in sparring', 'a missed medical']);
        news(W, `${ORGS[e.org].short}: ${full(f)} is out with ${why}.`, [f.id], 'injury');
        e.bouts.splice(e.bouts.indexOf(b), 1);
        const open = e.org === 'rbc' ? roster(W, 'free').concat(roster(W, 'nal').filter((x) => PMC.age(W, x) >= 18 && x.hype > 22), roster(W, 'rbc')) : ORGS[e.org].tier > 2 ? roster(W, e.org).concat(PMC.FEED[e.org].flatMap((o) => roster(W, o)).filter((x) => x.hype > 34 && x.run > 0 && PMC.canLeave(W, x)), roster(W, 'free')) : roster(W, e.org);
        const cand = open.filter((x) => x !== stay && ready(W, x, e.wk) && x.gym !== stay.gym && willCall(W, x, e.org) && !met(x, stay).some((h) => W.wk - h.w < 30))
          .map((x) => ({ x, v: -Math.abs(level(x) - level(stay)) / 60 + r.next() * 1.6 + (x.me ? 0.5 : 0) - (minor(W, x, stay) ? 1.8 : 0) })).sort((p, q) => q.v - p.v)[0];
        if (!cand || cand.v < -3.5) { stay.book = 0; if (stay.me) PMC.onFallout && PMC.onFallout(W, e, null, f, why); continue; }
        const nb = book(W, e, stay, cand.x, 'short', 0, { short: cand.x.id, out: full(f), hurt: why, leg: b.leg, five: b.five });
        if (stay.me) { nb.ok = false; PMC.onFallout && PMC.onFallout(W, e, nb, f, why); } else if (cand.x.me) PMC.onOffer && PMC.onOffer(W, e, nb);
        else if (cand.x.org !== e.org && e.org === 'rbc') sign(W, cand.x, e.org, 'replace', stay);
      }
    }
  }

  // ---------------------------------------------------------------- signings, cuts, retirements
  const sign = (PMC.sign = function (W, f, org, cause) {
    if (W.champ[f.org] === f.id) W.champ[f.org] = null;
    const from = f.org, worth = level(f) - 1000; f.org = org; f.cut = 0; f.since = W.wk; f.run = Math.max(0, f.run);
    if (org === 'rbc') f.rt = 1000 + (f.rt - 1000) * (from === 'nal' ? 0.45 : 0.6) - (from === 'nal' ? 20 : 0);
    if (ORGS[org].tier > 2) f.rt = from === 'rbc' || from === 'nal' ? 1000 + (f.rt - 1000) * 0.35 - 10 : 1000 + clamp((worth - ORGS[org].lift) * 0.6, -45, 90);
    if (org === 'nal' && from === 'byc') f.rt = 1000 + (f.rt - 1000) * 0.45 - 25;
    const why = { bracket: 'after winning a National bracket', streak: `on a ${f.run}-fight win streak`, finish: 'after a run of finishes', gym: 'on a teammate\'s word', replace: 'as a late replacement', form: 'after a strong year', again: 'for a second chance', trial: 'by winning a trial fight', tryout: 'after a tryout', champ: 'as a champion', market: 'as a free agent', guest: 'after a guest fight', draft: 'in the winter draft', house: 'by winning The Proving House', house2: 'after his run on The Proving House', call: 'to fill a place at the top', hot: 'on the strength of his fights' }[cause] || '';
    if (org !== 'byc') news(W, `${full(f)} joins ${ORGS[org].name}${why ? ' ' + why : ''}.`, [f.id], 'sign');
  });

  /* Every signing has a cause. The same list decides about you. */
  PMC.causeFor = function (W, f, org, list) {
    const team = list || roster(W, org);
    // Short rosters are less picky.
    const need = clamp(1 - team.length / ORGS[org].size, 0, 0.5) * 2;
    const recent = f.hist.slice(-6), wins = recent.filter((h) => h.r === 'W').length, stops = recent.filter((h) => h.r === 'W' && /KO|Sub/.test(h.m)).length;
    if (org === 'nal') {
      if (f.am[0] + f.am[1] + f.am[2] < 3 || wins < 2 || f.run < 1) return null;
      const v = (f.rt - 1000) / 40 + f.hype / 30 + wins * 0.3;
      return v < 1.5 - need * 1.5 ? null : { v, why: f.run >= 4 ? 'streak' : stops >= 3 ? 'finish' : 'form' };
    }
    if (PMC.age(W, f) < 18) return null;
    if (f.org === 'free') { const v = (f.rt - 960) / 50; return v > 0.8 - need && W.wk - f.last > 10 ? { v, why: 'again' } : null; }
    let v = (f.rt - 1000) / 45 + f.hype / 28, why = 'form', best = 0;
    const bump = (n, k) => { v += n; if (n > best) { best = n; why = k; } };
    if (f.bw && W.wk - f.bw < 14) bump(1.6, 'bracket');
    if (stops >= 3) bump(0.9, 'finish');
    if (f.run >= 5) bump(0.8, 'streak');
    if (team.some((g) => g.gym === f.gym && (W.champ.rbc === g.id || g.rt > 1090))) bump(0.9, 'gym');
    return v < 3.4 - need * 1.6 || f.run < 1 ? null : { v, why };
  };

  // ---------------------------------------------------------------- tryouts: called six weeks ahead, settled in a day
  const CALL = 6;
  PMC.nextTryout = (W, org) => { const at = ORGS[org].tryout.offset, n = (((at - W.wk) % 26) + 26) % 26; return W.wk + (n || 26); };
  PMC.fits = (f, org) => ORGS[org].love[f.kind] || 0;

  /* What scouts see on tape. Below 1.2 nobody writes back. */
  PMC.tape = (W, f, org) => (f.rt - 1000) / 45 + f.hype / 30 + clamp(f.run, -2, 4) * 0.25 + PMC.fits(f, org) * 0.8 + (ORGS[org].guest ? f.hist.slice(-6).filter((h) => h.r === 'W' && /KO|Sub/.test(h.m)).length * 0.25 : 0) + (f.org === 'free' ? -0.4 : W.champ[f.org] === f.id ? 1 : 0);
  function callTryout(W, org) {
    const O = ORGS[org], wk = W.wk + CALL;
    const big = O.tier > 3, can = PMC.FEED[org].concat('free').flatMap((x) => roster(W, x)).concat([F(W, big ? W.champ.rbc : W.champ.nal)].filter(Boolean)).filter((f) => ready(W, f, wk) && f.loc !== org && PMC.age(W, f) >= 18 && PMC.canLeave(W, f) && (!f.me || !W.resting) && (!big || f.me || W.champ[f.org] !== f.id || f.org === 'rbc'));
    const list = can.map((f) => ({ f, v: PMC.tape(W, f, org) + r.next() * 1.4 + (f.me && W.apply === org ? 1 : 0) })).filter((x) => x.v > 1.7).sort((a, b) => b.v - a.v).slice(0, 8).map((x) => x.f);
    const me = F(W, W.me), mine = W.apply === org; if (mine) W.apply = null;
    if (list.length >= 4) {
      const e = { id: W.nid++, org, wk, place: r.pick(O.places), tryout: true, ids: list.map((f) => f.id), ok: !list.includes(me) };
      list.forEach((f) => (f.book = wk)); W.events.push(e);
      if (list.includes(me)) { PMC.onTryout && PMC.onTryout(W, e, mine); return; }
    }
    if (mine && me) PMC.onTurnedDown && PMC.onTurnedDown(W, org);
  }

  /* Three marks out of ten. Each organization cares about different things. */
  PMC.marks = function (org, tests) {
    const m = (v) => Math.round(clamp(v, 0, 10)), avg = (fn) => tests.reduce((s, t) => s + fn(t.res.stats[t.i], t.res.stats[1 - t.i], t), 0) / tests.length;
    const won = (t) => t.res.winner === t.i, lost = (t) => t.res.winner === 1 - t.i, stop = (t) => /KO|Sub/.test(t.res.method);
    if (org === 'nfn') return [m(avg((s) => (s.reads / Math.max(1, s.exchanges)) * 17)), m(avg((s, o) => 5 + (s.dmg - o.dmg) / 9)), m(avg((s, o, t) => 3 + s.stam / 16 - s.cards * 3 - (lost(t) && stop(t) ? 3 : 0)))];
    if (org === 'vfc') return [m(avg((s, o, t) => (won(t) ? 9 : lost(t) ? 3 : 5))), m(avg((s, o) => (s.landed + o.landed) * 0.35 + (s.kd + o.kd) * 2 + s.subs * 1.5)), m(avg((s, o, t) => (won(t) && stop(t) ? 11 - t.res.round : lost(t) && stop(t) ? 0 : 2 + s.dmg / 28)))];
    if (org === 'lcc') return [m(avg((s, o) => 4.5 + (s.landed - o.landed) * 0.7 + s.kd * 2)), m(avg((s) => s.dmg / 7)), m(avg((s, o, t) => 1 + s.stam / 14 + (won(t) ? 2 : 0) - (lost(t) && stop(t) ? 5 : 0)))];
    if (org === 'sws') return [m(avg((s, o) => s.td * 3.5 + s.control / 22 - o.td)), m(avg((s) => ((s.thrown + s.tdTry * 1.3) / Math.max(1, s.exchanges)) * 6 + s.stam / 25)), m(avg((s, o, t) => (won(t) ? (stop(t) ? 10 : 8) : lost(t) ? (stop(t) ? 1 : 3) : 5)))];
    return [m(avg((s, o, t) => (won(t) ? (stop(t) ? 10 : 7) : lost(t) ? (stop(t) ? 1 : 4) : 5))), m(avg((s) => s.subs * 3.5 + s.td * 2.5 + s.kd * 3 + s.control / 60)), m(avg((s, o, t) => (lost(t) && stop(t) ? 2 : 4 + o.dmg / 11 + s.thrown / 5)))];
  };

  /* Who a hopeful faces. Costa puts you in with a local, the others with each other. */
  PMC.tryoutFoe = function (W, e, id, step) {
    if (ORGS[e.org].tryout.foe === 'peer') { const n = e.ids.length, i = e.ids.indexOf(id), j = (i + (n >> 1) + step) % n; return F(W, e.ids[j === i ? (j + 1) % n : j]); }
    const l = roster(W, e.org).filter((f) => f.loc && !f.me).sort((a, b) => a.rt - b.rt); return l[(e.id * 7 + e.ids.indexOf(id) * 5) % Math.max(1, Math.ceil(l.length * 0.5))];
  };
  PMC.tryoutRules = (org) => { const O = ORGS[org]; return { ...O.rules, rounds: O.tryout.rounds, seconds: O.tryout.seconds }; };
  PMC.runTryout = function (W, e, mine) {
    const O = ORGS[e.org], T = O.tryout, rows = [];
    if (W.fast) { e.ids.map((id) => F(W, id)).filter((f) => f && active(f)).sort((a, b) => PMC.tape(W, b, e.org) - PMC.tape(W, a, e.org)).forEach((f, i) => { f.book = 0; if (i < 2 && roster(W, e.org).length < O.size) sign(W, f, e.org, 'tryout'); }); return null; }
    e.ids.map((id) => F(W, id)).filter((f) => f && active(f)).forEach((f) => {
      let tests = f.me ? mine : null;
      if (!tests) {
        tests = []; let carry = null;
        for (let k = 0; k < T.fights; k++) { const o = PMC.tryoutFoe(W, e, f.id, k), res = PMC.simBout(PMC.toDef(W, f), PMC.toDef(W, o), { seed: Math.floor(r.next() * 4e9), rules: PMC.tryoutRules(e.org), carry: [carry, null] }); carry = PMC.heal(res.dmg[0]); tests.push({ i: 0, res }); }
      }
      const marks = PMC.marks(e.org, tests); rows.push({ id: f.id, name: full(f), marks, total: marks[0] + marks[1] + marks[2], me: !!f.me });
      f.book = 0; f.free = Math.max(f.free, W.wk + 3);
    });
    rows.sort((a, b) => b.total - a.total);
    const slots = clamp(O.size + 2 - roster(W, e.org).length, 1, 3);
    rows.forEach((x, i) => { x.ok = i < slots && x.total >= (O.tier > 4 ? 18 : 15); if (x.ok && !x.me) sign(W, F(W, x.id), e.org, 'tryout'); });
    return { rows, slots };
  };

  function moves(W) {
    // Champions and hot names do not queue for tryouts.
    const star = roster(W, 'rbc').filter((f) => !f.book && (W.champ.rbc === f.id ? (W.defences.rbc || 0) >= 1 : f.hype > 55 && f.run >= 4) && (!f.me || !W.resting));
    for (const f of star) if (r.next() < 0.14) {
      const w = {}; opened(W, PMC.ABROAD).forEach((o) => { if (roster(W, o).length < ORGS[o].size + 3) w[o] = 0.5 + PMC.fits(f, o); });
      if (!Object.keys(w).length) continue;
      const org = r.weighted(w), why = W.champ.rbc === f.id ? 'champ' : 'hot'; f.me ? PMC.onInvite && PMC.onInvite(W, org, why) : sign(W, f, org, why);
    }
    // The next steps up. Belts and long streaks open doors; nobody up here queues.
    const climb = (from, need, odds, to) => {
      for (const f of from.flatMap((o) => roster(W, o))) {
        if (f.book || (f.me && W.resting) || !(W.champ[f.org] === f.id ? W.defences[f.org] >= need[0] : f.hype > need[1] && f.run >= need[2]) || r.next() > (f.me ? odds * 1.5 : odds)) continue;
        const belt = W.champ[f.org] === f.id, w = {}; opened(W, Object.keys(to)).forEach((o) => { if (roster(W, o).length < ORGS[o].size + 3 && f.loc !== o && (to[o] >= 0.5 || belt)) w[o] = to[o] + PMC.fits(f, o); });
        if (!Object.keys(w).length) continue;
        const org = r.weighted(w), why = belt ? 'champ' : 'hot'; f.me ? PMC.onInvite && PMC.onInvite(W, org, why) : sign(W, f, org, why);
      }
    };
    climb(PMC.ABROAD, [1, 52, 3], 0.11, { kzn: 0.5, lcc: 0.5, vfc: 0.3, apx: 0.12 });
    climb(PMC.MAJOR, [1, 55, 3], 0.11, { vfc: 0.5, apx: 0.6 });
    climb(['vfc'], [2, 58, 4], 0.09, { apx: 1 });
    // The two at the top never wait for somebody to walk in.
    for (const org of opened(W, PMC.TOP)) {
      const n = Math.min(2, ORGS[org].size - 3 - roster(W, org).length); if (n < 1) continue;
      const list = PMC.FEED[org].flatMap((o) => roster(W, o)).filter((f) => !f.book && f.run > 0 && f.rt > 1012 && PMC.age(W, f) < 35 && f.hist.length > 4 && W.champ[f.org] !== f.id && !(f.me && W.resting)).sort((a, b) => level(b) + b.hype * 0.6 - level(a) - a.hype * 0.6).slice(0, n);
      for (const f of list) f.me ? PMC.onInvite && PMC.onInvite(W, org, 'call') : sign(W, f, org, 'call');
    }
    // Good men without a contract do not stay that way.
    for (const f of roster(W, 'free')) {
      if (f.me || f.book || r.next() > 0.22) continue;
      const org = opened(W, PMC.WORLD).reverse().find((o) => o !== 'ttn' && o !== f.cut && level(f) - 1000 > ORGS[o].lift - (ORGS[o].tier > 4 ? 0 : 35) && roster(W, o).length < ORGS[o].size - 1);
      if (org) sign(W, f, org, 'market');
    }
    // up
    for (const [org, from] of [['rbc', ['nal', 'free']], ['nal', ['byc']]]) {
      const team = roster(W, org), slots = Math.min(9, ORGS[org].size - team.length);
      const list = from.flatMap((x) => roster(W, x)).filter((f) => !f.book && (!f.me || !W.resting)).map((f) => ({ f, c: PMC.causeFor(W, f, org, team) })).filter((x) => x.c).sort((a, b) => b.c.v - a.c.v).slice(0, Math.max(0, slots));
      for (const { f, c } of list) f.me ? PMC.onInvite && PMC.onInvite(W, org, c.why) : sign(W, f, org, c.why);
    }
    // out
    const cuts = [], gone = {};
    for (const f of Object.values(W.f)) {
      if (!active(f) || f.book) continue;
      const age = PMC.age(W, f), champ = Object.values(W.champ).includes(f.id);
      if (f.org === 'rbc' && !champ && f.rt < 1010 && (f.run <= -3 || (f.hist.slice(-5).filter((h) => h.r === 'L').length >= 4 && f.hist.length >= 5))) {
        f.org = 'free'; f.since = W.wk; cuts.push(f);
        if (f.me && PMC.onCut) PMC.onCut(W, 'rbc'); continue;
      }
      if (ORGS[f.org].tier > 2 && f.org !== 'ttn' && !champ && ((f.rt < 995 && (f.run <= -3 || (f.hist.length >= 5 && f.hist.slice(-5).filter((h) => h.r === 'L').length >= 4))) || (ORGS[f.org].tier > 4 && f.run <= -2 && f.rt < 1005 && !(PMC.rankOf(W, f) <= (ORGS[f.org].top ? 15 : 25))))) {
        const org = f.org; (gone[org] = gone[org] || []).push(f);
        if (f.loc === org) leave(W, f, 'home'); else letGo(W, f);
        if (f.me && PMC.onCut) PMC.onCut(W, org); continue;
      }
      if (f.org === 'nal' && f.run <= -3 && f.rt < 990) { f.org = 'byc'; f.since = W.wk; f.run = 0; if (f.me && PMC.onCut) PMC.onCut(W, 'nal'); continue; }
      if (f.me) continue;
      let p = f.org === 'free' ? (W.wk - f.last > 40 ? 0.12 : 0.02) : 0;
      if (age > 33) p += (age - 33) * 0.012 + (f.run < -1 ? 0.03 : 0);
      if (f.kod >= 5) p += 0.04;
      if (ORGS[f.org].amateur) p += (age > 23 ? (age - 23) * 0.014 : 0) + (f.run <= -4 ? 0.12 : 0) + (f.hist.length > 6 && f.rt < 930 ? 0.03 : 0);
      if (r.next() < p) { if (champ) for (const k in W.champ) if (W.champ[k] === f.id) W.champ[k] = null; leave(W, f, 'retired'); if (f.pro[0] + f.pro[1] > 9) news(W, `${full(f)} retires at ${age}, ${PMC.record(f)} as a professional.`, [f.id], 'retire'); }
    }
    const mates = (f) => (f.me ? 2 : F(W, W.me) && f.gym === F(W, W.me).gym ? 1 : 0);
    cuts.sort((a, b) => mates(b) - mates(a) || b.rt - a.rt);
    if (cuts.length === 1) news(W, `${full(cuts[0])} has been cut by Rust Belt after ${cuts[0].run <= -3 ? 'three straight losses' : 'four losses in five'}.`, [cuts[0].id], 'cut');
    else if (cuts.length) news(W, `Rust Belt cuts ${cuts.length} fighters: ${cuts.length < 4 ? cuts.slice(0, -1).map(full).join(', ') + ' and ' + full(cuts[cuts.length - 1]) : cuts.slice(0, 3).map(full).join(', ') + ` and ${cuts.length - 3} more`}.`, cuts.map((f) => f.id), 'cut');
    for (const org in gone) news(W, `${ORGS[org].name} releases ${gone[org].length < 3 ? gone[org].map(full).join(' and ') : `${gone[org].slice(0, 2).map(full).join(', ')} and ${gone[org].length - 2} more`}.`, gone[org].map((f) => f.id), 'cut');
    // new faces
    // Small local shows feed Rust Belt too, when it is short of men.
    for (let k = Math.min(3, 112 - roster(W, 'rbc').length); k > 0; k--) join(W, { org: 'rbc', age: 20 + Math.floor(r.next() * 8), pot: clamp(66 + r.gauss() * 7.5, 48, 90) });
    // Now and then an Olympic medal turns professional and starts near the top.
    if (isOpen(W, 'vfc') && r.next() < 0.3 && roster(W, 'vfc').length < ORGS.vfc.size) { const f = join(W, { org: 'vfc', age: 23 + Math.floor(r.next() * 4), pot: clamp(83 + r.gauss() * 5, 72, 95), kind: r.weighted({ wrest: 5, bjj: 2, boxer: 2, kick: 1 }) }); news(W, `${full(f)} leaves ${{ wrest: 'Olympic wrestling', bjj: 'the grappling world championships', boxer: 'Olympic boxing', kick: 'world class kickboxing' }[f.kind]} behind and signs with Vanguard FC.`, [f.id], 'sign'); }
    opened(W, PMC.WORLD).filter((org) => ORGS[org].locals).forEach((org) => { const up = ORGS[org].tier > 3; let k = Math.min(3, ORGS[org].size - (up ? 6 : 4) - roster(W, org).length); while (k-- > 0) join(W, { org, loc: org, age: (up ? 21 : 19) + Math.floor(r.next() * 7), pot: clamp((up ? 75 : 70) + r.gauss() * 7.5, up ? 60 : 52, 94) }); });
    let n = ORGS.byc.size - roster(W, 'byc').length;
    while (n-- > 0) join(W, { org: 'byc', age: r.next() < 0.7 ? 16 + Math.floor(r.next() * 3) : 19 + Math.floor(r.next() * 5), pot: clamp(60 + r.gauss() * 9, 42, 91) });
  }
  function leave(W, f, how) { f.org = 'out'; f.how = how; f.left = W.wk; f.book = 0; PMC.remember(W, f); }
  /* Released by a big house: he keeps some of his name. */
  function letGo(W, f) { const org = f.org; f.org = 'free'; f.since = W.wk; f.cut = org; f.rt += (ORGS[org].lift - ORGS.free.lift) * 0.5; }

  function life(W) {
    for (const f of Object.values(W.f)) {
      if (!active(f)) continue;
      const age = (W.wk - f.born) / 52;
      PMC.grow(f, 4, age, f.me ? W.focus : null);
      f.hype = Math.max(0, Math.round((f.hype - 0.9) * 10) / 10);
      if (!f.me && !f.book && r.next() < 0.012) f.free = Math.max(f.free, W.wk + 8 + Math.floor(r.next() * 20)); // life happens
    }
  }

  PMC.kit = { ready, willCall, book, judge, fillCard, coin, join, found, leave, letGo, opened };

  /* Forget people who left, unless you know them. */
  function tidy(W) {
    const me = F(W, W.me), known = new Set(me ? me.hist.map((h) => h.o) : []);
    for (const id in W.f) if (W.f[id].org === 'out' && !known.has(+id) && W.wk - W.f[id].left > 26) delete W.f[id];
  }
})(typeof window !== 'undefined' ? window : globalThis);
