/* Contracts: what you are worth, what they offer, and how far you can push before they walk.
   Only your own deal is tracked. W.deal = {org, fights, left, show, win, out}. No drawing here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { ORGS, clamp } = PMC, C = PMC.career, H = C.kit;
  const nice = (n) => { const s = n < 3000 ? 50 : n < 20000 ? 250 : 1000; return Math.round(n / s) * s; };
  const money = (PMC.money = (n) => '$' + Math.round(n).toLocaleString('en-US'));

  /* How badly an organization wants you, roughly 0 to 1. */
  C.worth = function (W, org) {
    const f = C.me(W), over = PMC.level(f) - 1000 - ORGS[org].lift, belt = W.champ[f.org] === f.id && ORGS[f.org].tier >= ORGS[org].tier - 1;
    return clamp(0.12 + clamp(over / 220, -0.2, 0.4) + f.hype / 260 + clamp(f.run, 0, 6) * 0.03 + (belt ? 0.25 : 0) + (rivals(W, org).length ? 0.12 : 0), 0, 1);
  };
  const rivals = (W, org) => C.open(W).filter((m) => m.kind === 'sign' && m.org !== org && m.deal);

  /* First offer. They always start lower than they are willing to go. */
  C.terms = function (W, org) {
    const P = ORGS[org].pay; if (!P) return {};
    const v = C.worth(W, org), k = 0.8 + v * 0.75;
    return { deal: { org, fights: P.fights, show: nice(P.show * k), win: nice(P.win * k), out: org === 'rbc' }, talk: { left: 1.35 + v * 2.5 + (W.rep[org] - 50) / 60, n: 0, raises: 0, tried: {}, said: '' } };
  };
  C.dealText = (d) => `${d.fights} fight${d.fights === 1 ? '' : 's'}. ${d.win ? `${money(d.show)} to show up, ${money(d.win)} more if you win.` : `${money(d.show)} a fight, win or lose.`}${d.org === 'rbc' ? ' Plus your cut of every ticket you sell.' : ''}`;
  C.unit = (org, n) => (org === 'ttn' ? 'season' : 'fight') + (n === 1 ? '' : 's');
  C.outText = (d) => (d.org === 'rbc' ? 'Rust Belt never stands in the way of a bigger offer.' : d.out ? 'You can leave early if a bigger organization wants you.' : ORGS[d.org].tier === 3 ? 'You are theirs until it runs out. Only Vanguard and Apex can take you out of it.' : d.org === 'kzn' || d.org === 'lcc' ? 'You are theirs until it runs out. Only Apex can take you out of it.' : 'You are theirs until it runs out. Nobody else can sign you.');

  /* The mood in the room. This is all you get to go on. */
  C.mood = (t) => (t.left > 2.4 ? ['Relaxed', 'There is room here.', 3] : t.left > 1.3 ? ['Still listening', 'You can push, but not all day.', 2] : t.left > 0.45 ? ['Losing patience', 'One small thing more, maybe.', 1] : ['Reaching for the door', 'Ask again and this is probably over.', 0]);

  C.ASKS = {
    money: { name: 'Ask for more money', text: 'Every raise makes the next one harder' },
    fewer: { name: 'Ask for one fight fewer', text: 'You are free again sooner' },
    out: { name: 'Ask for a way out', text: 'Lets you leave early for a bigger organization' },
    more: { name: 'Offer to stay longer', text: 'They like that. More pay, but you are theirs for longer' },
  };
  C.canAsk = (m, k) => !m.done && !m.talk.tried[k] && !(k === 'out' && m.deal.out) && !(k === 'fewer' && (m.deal.fights < 3 || m.talk.tried.more)) && !(k === 'more' && m.talk.tried.fewer);

  /* You ask, they answer. Returns true while they are still at the table. */
  C.haggle = function (W, m, k) {
    if (!C.canAsk(m, k)) return true;
    const r = PMC.worldRng(), t = m.talk, d = m.deal, v = C.worth(W, m.org), yes = (p) => r.next() < clamp(p, 0.05, 0.95);
    const cost = { money: 0.55 + t.raises * 0.25, fewer: 0.55, out: 0.85, more: -0.7 }[k] * (0.55 + r.next() * 0.9);
    t.n++; t.left -= cost;
    if (t.left < 0) {
      m.done = 'no'; m.walked = true; m.wk2 = W.wk; W.rep[m.org] = clamp(W.rep[m.org] - 10, 0, 100); C.me(W).noCall = W.wk;
      H.say(W, ORGS[m.org].host, 'I came with a fair offer and you spent an hour pulling at it. We will spend the money on somebody else.', { big: true });
      if (m.why === 'renew') C.goFree(W);
      return false;
    }
    if (k === 'money') {
      if (yes(0.72 + v * 0.35 - t.raises * 0.24)) { const up = 1.1 + r.next() * 0.09; t.raises++; d.show = nice(d.show * up); d.win = nice(d.win * up); t.said = r.pick(['Fine. That is a real number now.', 'You drive a hard bargain. All right.', 'I can find that somewhere.']); }
      else { t.raises += 0.5; t.said = r.pick(['No. Look at what the others on this card earn.', 'That is not happening today.', 'Win more fights and ask me again.']); }
    } else if (k === 'fewer') { t.tried.fewer = 1; if (yes(0.55 + v * 0.45)) { d.fights--; t.said = 'One fewer. But I want you busy.'; } else t.said = 'I do not build a fighter so somebody else can have him. The number stays.'; }
    else if (k === 'out') { t.tried.out = 1; if (yes(0.35 + v * 0.55)) { d.out = true; t.said = 'If one of the giants comes for you, I will shake your hand. It is in.'; } else t.said = 'So I pay for your name and they get to use it? No.'; }
    else { t.tried.more = 1; d.fights += m.org === 'ttn' ? 1 : 2; d.show = nice(d.show * 1.12); d.win = nice(d.win * 1.12); t.said = 'Now you are talking. I will put more money in as well.'; }
    return true;
  };

  /* What a fight pays, with or without a contract. */
  C.purse = function (W, org) { const f = C.me(W), P = ORGS[org].pay; return W.deal && W.deal.org === org && f.org === org ? W.deal : P ? { show: nice(P.show * 0.7), win: nice(P.win * 0.7) } : { show: 0, win: 0 }; };

  /* Signed without time to haggle, or carried over from an older save. */
  C.plainDeal = (W, org, left) => { const P = ORGS[org].pay; W.deal = P ? { org, fights: left || P.fights, left: left || P.fights, show: P.show, win: P.win, out: true } : null; };
  C.signDeal = (W, d) => { W.deal = { ...d, left: d.fights }; W.market = null; };

  /* The last fight of a deal is done. They want you back, or they do not. */
  C.contractUp = function (W) {
    const f = C.me(W), org = f.org, champ = W.champ[org] === f.id, lost = f.hist.slice(-4).filter((h) => h.r === 'L').length;
    if (!champ && (f.run <= -2 || lost >= 3) && org !== 'rbc' && org !== 'ttn') { H.say(W, ORGS[org].host, 'That was the last fight on your contract, and we are not going to renew it. Good luck out there.', { big: true }); C.goFree(W); return false; }
    H.say(W, ORGS[org].host, champ ? 'Your contract is up and you are holding my belt. Let us not make this difficult.' : f.run > 1 ? 'That was the last fight on your contract. We like what we see. Stay.' : 'That was the last fight on your contract. We would keep you on these terms.', { kind: 'sign', ask: true, big: true, org, why: 'renew', ...C.terms(W, org) });
    return true;
  };

  /* No contract, no master. If you are good, the phone rings. If not, it does not. */
  C.goFree = function (W) {
    const f = C.me(W), org = f.org; W.deal = null; if (org === 'free' || org === 'out') return;
    if (W.champ[org] === f.id) { W.champ[org] = null; PMC.news(W, `${PMC.full(f)} leaves ${ORGS[org].name} and gives up the belt.`, [f.id], 'title', true); } else PMC.news(W, `${PMC.full(f)} is a free agent after his ${ORGS[org].name} contract ran out.`, [f.id], 'sign');
    f.rt = PMC.level(f) - ORGS.free.lift; f.org = 'free'; f.since = W.wk; W.market = { wk: W.wk, from: org };
    H.say(W, H.coach(W), 'You are a free agent. Now we find out what they really think of you. Give it a few weeks.', { big: true });
  };
  C.suitors = (W) => { const f = C.me(W), lv = PMC.level(f) - 1000; return PMC.WORLD.concat('rbc').filter((o) => o !== 'ttn' && o !== (W.market && W.market.from) && PMC.roster(W, o).length < ORGS[o].size + 4 && lv > ORGS[o].lift + (ORGS[o].tier > 3 ? 25 : o === 'rbc' ? 0 : -15) - f.hype * 0.4 && lv < ORGS[o].lift + (o === 'rbc' ? 110 : 400)); };
  C.market = function (W) {
    const f = C.me(W), k = W.market; if (!k || f.org !== 'free' || f.book || W.resting) return;
    const n = W.wk - k.wk; if (n > 40) { W.market = null; return; }
    if (n % 3 !== 2) return;
    const r = PMC.worldRng(), list = C.suitors(W).filter((o) => W.rep[o] > 25 && r.next() < 0.17).slice(-2);
    list.forEach((org) => PMC.onInvite(W, org, 'market'));
    if (!list.length && n === 11) H.say(W, H.coach(W), 'Quiet, is it not? Ask me for a fight. A win gets you noticed faster than waiting.', { big: true });
  };
})(typeof window !== 'undefined' ? window : globalThis);
