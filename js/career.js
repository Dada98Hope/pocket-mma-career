/* Your side of the world: offers, answers, reputation, messages, saving. No drawing here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { ORGS, full, clamp } = PMC;
  const KEY = 'pmc-career-1', LIVE = 'pmc-live-1';
  const me = (W) => W.f[W.me], F = (W, id) => W.f[id];
  const rnd = () => PMC.worldRng();

  const C = (PMC.career = {
    me,

    create(o) {
      const W = o.world || PMC.newWorld(o.seed || (Date.now() ^ (Math.random() * 1e9)) >>> 0), r = rnd();
      const f = PMC.makeFighter(W, r, { age: 16, org: 'byc', kind: o.kind, gym: o.gym, tone: o.tone, hair: o.hair, fn: o.fn, ln: o.ln, nk: o.nk || '', pot: clamp(o.pot || 68 + r.gauss() * 6, 57, 84) });
      f.me = true; f.lie = 0; f.born = W.wk - 16 * 52 - 4; f.rt = 985; f.hype = 0; f.last = W.wk - 8; f.free = W.wk;
      W.f[f.id] = f; W.me = f.id; W.start = W.wk;
      Object.assign(W, { rep: Object.fromEntries(PMC.LIVE.map((o) => [o, 60])), deal: null, market: null, tape: {}, camp: null, apply: null, focus: 'even', inbox: [], earn: 0, resting: false, asked: true, call: null, log: [], year0: f.st.slice() });
      C.startWeight(W, r);
      const g = PMC.GYMS[f.gym];
      say(W, g.coach, `Welcome to ${g.name}. You are sixteen, so we start in the Backyard. No belts there, just people who will hit you back. I have asked around for a fight.`);
      W.news = []; PMC.tick(W);
      return W;
    },

    /* Offers you still have to answer. Time waits for them. */
    open: (W) => W.inbox.filter((m) => m.ask && !m.done),

    advance(W) {
      if (C.open(W).length || W.pend || W.over) return false;
      const mark = W.news[0], f = me(W);
      train(W, f); C.eatWeek(W);
      PMC.tick(W);
      if (!f.book && W.camp) W.camp = null;
      gossip(W, mark);
      if ((W.wk - f.born) % 52 === 0) birthday(W, f);
      doors(W, f); C.market(W);
      if (!f.book && !W.resting && W.wk - f.last > 16 && W.wk % 12 === 0 && !C.open(W).length) {
        const rep = W.rep[f.org === 'free' ? 'rbc' : f.org];
        say(W, coach(W), rep < 40 ? 'The phone has gone quiet. You have said no too many times. Ask for a fight and take what comes.' : f.org === 'free' ? 'Nobody signs a man on the couch. Ask me for a fight and I will get you a trial.' : 'Still nothing. Want me to make some calls?');
      }
      if (PMC.age(W, f) >= 42) C.retire(W, 'The commission will not license you any more.');
      return true;
    },

    /* Run weeks until something needs you. */
    skip(W, max) {
      let n = 0;
      const seen = W.inbox.length ? W.inbox[0].id : 0;
      while (n < (max || 8) && C.advance(W)) { n++; if (W.pend || C.open(W).length || W.inbox.some((m) => m.id > seen && m.big)) break; }
      return n;
    },

    bookedEvent(W) {
      const e = W.events.find((x) => (x.tryout ? x.ok && x.ids.includes(W.me) : x.bouts ? x.bouts.some((b) => (b.a === W.me || b.b === W.me) && b.ok) : x.brackets.some((b) => b.alive.includes(W.me) && b.ok)));
      return e ? { ev: e, bout: e.bouts && myBout(W, e), br: e.brackets && e.brackets.find((b) => b.alive.includes(W.me)) } : null;
    },

    answer(W, m, yes) {
      const f = me(W);
      if (m.done) return; m.done = yes ? 'yes' : 'no'; m.wk2 = W.wk;
      if (m.kind === 'sign') {
        if (yes && m.why === 'renew') { C.signDeal(W, m.deal); W.asked = true; W.rep[m.org] = Math.max(W.rep[m.org], 60); say(W, ORGS[m.org].host, 'Good. Same shirt, new numbers. Let us get you a date.'); } else if (yes) {
          C.open(W).forEach((x) => { if (x.kind === 'sign') { x.done = 'no'; x.wk2 = W.wk; } }); // the others hear about it
          PMC.sign(W, f, m.org, m.why); W.deal = null; W.market = null; if (m.deal) C.signDeal(W, m.deal); W.rep[m.org] = 65; W.asked = true; say(W, ORGS[m.org].host, WELCOME[m.org](f));
        } else { W.rep[m.org] = clamp(W.rep[m.org] - (m.why === 'renew' ? 4 : 12), 0, 100); if (m.why === 'renew') C.goFree(W); else f.noCall = W.wk; }
        return;
      }
      const e = W.events.find((x) => x.id === m.ev);
      if (!e) return;
      const org = e.org, cost = m.kind === 'short' || m.kind === 'tryout' || m.kind === 'house' ? 2 : m.fallout ? 0 : m.title ? 22 : 9;
      if (yes) {
        if (e.tryout) e.ok = true; else if (e.brackets) e.brackets.find((b) => b.ids.includes(W.me)).ok = true; else myBout(W, e).ok = true;
        // A new opponent throws away most of a plan made for the last one.
        if (W.camp && m.fallout) { W.camp.sharp *= W.camp.plan === 'counter' ? 0.4 : 0.8; if (W.camp.plan === 'counter') say(W, coach(W), 'New man, new problems. Half of what we drilled is no use now.'); } else W.camp = { plan: 'weapon', pace: 'steady', sharp: 0, tired: 8, weeks: e.wk - W.wk, knock: null, diet: 'lean', mood: 'quiet' };
        W.rep[org] = clamp(W.rep[org] + (m.kind === 'short' ? 12 : 4), 0, 100); W.asked = false;
      } else { W.rep[org] = clamp(W.rep[org] - cost, 0, 100); W.asked = false; leaveCard(W, e); if (cost > 5 && W.rep[org] < 40) say(W, ORGS[org].host, 'I have other names on my list, you know. They pick up.'); }
    },

    /* Pulling out after saying yes. People remember. */
    pullOut(W) {
      const b = C.bookedEvent(W); if (!b) return;
      const hurt = W.camp && W.camp.knock;
      leaveCard(W, b.ev); W.camp = null; me(W).free = W.wk + (hurt ? 7 : 4);
      W.rep[b.ev.org] = clamp(W.rep[b.ev.org] - (hurt ? 7 : 24), 0, 100);
      say(W, ORGS[b.ev.org].host, hurt ? 'Injuries happen. Send me the doctor\'s note and get well.' : 'I had posters printed. Do not do that to me again.');
    },

    /* Who you are about to fight, once fight night comes. */
    tonight(W) {
      const p = W.pend; if (!p) return null;
      const org = p.ev.org, O = ORGS[org], knock = W.camp && W.camp.knock, hurt = (c) => (knock ? { head: 0, body: 0, legs: 0, ...c, [knock.where]: ((c && c[knock.where]) || 0) + knock.n } : c), opp0 = p.type === 'bout' && F(W, p.b.a === W.me ? p.b.b : p.b.a), kg = opp0 && C.tonightWeight(W, opp0, org), dry = kg ? kg.dry : 0,
        gas = Math.max(40, Math.round((W.camp ? 100 - Math.max(0, W.camp.tired - 25) * 0.4 : 100) - dry * 0.26)), start = gas < 100 ? gas : 0, thin = (c) => (dry > 6 ? { head: 0, body: 0, legs: 0, ...c, head: ((c && c.head) || 0) + dry * 0.12 } : c);
      if (p.type === 'tryout') {
        const T = O.tryout, opp = PMC.tryoutFoe(W, p.ev, W.me, p.step);
        return { org, opp, tryout: T, rules: PMC.tryoutRules(org), stam: [start, 0], carry: [hurt(p.carry || null), null], place: p.ev.place, stage: T.fights > 1 ? `${T.name}, fight ${p.step + 1} of ${T.fights}` : T.name };
      }
      if (p.type === 'bout') {
        const opp = opp0, his = kg && kg.his ? Math.round(100 - kg.his) : 100;
        return { org, opp, title: p.b.title, guest: me(W).org !== org, weight: kg, rules: PMC.fightRules(org, p.b.title, me(W), opp, p.b), stage: p.b.final ? 'The Proving House final' : p.b.po && !p.b.title ? `Titan ${PMC.STAGES.find((x) => x.id === p.b.stage).name.toLowerCase().replace(/s$/, '')}` : '', stam: [p.b.short === W.me ? Math.min(gas, 86) : start, p.b.short === opp.id ? 86 : his < 100 ? his : 0], carry: [thin(hurt(null)), null], place: p.ev.place };
      }
      const pair = PMC.bracketPairs(p.br).find((x) => x.includes(W.me)), opp = F(W, pair.find((x) => x !== W.me)), n = p.br.alive.length;
      return { org, opp, title: n === 2 && p.ev.final, rules: O.rules, stam: [start, 0], carry: [hurt(p.br.carry[W.me] || null), p.br.carry[opp.id] || null], place: p.ev.place, stage: { 8: 'Quarter-final', 4: 'Semi-final', 2: 'Final' }[n], br: p.br };
    },

    /* You and him as the engine sees you tonight, with camp and homework included. */
    corner(W, t) {
      const f = me(W), a = PMC.toDef(W, f), b = PMC.toDef(W, t.opp), c = W.camp, s = c ? c.sharp / 100 : 0, danger = threat(t.opp);
      a.edge = {}; b.edge = {};
      if (c && c.plan === 'weapon') { a[bestOf(f)] = Math.min(99, a[bestOf(f)] + 17 * s); a.power = Math.min(99, a.power + 6 * s); }
      if (c && c.plan === 'counter') a.edge[danger] = 0.26 * s;
      if (c && c.plan === 'engine') { a.cardio = Math.min(99, a.cardio + 17 * s); a.speed = Math.min(98, a.speed + 3 * s); }
      if (c && c.plan === 'film') a.iq = Math.min(98, a.iq + 16 * s);
      C.applyWeight(W, t, a);
      // Professionals do their homework too, unless they were called last week.
      const pro = ORGS[t.org].tier > 1 && !t.tryout && !(W.pend && W.pend.b && W.pend.b.short === t.opp.id);
      const top = ORGS[t.org].top;
      if (pro) b.edge[threat(f)] = top ? 0.1 : 0.07;
      if (c && c.heat && t.org === 'pvh') { b.power = Math.min(98, b.power + c.heat * 3); b.iq = Math.max(15, b.iq - c.heat * 6); } // you made him angry
      return { me: a, him: b, film: pro && (b.iq > 48 || top) && f.hist.length > (top ? 2 : 4) ? W.tape : null };
    },
    /* What he expects from you, if he has watched: your most used move. */
    expects(W, t) { const k = C.corner(W, t).film; if (!k) return null; const n = Object.values(k).reduce((x, y) => x + y, 0), top = PMC.INTENTS.reduce((x, y) => ((k[x] || 0) >= (k[y] || 0) ? x : y)); return n > 7 && k[top] / n > 0.26 ? top : null; },

    /* res is from your side: winner 0 means you. */
    finish(W, res) {
      const t = C.tonight(W), p = W.pend, f = me(W), was = { rank: PMC.rankOf(W, f), hype: f.hype, rt: f.rt };
      const out = { org: t.org, opp: t.opp.id, name: full(t.opp), before: PMC.claimed(t.opp), real: PMC.record(t.opp), pay: 0, lines: [] };
      if (res.used) { W.tape = W.tape || {}; PMC.INTENTS.forEach((k) => (W.tape[k] = (W.tape[k] || 0) * 0.7 + (res.used[k] || 0))); }
      if (p.type === 'tryout') {
        p.tests.push({ i: 0, res: { winner: res.winner, method: res.method, round: res.round, stats: res.stats } }); p.step++;
        out.r = res.winner === 0 ? 'W' : res.winner === 1 ? 'L' : 'D'; out.tryout = true;
        if (p.step < t.tryout.fights) { p.carry = PMC.heal(res.dmg[0]); out.lines.push('Sit down. You are up again in an hour.'); return out; }
        const board = PMC.runTryout(W, p.ev, p.tests), mine = board.rows.find((x) => x.me); W.pend = null; W.camp = null;
        Object.assign(out, { done: true, board, passed: mine.ok, marks: t.tryout.marks });
        f.free = W.wk + Math.round(3 + (res.dmg[0].head + res.dmg[0].legs * 0.6) / 28);
        if (mine.ok) say(W, ORGS[t.org].host, `You scored ${mine.total} out of 30. I have a contract here with your name on it.`, { kind: 'sign', ask: true, big: true, org: t.org, why: 'tryout', ...C.terms(W, t.org) });
        else say(W, coach(W), `${mine.total} out of 30. ${mine.total < 15 ? 'They wanted more.' : 'Good marks, but others had better.'} Your weakest was ${t.tryout.marks[mine.marks.indexOf(Math.min(...mine.marks))].toLowerCase()}. They look again in half a year.`);
        return out;
      }
      if (p.type === 'bout') {
        if (p.b.short === f.id && f.org === 'nal') { PMC.sign(W, f, 'rbc', 'replace'); C.plainDeal(W, 'rbc'); }
        const D = C.purse(W, t.org), win = res.winner === 0, st = res.stats; out.purse = D;
        if (p.scale && p.scale.fine) p.b.fine = true;
        PMC.applyResult(W, f, t.opp, res, { org: t.org, title: t.title, short: p.b.short });
        PMC.afterBout(W, p.ev, p.b, f, t.opp, res);
        if (p.b.leg || p.b.po) season(W, p.b, f, t.opp, res, out);
        if (f.org === t.org && W.deal && t.org !== 'ttn') { W.deal.left--; if (W.deal.left === 1) out.lines.push('One fight left on your contract. Win it and you can name a price.'); }
        if (t.org === 'pvh') {
          const vfc = !win && PMC.roster(W, 'vfc').length < ORGS.vfc.size + 2;
          out.lines.push(win ? 'You won The Proving House. Apex has a contract for you.' : vfc ? 'You lost the final, but Vanguard FC liked what it saw.' : 'So close. The cameras go home, and so do you.');
          if (win || vfc) { out.signOrg = win ? 'apx' : 'vfc'; out.why = win ? 'house' : 'house2'; out.sign = win ? 'You earned it the hard way. Welcome to the top of the sport, if you sign here.' : 'They only wanted the winner. That is their mistake, not mine. Come and fight for me.'; }
        } else if (f.org !== t.org && (ORGS[t.org].tier > 2 || f.org === 'free')) {
          const wild = t.org === 'kzn' && (st[0].kd > 0 || st[0].dmg > 62);
          if (win || wild) { out.lines.push(win ? `${ORGS[t.org].name} wants to sign you.` : 'You lost, but nobody sat down. Kaizen FC wants to sign you anyway.'); out.sign = win ? 'We have seen enough. Sign with us.' : 'You lose like other men win. The crowd wants you back, so I want you back.'; }
          else out.lines.push(f.org === 'free' ? 'No contract. You go back to waiting for the phone.' : 'No contract this time, but they know your name now.');
        }
        W.pend = null;
      } else if (p.ev.house) {
        const pair = PMC.bracketPairs(p.br).find((x) => x.includes(W.me)), n = p.br.alive.length, turn = (r) => (pair[0] === W.me ? r : { ...r, winner: r.winner === null ? null : 1 - r.winner, dmg: [r.dmg[1], r.dmg[0]] });
        PMC.houseRound(W, p.ev, p.br, turn(res)); W.pend = null; W.camp = null;
        const on = p.br.alive.includes(W.me); Object.assign(out, { house: true, done: true, through: on, r: on ? 'W' : 'L', m: res.method, rd: res.round });
        out.lines.push(on ? (n > 4 ? 'You stay in the house. Four men left.' : 'You are in the final. Six weeks, then the whole sport is watching.') : 'You pack your bag. The others watch from the stairs.', 'This one does not go on your record.');
        if (on) W.camp = { plan: 'weapon', pace: 'steady', sharp: 20, tired: Math.min(70, 20 + Math.round((res.dmg[0].head + res.dmg[0].body + res.dmg[0].legs) / 5)), weeks: n > 4 ? 3 : 6, knock: null, diet: 'lean', mood: 'quiet' };
        say(W, coach(W), on ? 'Sleep. Do not read what they write about you. The next one is in a few weeks.' : 'You came out of there with more people knowing your name than went in. We use that.');
        return out;
      } else {
        const pair = PMC.bracketPairs(p.br).find((x) => x.includes(W.me)), flip = pair[0] !== W.me;
        const mine = flip ? { ...res, winner: res.winner === null ? null : 1 - res.winner, dmg: [res.dmg[1], res.dmg[0]] } : res;
        PMC.bracketRound(W, p.ev, p.br, mine);
        out.bracket = true; out.through = p.br.alive.includes(W.me);
        if (!out.through || p.br.alive.length === 1) { while (p.br.alive.length > 1) PMC.bracketRound(W, p.ev, p.br); out.done = true; out.winner = p.br.alive[0]; W.pend = null; }
      }
      if (!W.pend) W.camp = null;
      const h = f.hist[f.hist.length - 1]; out.r = h.r; out.m = h.m; out.rd = h.rd;
      if (out.purse) {
        const D = out.purse, win = h.r === 'W', st = res.stats, sc = p.scale || {}; out.pay = D.show + (win ? D.win : 0) + (t.title ? ORGS[t.org].pay.title : 0);
        if (t.org === 'rbc') { out.tickets = Math.round(25 + f.hype * 4.2 + rnd().next() * 40); out.pay += out.tickets * 14; }
        if (t.org === 'cvt' && win) {
          if (/KO|Sub/.test(h.m)) { out.pay += 5000; out.lines.push('Finish bonus. The crowd throws coins and flowers.'); }
          if (!f.loc && f.hist.filter((x) => x.org === 'cvt' && x.r === 'W').length === 4) out.lines.push('They sing your name now. The crowd is yours.');
        }
        if (t.org === 'kzn' && st && st[0].landed + st[1].landed + (st[0].kd + st[1].kd) * 7 + (st[0].subs + st[1].subs) * 4 > 35) { out.pay += 12000; out.lines.push('Fight of the night. The bonus comes in an envelope.'); }
        if (t.org === 'apx' && win && /KO|Sub/.test(h.m) && rnd().next() < 0.4) { out.pay += 50000; out.lines.push('Performance of the night. Fifty thousand dollars.'); }
        if (sc.fine) { out.pay -= Math.round((D.show + (win ? D.win : 0)) * 0.2); out.lines.push('A fifth of your pay goes to him, because you missed weight.'); }
        if (sc.bonus) { out.pay += Math.round(D.show * 0.25); out.lines.push('You also get part of his pay, because he missed weight.'); }
      }
      W.earn += out.pay;
      if (h.org === 'byc' && t.opp.lie) out.lines.push(`Turns out his real record was ${out.real}, not ${out.before}.`);
      const now = PMC.rankOf(W, f);
      if (now && now !== was.rank && f.org !== 'ttn') out.lines.push(now === 'Champion' ? 'You are the champion.' : `You are now ranked ${now}${suffix(now)} in ${ORGS[f.org].tier > 2 ? '' : 'the '}${ORGS[f.org].short}.`);
      if (h.pro) climb(W, out);
      if (!out.bracket || out.done) after(W, f, t, h);
      W.lb = Math.max(W.lb, t.weight ? t.weight.me - 2 : 0);
      const so = out.signOrg || t.org; if (out.sign) say(W, ORGS[so].host, out.sign, { kind: 'sign', ask: true, big: true, org: so, why: out.why || (f.org === 'free' ? 'trial' : t.org === 'kzn' ? 'guest' : 'replace'), ...C.terms(W, so) });
      if (W.deal && W.deal.org === f.org && W.deal.left < 1) C.contractUp(W);
      return out;
    },

    ask(W) { W.asked = true; W.resting = false; say(W, coach(W), 'I will make some calls. If they put you on the next card, you might not love the opponent.'); },
    callOut(W, id) {
      const f = me(W), g = F(W, id); W.call = id; W.asked = true; W.resting = false;
      PMC.news(W, `${full(f)} calls out ${full(g)}.`, [f.id, id], 'talk');
      say(W, full(g), g.rt - f.rt > 110 ? 'Who are you? Win a few and ask again.' : rnd().pick(['Tell the matchmaker. I will be there.', 'Fine by me. I needed an easy one.', 'Careful what you wish for.']));
      if (g.rt - f.rt > 110) W.call = null;
    },
    /* Send your tape to an organization before its next tryout. */
    doors(W) {
      const f = me(W); if (W.over || ORGS[f.org].tier < 2) return [];
      const tier = ORGS[f.org].tier, lv = PMC.level(f), free = f.org === 'free', a = PMC.age(W, f), show = a >= 19 && a < 32 && PMC.castable(f) ? ['pvh'] : [];
      const list = tier === 2 ? [...PMC.ABROAD, ...(free && lv > 1120 ? PMC.MAJOR : []), ...(free && lv > 1150 ? ['ttn', 'vfc'] : []), ...show] : tier === 3 ? [...PMC.MAJOR, 'ttn', ...show] : tier === 4 ? ['vfc', ...(f.org === 'ttn' ? [] : ['ttn'])] : [];
      const doors = list.map((org) => {
        const O = ORGS[org], G = O.guest, kind = G ? 'guest' : O.show ? 'house' : O.season ? 'draft' : 'tryout';
        const soon = kind === 'guest' ? W.wk + ((O.phase - W.wk) % 4 + 4) % 4 || W.wk + 4 : kind === 'house' ? PMC.nextCast(W) : kind === 'draft' ? W.wk + ((((PMC.DRAFT - W.wk) % 52) + 52) % 52 || 52) : PMC.nextTryout(W, org);
        const wk = kind === 'guest' ? soon + O.lead : kind === 'tryout' && soon - W.wk <= 6 ? soon + 26 : soon, v = PMC.tape(W, f, org) - (G ? 0.7 : 0) + (kind === 'house' ? ORGS[f.org].lift / 110 - 0.9 : kind === 'draft' ? ORGS[f.org].lift / 260 - 0.6 : 0);
        return { org, wk, kind, guest: !!G, sent: W.apply === org, locked: !PMC.canLeave(W, f, org), view: v > 2.2 ? 'You would be on their list.' : v > 1.2 ? 'It is worth sending your tape.' : 'They would not write back yet. Win a few more.' };
      }).sort((x, y) => x.wk - y.wk);
      if (tier > 3 && tier < 6) doors.push({ org: 'apx', wk: 0, kind: 'call', locked: !PMC.canLeave(W, f, 'apx'), view: '' });
      return doors;
    },
    send(W, org) { W.apply = org; say(W, coach(W), `Your tape is on its way to ${ORGS[org].name}. ${org === 'pvh' ? 'They pick eight men for the house in the last week of February.' : org === 'ttn' ? 'They open the pile in December, when the season is over.' : ORGS[org].guest ? 'If they like it, they will put you on one of their next cards as a guest.' : 'If they like it, you will hear about six weeks before the tryout.'}`); },
    PLANS: {
      weapon: { name: 'Sharpen your best weapon', text: 'Your strongest skill gets better for one night.' },
      counter: { name: 'Prepare for him', text: 'Drill the answer to what he does best. Useless if the opponent changes.' },
      engine: { name: 'Build the engine', text: 'More cardio and a little speed. You fade later.' },
      film: { name: 'Watch film', text: 'Clearer reads of what he is about to do.' },
    },
    MOODS: { quiet: ['Keep to yourself', 'You sleep better. Less tired every week.'], friends: ['Watch the others', 'They talk too much at breakfast. You get sharper.'], stir: ['Stir it up', 'More people know your name. Your next opponent comes in angry: he hits harder and thinks less.'] },
    /* Living with the cameras: from move-in until the last fight in the house. */
    inHouse(W) { const b = C.bookedEvent(W); return !!b && !!b.ev.house; },
    PACES: { easy: 'Easy', steady: 'Steady', hard: 'Hard' },
    campView(W) {
      const c = W.camp, b = C.bookedEvent(W); if (!c || !b) return null;
      const left = b.ev.wk - W.wk;
      return { ...c, left, solo: !b.bout, text: c.knock ? `${c.knock.text} You can fight on it, or pull out and they will understand.` : c.tired > 62 ? 'You are running on fumes. Back off or you will get hurt.' : left <= 1 && c.tired > 28 ? 'Last week. Take it easy so you walk in fresh.' : c.sharp > 80 ? 'You are ready. Do not leave it in the gym.' : left > 2 && c.tired < 30 ? 'You have room to push.' : 'Good week. Keep it going.' };
    },
    canCall(W, g) { const f = me(W); return g.org === f.org && g !== f && f.org !== 'nal' && f.org !== 'free' && g.gym !== f.gym && !f.book && !W.over; },

    retire(W, why) { const f = me(W), b = C.bookedEvent(W); if (b) leaveCard(W, b.ev); W.inbox.forEach((m) => { if (m.ask && !m.done) C.answer(W, m, false); }); W.over = { wk: W.wk, why: why || '' }; W.over.sum = C.summary(W); f.org = 'out'; f.how = 'retired'; f.left = W.wk; },

    summary(W) {
      const f = me(W), h = f.hist, best = h.filter((x) => x.r === 'W').map((x) => ({ x, g: PMC.person(W, x.o) })).filter((x) => x.g).sort((a, b) => PMC.goat(b.g).total - PMC.goat(a.g).total || (b.g.rt || 0) - (a.g.rt || 0))[0];
      return { age: PMC.age(W, f), am: f.am.slice(), pro: f.pro.slice(), ko: f.ko, sub: f.sub, titles: f.titles || 0, earn: W.earn, top: W.best || null, last: f.org, best: best ? full(best.g) : null, years: Math.max(1, Math.round((W.wk - W.start) / 52)), goat: C.legacy(W) };
    },

    /* Saves from before the world was finished. P is the sister world whose past they inherit; see annals.js. */
    old: (W) => W.v < 4,
    upgrade(W, P) {
      const old = W.v, f = me(W);
      if (!P) { const b = PMC.pastBuilder(W); while (!b.step()); P = b.end(); }
      if (old < 2) { W.defences = { rbc: W.defences || 0 }; W.titleWk = { rbc: W.titleWk || 0 }; W.tape = {}; W.camp = null; W.apply = null; }
      PMC.graft(W, P); W.v = 4; W.off = []; PMC.joinLeague(W); W.house = null;
      PMC.LIVE.forEach((o) => { if (W.rep[o] === undefined) W.rep[o] = 60; });
      const b = C.bookedEvent(W); if (b && !W.camp) W.camp = { plan: 'weapon', pace: 'steady', sharp: 0, tired: 8, weeks: b.ev.wk - W.wk, knock: null };
      if (old < 3) { // Contracts and the scale arrived in version three. Nobody is punished for not knowing.
        W.market = null; W.deal = null; C.startWeight(W, rnd());
        if (b && b.bout && ORGS[b.ev.org].tier > 1) W.lb = Math.min(W.lb, 162);
        if (W.camp) W.camp.diet = 'lean';
        if (W.pend) W.pend.scale = { done: true, skip: true };
        if (!W.over && ORGS[f.org] && ORGS[f.org].pay) C.plainDeal(W, f.org, 3);
        C.open(W).forEach((m) => { if (m.kind === 'sign' && ORGS[m.org].pay) Object.assign(m, C.terms(W, m.org)); });
      }
      if (!W.over) say(W, coach(W), `The whole sport is open now. Titan League, Vanguard FC, and Apex at the top. There is even a television show that hands out contracts.${old < 3 ? ' Professionals sign real contracts and step on a scale the day before.' : ''} And somebody finally wrote down the history. Look under History, and see who you are chasing.`, { big: true });
    },
    /* The fight in progress lives in its own small save, written after every choice and tap. */
    live(W, t) {
      const id = [W.seed, W.me, W.wk, t.opp.id, W.pend.step || 0, W.pend.br ? W.pend.br.alive.length : 0].join('.');
      const now = { v: 3, perks: [PMC.PERKS[me(W).kind], PMC.PERKS[t.opp.kind]] }; // the style rules it began under go with it, so tuning them never changes a paused fight
      try { const x = JSON.parse(localStorage.getItem(LIVE)); if (x && x.id === id) { if (x.v === 2) x.log = []; return x.log.length ? x : Object.assign(x, now); } } catch (e) {} // no v: begun before styles had rules of their own
      return { id, ...now, seed: (Math.random() * 4e9) >>> 0 || 1, log: [] };
    },
    keepLive(x) { try { localStorage.setItem(LIVE, JSON.stringify(x)); } catch (e) {} },
    dropLive() { try { localStorage.removeItem(LIVE); } catch (e) {} },
    save(W) { if (C.old(W)) return true; PMC.chronicle(W); W.rs = rnd().state(); try { localStorage.setItem(KEY, JSON.stringify(W)); return true; } catch (e) { return false; } },
    load() { try { const s = localStorage.getItem(KEY); if (!s) return null; const W = JSON.parse(s); PMC.setWorldRng(W.rs); PMC.epoch = W.epoch || 2022; return W; } catch (e) { return null; } },
    erase() { try { localStorage.removeItem(KEY); } catch (e) {} },
  });

  const WELCOME = {
    nal: () => 'You are on the list. Brackets are eight men and one weekend. Bring ice.',
    rbc: (f) => (f.pro[0] + f.pro[1] ? 'Welcome back. You know how this works. Sell some tickets.' : 'Contract is signed. You are a professional now, so your record starts at zero. Sell some tickets.'),
    cvt: () => 'Welcome to the coast. They will whistle at you. Win four times here and they will sing for you.',
    nfn: () => 'Welcome. We pay the same, win or lose, so fight well rather than safely. Do not stall.',
    kzn: () => 'Welcome to the ring. Ten minutes in the first round, so breathe. And if a man is on his knees, use yours.',
    lcc: () => 'Welcome. Our doctors test your water, so eat, drink and fight at your real weight. The crowd here knows good striking when it sees it.',
    ttn: () => 'Welcome to the season. Win and you get three points, finish him early and you get more. The table does not care about your name.',
    vfc: () => 'Welcome to Vanguard. You will hear the scores after every round, so no excuses. And be somebody. The crowd votes on who gets the belt.',
    apx: () => 'Welcome to Apex. Everybody here was the best man where he came from. Do not lose twice in a row.',
    sws: () => 'Good. Five rounds, little rest, big throws. If you are tired, he is more tired. Remember that.',
  };
  const bestOf = (f) => ['strike', 'wrestle', 'grapple'].sort((a, b) => PMC.stat(f, b) - PMC.stat(f, a))[0];
  /* The answer to what someone does best: stop the shot, or slip the punch. */
  const threat = (f) => (bestOf(f) === 'strike' ? 'slip' : 'sprawl');
  PMC.bestOf = bestOf;

  /* One week of camp. Hard weeks sharpen you and wear you down. Walk in tired and it shows. */
  function train(W, f) {
    const c = W.camp; if (!c || !f.book) return;
    const r = rnd(), t = c.tired / 100;
    c.sharp = clamp(c.sharp + { easy: 5, steady: 14, hard: 23 }[c.pace] * (1.15 - t * 0.7) * (1 - c.sharp / 260) * { eat: 1, lean: 0.96, strict: 0.85 }[c.diet || 'eat'], 0, 100);
    c.tired = clamp(c.tired + { easy: -24, steady: 5, hard: 18 }[c.pace] + { eat: -2, lean: 1, strict: 5 }[c.diet || 'eat'], 0, 100);
    if (W.house && C.inHouse(W)) {
      if (c.mood === 'friends') c.sharp = clamp(c.sharp + 5, 0, 100); else if (c.mood === 'stir') { c.heat = Math.min(4, (c.heat || 0) + 1); f.hype = clamp(f.hype + 5, 0, 100); if (!c.knock && r.next() < 0.09) { c.knock = { where: 'head', n: Math.round(8 + r.next() * 8), text: 'It came to blows in the kitchen. You have a cut over the eye.' }; say(W, coach(W), 'I saw the episode. We all saw the episode. Save it for the cage.', { big: true }); } } else c.tired = clamp(c.tired - 7, 0, 100);
    }
    if (!c.knock && r.next() < { easy: 0, steady: 0.004 + t * t * 0.04, hard: 0.01 + t * t * 0.11 }[c.pace]) {
      const k = r.pick([['legs', 'You tweaked your knee.'], ['legs', 'Your ankle is swollen.'], ['body', 'You cracked a rib in sparring.'], ['head', 'You got cut over the eye in sparring.']]);
      c.knock = { where: k[0], n: Math.round(12 + r.next() * 16), text: k[1] };
      say(W, coach(W), `${k[1]} You can fight on it, but he will find it. Or we pull out, and they will understand.`, { big: true });
    }
  }

  C.kit = { say: (...a) => say(...a), coach: (W) => coach(W) };
  const suffix = (PMC.suffix = (n) => (n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
  const coach = (W) => PMC.GYMS[me(W).gym].coach;
  function say(W, from, text, extra) { W.inbox.unshift({ id: W.nid++, wk: W.wk, from, text, ...extra }); while (W.inbox.length > 60) W.inbox.pop(); }
  const myBout = (W, e) => e.bouts.find((b) => b.a === W.me || b.b === W.me);

  /* What tonight did to your season. */
  function season(W, b, f, o, res, out) {
    if (b.leg) { const n = PMC.table(W).indexOf(f) + 1, p = PMC.points(W, f.id); if (f.org === 'ttn') out.lines.push(`${b.fine ? 'One point off for missing weight. ' : ''}You have ${p} point${p === 1 ? '' : 's'} and stand ${n}${suffix(n)}. ${n < 9 ? 'The top eight go to the playoffs.' : n > 24 ? 'The bottom eight lose their places.' : 'You need the top eight.'}`); return; }
    const on = W.league.next[b.slot] === f.id;
    out.lines.push(b.fine ? 'Too heavy for the playoffs means out of the playoffs. He goes through.' : b.stage === 'final' ? (on ? (f.titles > 1 && f.o.ttn && f.o.ttn[5] > 1 ? 'You are the Titan League champion again. That is another million.' : 'You are the Titan League champion, and a millionaire.') : 'One fight short of a million dollars.') : on ? (res.winner === null ? 'Level, so the better seed goes through. That is you.' : b.stage === 'qf' ? 'You are in the semi-finals.' : 'You are in the final.') : res.winner === null ? 'Level, so the better seed goes through. That is him.' : 'Your season is over.');
  }

  /* Your slot goes to someone else, or the other man loses his fight. */
  function leaveCard(W, e) {
    const f = me(W); f.book = 0;
    if (e.tryout) { e.ids = e.ids.filter((id) => id !== W.me); e.ok = true; return; }
    const free = (x) => !x.me && !x.book && x.free <= e.wk;
    if (e.house) {
      const b = e.brackets[0], sub = PMC.roster(W, 'free').concat(PMC.roster(W, 'rbc')).find((x) => !x.me && !x.book && PMC.castable(x) && !b.ids.includes(x.id));
      ['ids', 'alive'].forEach((k) => { const i = b[k].indexOf(W.me); if (i >= 0) b[k][i] = sub.id; }); sub.book = e.wk; b.ok = true; if (W.house) W.house.ids = W.house.ids.map((id) => (id === W.me ? sub.id : id)); return;
    }
    if (e.brackets) {
      const b = e.brackets.find((x) => x.ids.includes(W.me)), sub = PMC.roster(W, e.org).filter(free)[0] || PMC.roster(W, e.org).find((x) => !x.me && !b.ids.includes(x.id));
      const i = b.ids.indexOf(W.me); b.ids[i] = sub.id; b.alive = b.ids.slice(); sub.book = e.wk; b.ok = true; return;
    }
    const x = myBout(W, e), o = F(W, x.a === W.me ? x.b : x.a), L = W.league;
    const sub = x.po ? PMC.table(W).find((g) => !g.me && !g.book && !L.alive.includes(g.id)) : e.org === 'pvh' ? (e.last || []).map((id) => F(W, id)).find((g) => g && !g.me && !g.book && g.org !== 'out') :
      PMC.roster(W, e.org).filter((g) => free(g) && g !== o && g.gym !== o.gym).sort((p, q) => Math.abs(p.rt - o.rt) - Math.abs(q.rt - o.rt))[0];
    e.bouts.splice(e.bouts.indexOf(x), 1);
    if (sub) {
      if (x.po) { L.alive = L.alive.map((id) => (id === W.me ? sub.id : id)); L.seeds.push(sub.id); }
      sub.book = e.wk; e.bouts.push({ ...x, a: o.id, b: sub.id, why: x.po || x.final ? x.why : 'short', short: sub.id, ok: true, title: x.title && (x.po || PMC.rankOf(W, sub) !== null) });
    } else walkover(W, e, x, o);
  }
  /* Somebody did not make it to fight night. In a season, the other man still gets something. */
  function walkover(W, e, x, winner) { winner.book = 0; const f = me(W), o = F(W, x.a === W.me ? x.b : x.a); if (x.leg || x.po || e.org === 'pvh') PMC.afterBout(W, e, x, f, o, { winner: winner === f ? 0 : 1, method: 'Walkover', round: 3 }); }
  C.kit.walkover = walkover;

  /* Why this fight, in words, from where you stand. */
  PMC.reason = function (W, b, org) {
    const f = me(W), o = F(W, b.a === W.me ? b.b : b.a), last = o.ln, up = o.rt > f.rt;
    const rec = f.hist.filter((h) => h.o === o.id), lastMeet = rec[rec.length - 1];
    switch (b.why) {
      case 'title': return W.champ[org] === f.id ? `${last} is the top contender who is free. You defend your belt.` : 'You are the highest ranked man available. This is for the belt.';
      case 'vote': return W.champ[org] === f.id ? `The crowd voted for ${last}. You defend your belt against the man they want to see.` : 'The crowd voted, and they want you. This is for the belt.';
      case 'league': { const n = b.leg === 1 ? 'The first' : 'The last', p = PMC.points(W, f.id); return `${n} of your two season fights. Three points for a win, up to three more for a finish.${b.leg > 1 ? ` You have ${p}, he has ${PMC.points(W, o.id)}.` : ''}`; }
      case 'playoff': return `The playoffs. ${b.stage === 'qf' ? 'Eight men left' : 'Four men left'}, and only the winner goes on. If it is level, the better seed goes through.`;
      case 'final': return 'The final. Five rounds, one belt, one million dollars.';
      case 'house': return `The last two men in the house. The winner leaves with an Apex contract.`;
      case 'vacant': return 'The belt is vacant and you two are the best available. Winner takes it.';
      case 'contender': return 'Two top men who both want the champion. The winner is next in the queue.';
      case 'prospect': return b.fav === f.id ? `They see something in you. ${last} is a step they think you can take.` : `Be careful. ${last} is the one they are building. You are the test.`;
      case 'short': return b.short === f.id ? `${b.out} pulled out with ${b.hurt}. They need someone on short notice, and you will not be in full shape.` : `${b.out} pulled out with ${b.hurt}. ${last} is stepping in late and will be short of cardio.`;
      case 'rebound': return `You both lost last time out. The loser of this one has a problem.`;
      case 'streak': return `You are both on a run. Somebody's streak ends.`;
      case 'rematch': return lastMeet && lastMeet.r === 'W' ? `${last} wants you back. You beat him last time.` : lastMeet && lastMeet.r === 'L' ? `He beat you. This is your chance to put it right.` : 'You two have unfinished business.';
      case 'brawl': return 'Two strikers. They want something loud for the crowd.';
      case 'clash': return `Striker against grappler. The matchmaker likes the question it asks.`;
      case 'guest': return f.org === org ? `${last} is a guest from ${ORGS[o.org].name}. He wants your job.` : `We liked your tape. ${last} is one of ours. Show the people something.`;
      case 'trial': return f.org === 'free' ? `You have no contract, so this is a trial. Beat ${last} and I sign you.` : `${last} has no contract. He is fighting for one, and you are in his way.`;
      case 'callout': return 'You asked for him. You got him.';
      case 'fill': return up ? `Nobody else would take him. ${last} is well ahead of you.` : `They had a hole on the card. On paper ${last} is below you.`;
      default: return `You two sit next to each other in the rankings.`;
    }
  };

  /* Your coach is usually right about how you match up. Usually. */
  PMC.coachView = function (W, o) {
    const d = PMC.ovr(me(W)) - PMC.ovr(o) + (((o.id * 37) % 9) - 4);
    return d > 9 ? 'You should win this one.' : d > 3 ? 'I like it for us.' : d > -4 ? 'Dead even. It comes down to the night.' : d > -10 ? 'He is better than you right now. Not by a mile.' : 'This is a very hard night. Say no if you want to.';
  };

  // ---- hooks the world calls
  PMC.onSchedule = function (W, e) {
    if (!W.me) return;
    if (e.brackets) {
      const b = e.brackets.find((x) => x.ids.includes(W.me)); if (!b) return;
      const seed = b.ids.indexOf(W.me) + 1;
      say(W, ORGS.nal.host, e.final ? `The top eight in the country, one weekend. You are seeded ${seed}${suffix(seed)}. Win three and you are national champion.` : `You have a place in ${b.name} at ${e.place}. Eight men, three fights if you keep winning. You are seeded ${seed}${suffix(seed)}.`, { kind: 'bracket', ask: true, big: true, ev: e.id });
    } else { const b = myBout(W, e); if (b) offer(W, e, b); }
  };
  PMC.onTryout = (W, e, mine) => { W.asked = false; say(W, ORGS[e.org].host, `${mine ? 'We watched your tape.' : 'We have been watching you.'} Come to our ${ORGS[e.org].tryout.name.toLowerCase()} at ${e.place}. ${{ 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight' }[e.ids.length]} fighters, no more than three contracts.`, { kind: 'tryout', ask: true, big: true, ev: e.id, org: e.org }); };
  PMC.onTurnedDown = (W, org) => say(W, ORGS[org].host, 'Thank you for the tape. Not this time. Win a few more and send another.', { big: true });
  function offer(W, e, b, extra) { W.asked = false; W.call = b.why === 'callout' ? null : W.call; say(W, ORGS[e.org].host, PMC.reason(W, b, e.org) + (me(W).org !== e.org && ORGS[e.org].tier > 2 ? ' Win and there is a contract for you.' : ''), { kind: b.short === W.me ? 'short' : 'fight', ask: true, big: true, ev: e.id, opp: b.a === W.me ? b.b : b.a, title: b.title, ...extra }); }
  PMC.onOffer = (W, e, b) => offer(W, e, b);
  PMC.onFallout = function (W, e, b, gone, why) {
    if (!W.me) return;
    if (b) offer(W, e, b, { fallout: true }); else { say(W, ORGS[e.org].host, `${full(gone)} is out with ${why} and I cannot find anyone in time. Your fight is off. Sorry.`, { big: true }); W.asked = true; }
  };
  PMC.onInvite = function (W, org, why) {
    const f = me(W); if (why !== 'market' && f.noCall && W.wk - f.noCall < 12) return;
    const n = Math.abs(f.run), cause = { bracket: 'You won three fights in one weekend. We noticed.', streak: `${n} wins in a row gets our attention.`, finish: 'You keep finishing people. That sells.', gym: `Someone from ${PMC.GYMS[f.gym].name} vouched for you, and I trust him.`, form: 'We had a scout at your last two fights. He came back smiling.', again: 'We have a gap in the division. Consider this a second chance.', market: 'We hear you are free.', champ: 'We sign champions. You are one.', hot: 'You are the most exciting man outside our organization, and I would like to fix that.', call: 'A place has opened up, and yours was the first name anybody said.', draft: 'We watched every tape in the pile. Yours went on the wall. The season starts in March.' }[why];
    if (!PMC.canLeave(W, f, org)) { f.noCall = W.wk; say(W, coach(W), `${ORGS[org].name} asked about you. I had to tell them you belong to ${ORGS[f.org].name} for ${W.deal.left} more ${C.unit(W.deal.org, W.deal.left)}.`, { big: true }); return; }
    say(W, ORGS[org].host, `${cause} We want you in ${org === 'nal' ? 'the ' : ''}${ORGS[org].name}.`, { kind: 'sign', ask: true, big: true, org, why, ...C.terms(W, org) });
  };
  PMC.onHouse = (W, e, asked) => { W.asked = false; const H = W.house, c = H.coaches.map((id) => full(F(W, id))); say(W, ORGS.pvh.host, `${asked ? 'We loved your tape.' : 'You did not ask, but we want you.'} Eight fighters, one house, no phones.${c.length > 1 ? ` ${c[0]} and ${c[1]} are the coaches.` : ''} Win twice and you are in the final. Win that and you are in Apex.`, { kind: 'house', ask: true, big: true, ev: e.id, org: 'pvh' }); };
  PMC.onBye = (W) => say(W, ORGS.ttn.host, 'There is nobody left for you this round, so you get three points for free. Do not get used to it.', { big: true });
  PMC.onSeasonEnd = function (W, place) {
    const f = me(W), champ = W.champ.ttn === f.id;
    say(W, ORGS.ttn.host, champ ? 'Champion. Enjoy the winter. In March everybody starts from zero again, you too.' : `You finished ${place}${suffix(place)}. You keep your place, and in March everybody starts from zero again.`, { big: true });
    if (W.deal && W.deal.org === 'ttn' && --W.deal.left < 1) C.contractUp(W);
  };
  PMC.onAward = (W, y) => say(W, coach(W), `They named you the Fighter of the Year. All of them, everywhere, and they picked you. I am putting ${y} on the wall.`, { big: true });
  PMC.onCut = (W, org) => { if (W.me) { if (org !== 'nal') W.deal = null; say(W, ORGS[org].host, org === 'ttn' ? 'The table decides, not me. You finished in the bottom eight, so your place goes to somebody new.' : org === 'apx' ? 'I am letting you go. Being the best in the world is hard, and staying here is harder. Win somewhere else and I will hear about it.' : ORGS[org].tier > 3 ? 'We are ending your contract. You belonged here for a while. There are good shows that would be happy to have you.' : ORGS[org].tier > 2 ? 'Your contract ends here. It was hard company to keep. Rust Belt will always give a man like you a trial fight.' : org === 'rbc' ? 'We are letting you go. Nothing personal, it is the losses. Ask for a trial fight in a few months and win your way back.' : 'You have lost your place in the League. Go back to the Backyard and win your way in again.', { big: true }); W.asked = org === 'nal'; } };

  // ---- people around you
  function after(W, f, t, h) {
    const rk = PMC.rankOf(W, f), lvl = ORGS[f.org].tier, best = W.best;
    if (rk && (!best || lvl > best.lvl || (lvl === best.lvl && (rk === 'Champion' ? 0 : rk) < best.n))) W.best = { lvl, org: f.org, n: rk === 'Champion' ? 0 : rk };
    const r = rnd(), o = t.opp, stop = /KO|Sub/.test(h.m);
    if (h.r === 'W') say(W, coach(W), stop ? r.pick(['That is what we drilled. Enjoy tonight, back in on Monday.', 'Clean finish. Now they will all have watched you do it.', 'You saw it before he did. That cannot be taught.']) : r.pick(['Good win. Ugly in places. We fix the places.', 'You did enough. I want more than enough next time.', 'You fought to a plan. I am proud of that.']));
    else if (h.r === 'L') say(W, coach(W), /KO/.test(h.m) ? r.pick(['Rest your head. No sparring for a while. I mean it.', 'You got caught. It happens to everyone who does this long enough.']) : r.pick(['We lost to a better man tonight. Tonight.', 'Watch it back once, then let it go.', 'You waited too long. We will work on starting faster.']));
    if (r.next() < 0.4) say(W, full(o), h.r === 'W' ? r.pick(['Good fight. I hope I see you again.', 'You got lucky. Run it back.', 'You hit harder than you look.']) : r.pick(['Respect. That was closer than people will think.', 'Keep your hands up next time.', 'You are going to be a problem in a few years.']));
  }

  function birthday(W, f) {
    const a = PMC.age(W, f), top = Math.max(...f.cap.slice(0, 4)), gap = f.cap.reduce((s, c, i) => s + Math.max(0, c - f.st[i]), 0) / 8;
    W.year0 = f.st.slice();
    if (a > 32) return say(W, coach(W), `${a}. ${a > 35 ? 'Your legs are telling you something. Listen to them.' : 'You will feel it in the mornings now. You have to be smarter than them.'}`, { big: true });
    const read = top > 88 ? 'I have not had many like you in here. Do not waste it.' : top > 78 ? 'You have real talent. Hard work decides the rest.' : top > 70 ? 'You are good. You will have to outwork the gifted ones.' : 'You are not the most talented kid in here. You might be the most stubborn.';
    say(W, coach(W), `Happy birthday. ${a} already. ${read} ${gap > 14 ? 'There is a lot of growing left in you.' : gap > 6 ? 'You are getting close to your best years.' : 'This is about as good as your body gets. Now it is about brains.'}`, { big: true });
  }

  /* News about people you train with reaches you first. */
  function gossip(W, mark) {
    const f = me(W);
    for (const n of W.news) {
      if (n === mark) break;
      if (!['title', 'sign', 'cut'].includes(n.k)) continue;
      const mate = n.who.map((id) => F(W, id)).find((x) => x && !x.me && x.gym === f.gym);
      if (mate && n.who[0] === mate.id && W.wk - (W.gsp || 0) > 5) { W.gsp = W.wk; say(W, coach(W), n.k === 'cut' ? `They cut ${mate.fn}. Be kind to him this week.` : n.k === 'sign' ? `${mate.fn} got the call. ${n.t}` : `One of ours! ${n.t}`); }
    }
  }

  /* Moments that only happen once. */
  function doors(W, f) {
    if (f.org === 'apx' && W.champ.apx === f.id && !W.peak) { W.peak = W.wk; say(W, coach(W), 'I do not have anything to teach you today. You are the best fighter on earth. There is nowhere further up, so now it is about how long.', { big: true }); }
  }
  /* Where you stand among everyone who ever did this. */
  C.legacy = function (W) { const l = PMC.goatList(W), i = l.findIndex((x) => x.f.me); return i < 0 ? null : { n: i + 1, of: l.length, pts: l[i].pts }; };
  function climb(W, out) {
    const g = C.legacy(W); if (!g) return; const step = [1, 3, 5, 10, 25, 50, 100].find((n) => g.n <= n); if (!step || (W.mark && step >= W.mark)) return;
    W.mark = step; out.lines.push(g.n === 1 ? 'There is nobody above you on the all-time list any more.' : `You are now ${g.n}${suffix(g.n)} on the all-time list.`);
  }
})(typeof window !== 'undefined' ? window : globalThis);
