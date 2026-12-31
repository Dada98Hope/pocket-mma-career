/* Career screens: title, creating a fighter, the weekly hub, fight posters and results. */
(function () {
  const PMC = window.PMC, C = PMC.career, $ = (id) => document.getElementById(id), { ORGS, full, audio, sheet, suffix } = PMC;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let W = null, tab = 'home', rankOrg = null, saved = true;
  PMC.careerDebug = () => W;

  const mkStage = (id, o) => { const s = Object.assign(new PMC.Stage($(id)), o); PMC.stages.push(s); s.resize(); new ResizeObserver(() => s.resize()).observe($(id)); return s; };
  const title = mkStage('titleCanvas', { headroom: 96, venue: 'rbc' }), maker = mkStage('createCanvas', { solo: true, venue: 'byc' }), poster = mkStage('posterCanvas', {});
  const f = () => C.me(W), lookOf = (x) => ({ tone: PMC.TONES[x.tone], hair: x.hair, hairCol: x.hc, ...(x.id === W.me ? {} : PMC.physique(x.id)) });
  const persist = () => { saved = C.save(W); };

  // ---------------------------------------------------------------- title
  function home() {
    PMC.sheet.hide(); PMC.show('title');
    if (!W) W = C.load();
    const b = $('contBtn');
    b.hidden = !W; $('newBtn').className = 'btn ' + (W ? 'ghost' : 'main');
    if (W) {
      const x = f(); b.innerHTML = `Continue<small>${esc(full(x))}, ${W.over ? 'retired' : `${PMC.age(W, x)}, ${PMC.record(x)}, ${ORGS[x.org].short}`}</small>`;
      title.look(0, lookOf(x));
    } else title.look(0, { tone: '#bd8458' });
    title.look(1, PMC.OPPONENTS[1]); title.place('pocket', null, 0, '');
  }
  PMC.home = home;
  $('contBtn').onclick = () => { audio.start(); enter(); };
  $('quickBtn').onclick = () => { audio.start(); PMC.quickMenu(); };
  $('newBtn').onclick = () => {
    audio.start();
    if (W && !W.over) return sheet.show(`<div class="card"><h2>Start over?</h2><p>This replaces <b>${esc(full(f()))}</b> (${PMC.record(f())}). That career cannot be brought back.</p><button class="btn main" data-x="no">Keep my career</button><button class="btn ghost" data-x="yes">Start a new one</button></div>`, (b) => { sheet.hide(); if (b.dataset.x === 'yes') create(); });
    create();
  };

  // ---------------------------------------------------------------- create
  const draft = { tone: 2, hair: 'short', kind: 'kick', gym: 0 };
  const BLURB = { kick: 'Fast hands and heavy kicks.', wrest: 'Strong shots and deep lungs.', bjj: 'Dangerous on the mat, even from the bottom.', brawler: 'Power and a chin.' };
  const edge = (kind, cls) => `<span class="perk ${cls || ''}"><span class="up">${PMC.PERKS[kind].pro}</span><span class="dn">${PMC.PERKS[kind].con}</span></span>`;
  const GOOD = { strike: 'Best for striking', wrestle: 'Best for wrestling', grapple: 'Best for jiu-jitsu', mixed: 'A bit of everything' };
  const gyms = [0, 1, 2, 7].map((i) => PMC.GYMS[i]);
  function shuffle() { const r = PMC.makeRng(Date.now() >>> 0), x = PMC.makeFighter({ nid: 1, wk: 0 }, r, { age: 16, org: 'byc' }); $('cFirst').value = x.fn; $('cLast').value = x.ln; }
  function create() { PMC.show('create'); if (!$('cFirst').value) shuffle(); paintCreate(); }
  function paintCreate() {
    $('cTone').innerHTML = PMC.TONES.map((t, i) => `<button style="background:${t}" data-v="${i}" aria-pressed="${i === draft.tone}" aria-label="Skin tone ${i + 1}"></button>`).join('');
    $('cHair').innerHTML = PMC.HAIRS.map((h) => `<button data-v="${h}" aria-pressed="${h === draft.hair}">${h[0].toUpperCase() + h.slice(1)}</button>`).join('');
    $('cKind').innerHTML = Object.keys(BLURB).map((k) => `<button data-v="${k}" aria-pressed="${k === draft.kind}">${PMC.KINDS[k].name}</button>`).join('');
    $('cKindInfo').innerHTML = BLURB[draft.kind] + edge(draft.kind);
    $('cGym').innerHTML = gyms.map((g) => `<button data-v="${g.id}" aria-pressed="${g.id === draft.gym}"><b>${g.name}</b><span>${GOOD[g.kind]}. Coach: ${g.coach.replace('Coach ', '')}.</span></button>`).join('');
    maker.look(0, { tone: PMC.TONES[draft.tone], hair: draft.hair, hairCol: '#1c1210' }); maker.place('range', null, 0, ''); maker.actors[0].tx = 0;
  }
  [['cTone', 'tone', Number], ['cHair', 'hair', String], ['cKind', 'kind', String], ['cGym', 'gym', Number]].forEach(([id, k, T]) => { $(id).onclick = (e) => { const b = e.target.closest('button'); if (b) { draft[k] = T(b.dataset.v); paintCreate(); if (k === 'kind') $('cKindInfo').scrollIntoView({ block: 'nearest' }); } }; });
  $('cShuffle').onclick = shuffle; $('cBack').onclick = home;
  $('cGo').onclick = () => {
    const v = (id) => $(id).value.trim().replace(/\s+/g, ' ');
    if (!v('cFirst') || !v('cLast')) shuffle();
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    live(PMC.worldBuilder(seed), 'Building the world', 'Twenty-one years of fights are happening before you arrive.', (b) => { W = C.create({ ...draft, seed, world: b.W, fn: v('cFirst'), ln: v('cLast'), nk: v('cNick') }); tab = 'home'; persist(); enter(); });
  };
  /* Runs history one year at a time and shows it going by. */
  function live(b, head, text, done) {
    const from = b.year, paint = () => { const l = b.W.annals.years, e = l[l.length - 1]; sheet.show(`<div class="card building"><h2>${head}</h2><p>${text}</p><b class="year">${b.year}</b><div class="stat"><div><i style="width:${Math.min(100, Math.round((100 * (b.year - from)) / Math.max(1, (b.until || 2027) - from)))}%"></i></div></div><p>${e && e.foy ? `${e.y}: ${esc(e.foy.n)} is Fighter of the Year.` : 'Somebody is wrapping his hands.'}</p></div>`, () => {}); };
    const turn = () => { let end; try { end = b.step(); if (end) { done(b); return sheet.hide(); } } catch (err) { console.error(err); W = C.load(); return sheet.show('<div class="card"><h2>Something went wrong</h2><p>The world could not be built. Nothing was saved or changed.</p><button class="btn main">Back</button></div>', () => home()); } paint(); setTimeout(turn, 16); };
    paint(); setTimeout(turn, 50);
  }

  // ---------------------------------------------------------------- hub
  function enter() {
    if (C.old(W)) { // a career from before anyone kept records
      const b = PMC.pastBuilder(W); b.until = PMC.date(W.wk + 832).year;
      return live(b, 'Writing down the history', 'Your career is safe. The sport is looking up its own past so you can see who came before you.', () => { C.upgrade(W, b.end()); tab = 'home'; persist(); enter(); });
    }
    PMC.show('career'); rankOrg = null; draw();
  }
  const ICON = { past: 'M7 4h10v5a5 5 0 01-10 0zM7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3M12 14v4M8 20h8', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', rank: 'M4 20V11h5v9M9.500 20V4h5v16M15 20v-6h5v6', news: 'M4 5h16v14H4zM8 9h8M8 12.500h8M8 16h5', you: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.500 20.500c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500' };
  const defs = (org) => W.defences[org] || 0;
  const TABS = { home: 'Home', rank: 'Rankings', past: 'History', news: 'News', you: 'You' };

  function draw(keep) {
    const x = f(), O = ORGS[x.org] || ORGS[W.over.sum.last] || ORGS.free, d = PMC.date(W.wk), rk = W.over ? null : PMC.rankOf(W, x);
    const band = $('band'); band.style.background = O.colour; band.style.color = O.ink;
    band.innerHTML = `<div><b>${esc(full(x))}</b><span>${W.over ? 'Retired' : O.name}</span></div><div class="r"><b>${PMC.record(x)}</b><span>${W.over ? '' : rk === 'Champion' ? 'Champion' : rk ? `Ranked ${rk}${suffix(rk)}` : x.org === 'free' ? 'Free agent' : 'Unranked'}</span></div>
      <p>Week ${d.inMonth}, ${d.month} ${d.year}<i>Age ${PMC.age(W, x)}</i></p>`;
    $('tabs').innerHTML = Object.keys(TABS).map((k) => `<button data-t="${k}" aria-current="${k === tab ? 'page' : 'false'}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>${TABS[k]}</button>`).join('');
    $('body').innerHTML = { home: homeTab, rank: rankTab, past: () => PMC.historyTab(W), news: newsTab, you: youTab }[tab]();
    if (!keep) $('body').scrollTop = 0;
    const open = C.open(W).length;
    $('go').innerHTML = W.over ? `<button class="btn main" data-a="title">Back to title</button>` : W.pend ? `<button class="btn main" data-a="fight">${C.live(W, C.tonight(W)).log.length ? 'Back to the fight' : W.pend.ev.house ? 'Go down to the gym' : W.pend.type === 'bracket' ? 'Go to the bracket' : W.pend.type === 'tryout' ? 'Go to the tryout' : C.needsScale(W) ? 'Go to the weigh-in' : 'It is fight night'}</button>` :
      open ? '<button class="btn main" disabled>Answer the offer first</button>' : '<button class="btn main" data-a="next">Next week</button><button class="btn ghost" data-a="skip">Skip ahead</button>';
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
  $('go').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a === 'title') return home();
    if (a === 'fight') return C.needsScale(W) ? PMC.weighIn(W, persist, () => { tab = 'home'; if (W.pend) fightNight(); else draw(); }) : fightNight();
    if (window.lostFile) return location.reload();
    try { if (a === 'next') C.advance(W); else C.skip(W, 10); } catch (err) { // never save a half-finished week
      console.error(err); W = C.load() || W;
      sheet.show('<div class="card"><h2>Something went wrong</h2><p>That week did not finish, so you are back at your last save.</p><button class="btn main">Continue</button></div>', () => sheet.hide());
      return draw();
    }
    tab = 'home'; persist(); draw();
  };

  const weeks = (n) => (n <= 0 ? 'This week' : n === 1 ? 'Next week' : `In ${n} weeks`);
  const lead = (g) => { const k = ['strike', 'wrestle', 'grapple', 'power', 'speed', 'cardio', 'chin'], s = k.map((n) => [n, PMC.stat(g, n)]).sort((a, b) => b[1] - a[1]); return [PMC.STAT_NAME[s[0][0]].toLowerCase(), PMC.STAT_NAME[s[s.length - 1][0]].toLowerCase()]; };

  function homeTab() {
    if (W.over) return epitaph();
    const x = f(), bk = C.bookedEvent(W), open = C.open(W);
    let h = '';
    if (!saved) h += '<p class="warn">This browser is not letting the game save. Your career will be lost when you close the page.</p>';
    open.forEach((m) => (h += offerCard(m)));
    if (bk) {
      const O = ORGS[bk.ev.org], o = bk.bout && W.f[bk.bout.a === W.me ? bk.bout.b : bk.bout.a], n = bk.ev.wk - W.wk;
      h += `<section class="next" style="${PMC.paint(O)}"><span>${W.pend ? 'Tonight' : weeks(n)}, ${esc(bk.ev.place)}</span>${o ? `<h2>vs ${esc(full(o))}</h2><span>${PMC.claimed(o)}, ${PMC.KINDS[o.kind].name}${bk.bout.title ? (bk.ev.org === 'ttn' ? '. The final' : '. For the belt') : bk.bout.po ? '. Playoffs' : bk.bout.final ? '. For the Apex contract' : ''}</span><div class="two eq"><button data-p="${o.id}">Study him</button><button data-a="pull">Pull out</button></div>` : bk.ev.tryout ? `<h2>${O.name} ${O.tryout.name.toLowerCase()}</h2><span>${O.tryout.how}</span><div class="two eq"><button data-a="field">See who is coming</button><button data-a="pull">Pull out</button></div>` : bk.ev.house ? `<h2>The Proving House</h2><span>${bk.br.alive.length > 4 ? 'Eight men. Two rounds, and a third if it is level' : 'Four men left. Win this and you are in the final'}</span><div class="two eq"><button data-a="field">Who is in</button><button data-a="pull">Walk out</button></div>` : `<h2>${bk.ev.final ? 'National Finals' : 'Eight-man ' + bk.br.name.toLowerCase()}</h2><span>Three fights to win it</span><div class="two eq"><button data-a="field">See the field</button><button data-a="pull">Pull out</button></div>`}</section>`;
      h += campCard();
    } else if (W.pend) {
      const t = C.tonight(W), O = ORGS[t.org]; h += `<section class="next" style="${PMC.paint(O)}"><span>Tonight, ${esc(t.place)}</span><h2>vs ${esc(full(t.opp))}</h2><span>${PMC.claimed(t.opp)}, ${PMC.KINDS[t.opp.kind].name}${t.stage ? '. ' + t.stage : ''}</span></section>`;
    } else if (!open.length) {
      const rest = x.free - W.wk;
      h += `<section class="block"><h2>No fight booked</h2><p>${rest > 0 ? `Recovering and training. Ready to fight again in ${rest} week${rest > 1 ? 's' : ''}.` : W.resting ? 'You told everyone you are resting.' : W.asked ? 'Your coach is making calls.' : 'You are fit and free.'}</p>
        <div class="two eq"><button class="btn ghost" data-a="ask" ${W.asked ? 'disabled' : ''}>${W.asked ? 'Asked' : 'Ask for a fight'}</button><button class="btn ghost" data-a="rest" aria-pressed="${!!W.resting}">${W.resting ? 'Take offers' : 'Take a break'}</button></div></section>`;
    }
    if (!bk && !W.pend && !open.length) h += doorsCard();
    if (W.deal && !open.length) h += `<div class="contract"><span>${ORGS[W.deal.org].short} contract</span><b>${W.deal.left} ${C.unit(W.deal.org, W.deal.left)} left</b></div>`;
    const F = PMC.FOCUS[W.focus];
    h += `<button class="focus" data-a="focus"><span>Training focus</span><b>${F.name}</b><i>Change</i></button>`;
    const msgs = W.inbox.filter((m) => !(m.ask && !m.done)).slice(0, 14);
    h += `<section class="block"><h2>Messages</h2>${msgs.map((m) => `<article class="msg"><b>${esc(m.from)}</b><time>${ago(m.wk)}</time><p>${esc(m.text)}${m.ask ? ` <em>You said ${m.done}.</em>` : ''}</p></article>`).join('') || '<p>Nothing yet.</p>'}</section>`;
    return h;
  }
  function campCard() {
    const c = C.campView(W); if (!c || W.pend) return '';
    const bar = (n, v, cls) => `<div class="stat ${cls}"><span>${n}</span><div><i style="width:${Math.round(v)}%"></i></div></div>`;
    return `<section class="camp"><h2>Training camp</h2><button class="focus" data-a="plan"><span>This camp</span><b>${C.PLANS[c.plan].name}</b><i>Change</i></button>
      ${bar('Sharp', c.sharp, '')}${bar('Tired', c.tired, 'hot')}
      <div class="seg" role="group" aria-label="How hard to train">${Object.entries(C.PACES).map(([k, v]) => `<button data-pace="${k}" aria-pressed="${k === c.pace}">${v}</button>`).join('')}</div>
      <p class="${c.knock ? 'warn' : ''}">${c.text}</p>${C.inHouse(W) ? `<div class="weight"><h2>In the house</h2><div class="plans">${Object.entries(C.MOODS).map(([k, [n, t]]) => `<button data-mood="${k}" aria-pressed="${k === (c.mood || 'quiet')}"><b>${n}</b><span>${t}</span></button>`).join('')}</div></div>` : ''}${weightRow()}</section>`;
  }
  function weightRow() {
    const v = C.weightView(W); if (!v) return '';
    return `<div class="weight"><div class="pair"><span>Weight</span><b>${v.lb.toFixed(1)} lb, limit ${v.lim}</b></div><div class="seg" role="group" aria-label="Diet">${Object.entries(C.DIETS).map(([k, n]) => `<button data-diet="${k}" aria-pressed="${k === v.diet}">${n}</button>`).join('')}</div><p class="${v.bad ? 'warn' : ''}">${v.text}</p></div>`;
  }
  function doorsCard() {
    const list = C.doors(W); if (!list.length) return '';
    return `<section class="block"><h2>${ORGS[f().org].tier > 2 ? 'The next step' : 'Tryouts'}</h2><p>${list.some((d) => d.locked) ? `Your ${ORGS[f().org].short} contract has ${W.deal.left} ${C.unit(W.deal.org, W.deal.left)} left. ${PMC.clause(f().org, 'vfc') ? 'Until then only Vanguard and Apex can take you.' : PMC.clause(f().org, 'apx') ? 'Until then only Apex can take you.' : 'Until then nobody else can have you.'}` : 'Send your tape to one organization at a time. They only take the best.'}</p>${list.map((d) => `<div class="door" style="--c:${ORGS[d.org].top ? ORGS[d.org].ink : ORGS[d.org].colour}"><b>${ORGS[d.org].name}</b>${d.kind === 'call' ? '<span></span>' : `<button class="mini" data-tape="${d.org}" ${d.sent || d.locked ? 'disabled' : ''}>${d.sent ? 'Tape sent' : 'Send tape'}</button>`}<p>${doorText(d)} ${d.locked ? '' : d.view}</p></div>`).join('')}</section>`;
  }
  const doorText = (d) => { const O = ORGS[d.org], n = d.wk - W.wk, soon = n <= 1 ? 'next week' : `in ${n} weeks`; return { guest: O.guest, tryout: O.tryout && `${O.tryout.name} ${soon}.`, house: `They cast eight men ${soon}. Win the show and you skip straight to Apex.`, draft: `The winter draft is ${soon}. The bottom eight go, and new men come in.`, call: 'Nobody applies here. They call champions, men on long streaks, and the winner of The Proving House. Sometimes they need somebody by Saturday.' }[d.kind]; };
  const ago = (wk) => { const n = W.wk - wk; return n === 0 ? 'This week' : n === 1 ? 'Last week' : n < 9 ? `${n} weeks ago` : PMC.when(wk); };

  function offerCard(m) {
    const O = ORGS[m.org || (W.events.find((e) => e.id === m.ev) || {}).org] || ORGS.byc, e = W.events.find((q) => q.id === m.ev), o = m.opp && W.f[m.opp];
    const head = m.kind === 'house' ? 'Move into The Proving House' : m.kind === 'tryout' ? `${O.short} ${O.tryout.name.toLowerCase()}` : m.kind === 'sign' ? (m.why === 'renew' ? `Stay with ${O.name}` : `Join ${O.id === 'nal' ? 'the ' : ''}${O.name}`) : m.kind === 'bracket' ? 'A place in the bracket' : esc(full(o));
    const facts = m.kind === 'house' ? `<ul class="facts">${O.facts.map((t) => `<li>${t}</li>`).join('')}</ul>` : m.kind === 'sign' && m.deal ? `${m.why === 'renew' ? '' : `<ul class="facts">${O.facts.map((t) => `<li>${t}</li>`).join('')}</ul>`}${PMC.dealTable(m.deal)}<p>${m.org === 'rbc' ? 'Plus your cut of every ticket you sell. ' : ''}${C.outText(m.deal)}</p>` : m.kind === 'sign' ? `<ul class="facts">${O.facts.map((t) => `<li>${t}</li>`).join('')}</ul>` : m.kind === 'tryout' ? `<p>${O.tryout.how}</p><p class="coach"><b>They mark:</b> ${O.tryout.marks.join(', ').toLowerCase()}.</p>` : '';
    const line = o ? `<p class="vs">${PMC.claimed(o)}${O.id === 'byc' ? ' <small>(so he says)</small>' : ''}, ${PMC.KINDS[o.kind].name}, ${PMC.age(W, o)}</p>` : '';
    return `<section class="offer" style="--c:${O.colour};--i:${O.ink}"><header><span>${O.short}</span><span>${m.kind === 'short' ? 'Short notice. ' : m.title ? (O.season ? 'The final. ' : 'Title fight. ') : ''}${e ? weeks(e.wk - W.wk) : ''}</span></header>
      <h2>${head}</h2>${line}<p>${esc(m.text)}</p>${facts}${o ? `<p class="coach"><b>Your coach:</b> ${PMC.coachView(W, o)}</p>` : ''}
      ${o ? `<button class="link" data-p="${o.id}">Look him up</button>` : ''}${m.deal ? `<button class="btn talk" data-talk="${m.id}">Talk terms</button>` : ''}<div class="two eq"><button class="btn ghost" data-no="${m.id}">${m.why === 'renew' ? 'Leave' : 'Say no'}</button><button class="btn main" data-yes="${m.id}">${m.deal ? 'Sign' : m.kind === 'sign' ? 'Join' : m.kind === 'tryout' ? 'I will be there' : m.kind === 'house' ? 'I am in' : 'Take it'}</button></div></section>`;
  }

  // ---------------------------------------------------------------- other tabs
  const bond = (id) => { const g = W.f[id], x = f(); if (!g || id === W.me) return ''; const h = x.hist.filter((q) => q.o === id); return h.length ? `You ${h[h.length - 1].r === 'W' ? 'beat' : h[h.length - 1].r === 'L' ? 'lost to' : 'drew with'} him` : g.gym === x.gym ? 'Your gym' : ''; };

  /* The Titan table: points, and the two lines everybody looks at. */
  function leagueTab() {
    const N = PMC.leagueNow(W), t = PMC.table(W), c = W.f[W.champ.ttn], L = W.league, on = N.alive && !N.over && L.yr === PMC.date(W.wk).year ? new Set(L.next && L.next.length ? L.next : N.alive) : null;
    const done = N.over || (L && L.yr < PMC.date(W.wk).year), state = done ? 'The season is over. The next one starts in March.' : !N.next ? 'The season starts in March.' : `${N.next.name} ${N.weeks ? `in ${N.weeks} week${N.weeks > 1 ? 's' : ''}` : 'this week'}.`;
    return `<p class="info"><b>${L ? `Season ${L.yr}.` : ''} ${state}</b></p>${c ? `<button class="champ" data-p="${c.id}" style="${PMC.paint(ORGS.ttn)}"><span>Last champion</span><b>${esc(full(c))}</b><span>${PMC.record(c)}</span></button>` : ''}
      <div class="list table">${t.map((g, i) => `${i === 8 ? '<p class="cut">Top eight go to the playoffs</p>' : i === 24 ? '<p class="cut">Below here you lose your place</p>' : ''}<button class="rk ${g.me ? 'me' : ''}" data-p="${g.id}"><b>${i + 1}</b><span>${esc(full(g))}<small>${on && on.has(g.id) ? '<em>Still in it</em>. ' : ''}${PMC.record(g)}, ${PMC.KINDS[g.kind].name}</small></span><i class="pts">${PMC.points(W, g.id)}</i></button>`).join('')}</div>`;
  }
  /* The house: who is in, who is out, who coaches. */
  function houseTab() {
    const H = W.house, last = (W.annals.reigns.pvh || []).slice(-1)[0], won = last ? `<p class="info">Last winner: <b>${esc(last.n)}</b>, ${last.y}.</p>` : '';
    if (!H) return `${won}<p class="info">They cast the next season in ${PMC.nextCast(W) - W.wk} weeks.</p>`;
    const co = H.coaches.map((id) => PMC.person(W, id)).filter(Boolean).map(full);
    return `${H.last ? won : ''}<section class="block"><h2>Season ${H.yr}</h2><p>${co.length > 1 ? `Coached by ${esc(co[0])} and ${esc(co[1])}.` : ''} ${H.last ? `The next cast is picked in ${PMC.nextCast(W) - W.wk} weeks.` : ''}</p></section>
      <div class="list">${H.ids.map((id, i) => { const g = PMC.person(W, id); return g ? `<button class="rk ${g.me ? 'me' : ''}" data-p="${id}"><b>${i + 1}</b><span>${esc(full(g))}<small>${PMC.KINDS[g.kind].name}, ${PMC.record(g)}</small></span><i>${H.last === id ? 'Winner' : H.out.includes(id) ? 'Out' : 'In'}</i></button>` : ''; }).join('')}</div>`;
  }

  function rankTab() {
    const org = rankOrg || (ORGS[f().org] && f().org !== 'free' ? f().org : 'rbc'), ch = W.f[W.champ[org]], list = PMC.ranking(W, org).filter((g) => g !== ch), top = list.slice(0, 25), mine = list.indexOf(f());
    const row = (g, n) => `<button class="rk ${g.me ? 'me' : ''}" data-p="${g.id}"><b>${n}</b><span>${esc(full(g))}<small>${PMC.KINDS[g.kind].name}, ${PMC.age(W, g)}${bond(g.id) ? `. <em>${bond(g.id)}</em>` : ''}</small></span><i>${PMC.claimed(g)}</i></button>`;
    return `<div class="seg wrap">${PMC.LIVE.map((k) => `<button data-o="${k}" aria-pressed="${k === org}">${ORGS[k].pill || ORGS[k].short}</button>`).join('')}</div>
      <p class="info">${ORGS[org].facts.join('. ')}.</p>${org === 'ttn' ? leagueTab() : org === 'pvh' ? houseTab() : ''}
      ${org === 'ttn' || org === 'pvh' ? '' : `
      ${ch ? `<button class="champ" data-p="${ch.id}" style="${PMC.paint(ORGS[org])}"><span>${org === 'nal' ? 'National champion' : 'Champion'}</span><b>${esc(full(ch))}</b><span>${PMC.record(ch)}${ORGS[org].belt ? `, ${defs(org)} defence${defs(org) === 1 ? '' : 's'}` : ''}</span></button>` : org === 'byc' ? '<p class="info">There is no belt here. Win enough and someone will notice.</p>' : '<p class="info">The belt is vacant.</p>'}
      <div class="list">${top.map((g, i) => row(g, i + 1)).join('')}${mine >= 25 ? row(f(), mine + 1) : ''}</div>`}`;
  }

  function newsTab() {
    if (!W.news.length) return '<section class="block"><h2>News</h2><p>Quiet week.</p></section>';
    let last = null;
    return '<section class="block news">' + W.news.slice(0, 90).map((n) => {
      const h = ago(n.wk), b = n.who.map((id) => (id === W.me ? 'You' : bond(id))).find(Boolean), top = h !== last ? `<h2>${h}</h2>` : ''; last = h;
      return `${top}<button class="item ${n.big ? 'big' : ''} ${b ? 'know' : ''}" data-p="${n.who[0] || ''}">${esc(n.t)}${b && b !== 'You' ? `<small>${b}</small>` : ''}</button>`;
    }).join('') + '</section>';
  }

  function youTab() {
    const x = f(), mood = (n) => (n > 80 ? 'They love you' : n > 55 ? 'Good terms' : n > 35 ? 'Getting tired of you' : 'They have stopped calling');
    const bars = PMC.STATS.map((k, i) => { const v = Math.round(x.st[i]), d = Math.round(x.st[i] - W.year0[i]); return `<div class="stat"><span>${PMC.STAT_NAME[k]}</span><div><i style="width:${v}%"></i></div><b>${v}</b><em class="${d < 0 ? 'dn' : ''}">${d > 0 ? '+' + d : d < 0 ? '\u2212' + -d : ''}</em></div>`; }).join('');
    const pros = x.pro[0] + x.pro[1] + x.pro[2];
    return `<section class="block"><h2>${esc(x.nk ? `${x.fn} "${x.nk}" ${x.ln}` : full(x))}</h2><p>${PMC.KINDS[x.kind].name} out of ${PMC.GYMS[x.gym].name}. Amateur ${x.am.slice(0, x.am[2] ? 3 : 2).join('-')}${pros ? `, professional ${x.pro.slice(0, x.pro[2] ? 3 : 2).join('-')}` : ''}. ${x.ko} by knockout, ${x.sub} by submission.${W.earn ? ` Career earnings $${W.earn.toLocaleString('en-US')}.` : ''}</p></section>
      ${x.o ? `<section class="block"><h2>Legacy</h2>${PMC.legacy(W, x)}</section>` : ''}
      <section class="block"><h2>Your style: ${PMC.KINDS[x.kind].name}</h2>${edge(x.kind)}</section>
      <section class="block"><h2>Skills</h2>${bars}<p class="fine">Change since your last birthday.</p></section>
      ${W.over ? '' : `<section class="block"><h2>Contract</h2>${W.deal ? `<p>${ORGS[W.deal.org].name}. ${C.outText(W.deal)}</p>${PMC.dealTable(W.deal, W.deal.left)}` : `<p>${ORGS[x.org].amateur ? 'Amateurs do not get contracts.' : 'None. You are free to sign with anyone who asks.'}</p>`}<div class="pair"><span>Walking around at</span><b>${W.lb.toFixed(1)} lb</b></div></section>`}
      <section class="block"><h2>How they see you</h2>${PMC.LIVE.filter((k) => k === x.org || x.hist.some((h) => h.org === k)).map((k) => `<div class="pair"><span>${ORGS[k].name}</span><b>${mood(W.rep[k])}</b></div>`).join('')}</section>
      <section class="block"><h2>Fights</h2>${x.hist.length ? history(x.hist.slice().reverse()) : '<p>None yet.</p>'}</section>
      <section class="block"><p class="fine">${saved ? 'Saved on this device after every week.' : 'Saving is blocked in this browser.'}</p><div class="two eq"><button class="btn ghost" data-a="title">Title screen</button>${W.over || W.pend ? '' : '<button class="btn ghost" data-a="retire">Retire</button>'}</div></section>`;
  }
  const history = (list) => list.map((h) => `<div class="hist ${h.r}"><b>${h.r}</b><span>${esc(h.n)}${h.t ? ' <em>title</em>' : ''}<small>${h.m}${/KO|Sub/.test(h.m) ? `, round ${h.rd}` : ''}. ${ORGS[h.org].short}, ${PMC.when(h.w)}</small></span></div>`).join('');

  function profile(id) {
    const g = PMC.person(W, id); if (!g) return;
    if (g.me) { tab = 'you'; return draw(); }
    const x = f(), O = ORGS[g.org], rk = O && PMC.rankOf(W, g), film = g.st && g.org !== 'out', [best, worst] = film ? lead(g) : [], known = g.hist.length >= 3, meet = x.hist.filter((h) => h.o === id), last = g.hist.slice(-6).reverse();
    const where = O ? `${O.name}${rk === 'Champion' ? ', champion' : rk ? `, ranked ${rk}${suffix(rk)}` : ''}` : g.how === 'gone' ? `Now with ${g.to}` : g.how === 'home' ? 'Back on his home circuit' : 'Retired';
    sheet.show(`<div class="card"><h2>${esc(full(g))}</h2><p>${g.nk ? `<b>"${esc(g.nk)}"</b>, ` : ''}${film ? `${PMC.age(W, g)} years old.` : g.left !== undefined ? `Left the sport in ${PMC.date(g.left).year}, at ${Math.floor((g.left - g.born) / 52)}.` : ''} ${PMC.KINDS[g.kind].name} from ${PMC.GYMS[g.gym].name}. ${where}.</p>
      ${edge(g.kind)}
      <div class="rounds"><div>${g.org === 'byc' ? 'Record, he says' : 'Record'}<b>${PMC.claimed(g)}</b></div><div>Knockouts<b>${g.ko}</b></div><div>Submissions<b>${g.sub}</b></div></div>
      ${PMC.legacy(W, g)}
      ${film ? `<p>${known ? `<b>Watch for his ${best}.</b> His ${worst} is the weak spot. ${PMC.toDef(W, g).scout}.` : 'Nobody has much film on him yet.'}</p>` : ''}
      ${O && !W.over ? `<p><b>Your coach:</b> ${g.gym === x.gym ? 'He trains with us. Not happening.' : PMC.coachView(W, g)}</p>` : ''}
      ${meet.length ? `<div><h3>You and him</h3>${history(meet.slice().reverse())}</div>` : ''}
      ${last.length ? `<div><h3>Recent fights</h3>${history(last)}</div>` : ''}
      ${C.canCall(W, g) ? '<button class="btn main" data-x="call">Call him out</button>' : ''}<button class="btn ghost" data-x="close">Close</button></div>`, (b) => { if (b.dataset.g) return PMC.historyTap(W, b.dataset); if (b.dataset.x === 'call') { C.callOut(W, id); persist(); tab = 'home'; draw(); } sheet.hide(); });
  }

  $('body').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.p) return profile(+d.p);
    const past = PMC.historyTap(W, d); if (past) return past === 'sheet' ? null : draw(/^(now|all)/.test(d.h));
    if (d.o) { rankOrg = d.o; return draw(); }
    if (d.yes || d.no) { const m = W.inbox.find((q) => q.id === +(d.yes || d.no)); C.answer(W, m, !!d.yes); persist(); return draw(); }
    if (d.talk) return PMC.talks(W, W.inbox.find((q) => q.id === +d.talk), persist, () => draw());
    if (d.pace) W.camp.pace = d.pace;
    if (d.diet) W.camp.diet = d.diet;
    if (d.mood) W.camp.mood = d.mood;
    if (d.tape) C.send(W, d.tape);
    if (d.a === 'plan') return plan();
    if (d.a === 'ask') C.ask(W);
    if (d.a === 'rest') { W.resting = !W.resting; if (W.resting) W.asked = false; }
    if (d.a === 'title') return home();
    if (d.a === 'focus') return focus();
    if (d.a === 'field') return field();
    if (d.a === 'pull') return sure('Pull out?', W.camp && W.camp.knock ? 'You are injured, so they will understand. You will need about seven weeks.' : 'They have already announced it. The matchmaker will remember this for a long time.', 'Pull out', () => C.pullOut(W));
    if (d.a === 'retire') return sure('Hang them up?', 'This ends your career for good.', 'Retire', () => { C.retire(W); tab = 'home'; });
    persist(); draw(true);
  };
  const sure = (h, p, yes, go) => sheet.show(`<div class="card"><h2>${h}</h2><p>${p}</p><button class="btn main" data-x="no">Keep going</button><button class="btn ghost" data-x="yes">${yes}</button></div>`, (b) => { sheet.hide(); if (b.dataset.x === 'yes') { go(); persist(); draw(); } });
  function focus() {
    const T = { strike: 'Hands and kicks first, power second.', wrestle: 'Takedowns and the lungs to chase them.', grapple: 'Submissions, escapes and mat sense.', engine: 'Cardio and speed. You will not fade.', mind: 'Better reads and sharper striking.', even: 'Everything grows, nothing jumps.' };
    sheet.show(`<div class="card"><h2>Training focus</h2><p>The two skills you focus on grow faster. The rest grow slower.</p><div class="plans">${Object.entries(PMC.FOCUS).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === W.focus}"><b>${v.name}</b><span>${T[k]}</span></button>`).join('')}</div></div>`, (b) => { W.focus = b.dataset.k; persist(); sheet.hide(); draw(true); });
  }
  function plan() {
    const c = C.campView(W); if (!c) return;
    const o = C.bookedEvent(W).bout && W.f[(() => { const b = C.bookedEvent(W).bout; return b.a === W.me ? b.b : b.a; })()];
    sheet.show(`<div class="card"><h2>What is this camp for?</h2><p>The sharper you are on fight night, the more it helps. Change it any time.</p><div class="plans">${Object.entries(C.PLANS).filter(([k]) => k !== 'counter' || o).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === c.plan}"><b>${v.name}</b><span>${k === 'weapon' ? `Your ${PMC.STAT_NAME[PMC.bestOf(f())].toLowerCase()} gets better for one night.` : k === 'counter' ? `Drill the answer to his ${PMC.STAT_NAME[PMC.bestOf(o)].toLowerCase()}. Useless if the opponent changes.` : v.text}</span></button>`).join('')}</div></div>`, (b) => { W.camp.plan = b.dataset.k; persist(); sheet.hide(); draw(true); });
  }
  function field() {
    const b = C.bookedEvent(W); if (!b || !(b.br || b.ev.tryout)) return;
    const ids = b.ev.house ? W.house.ids.filter((id) => !W.house.out.includes(id)) : b.br ? b.br.ids : b.ev.ids;
    sheet.show(`<div class="card"><h2>The field</h2><div class="list">${ids.map((id, i) => { const g = W.f[id]; return `<div class="rk ${g.me ? 'me' : ''}"><b>${i + 1}</b><span>${esc(full(g))}<small>${PMC.KINDS[g.kind].name}, ${PMC.age(W, g)}${bond(id) ? `. <em>${bond(id)}</em>` : ''}</small></span><i>${PMC.claimed(g)}</i></div>`; }).join('')}</div><p>${b.ev.house ? 'You all share one kitchen.' : b.br ? 'First seed meets eighth, second meets seventh, and so on.' : 'No more than three of you leave with a contract.'}</p><button class="btn ghost">Close</button></div>`, () => sheet.hide());
  }

  // ---------------------------------------------------------------- fight night
  function fightNight() {
    const t = C.tonight(W), O = ORGS[t.org], x = f(), o = t.opp, r = t.rules;
    PMC.show('poster');
    const bill = $('bill'); bill.style.background = O.colour; bill.style.color = O.ink;
    bill.innerHTML = `<span>${O.name}, ${esc(t.place)}</span><h1>${esc(x.ln)} <small>vs</small> ${esc(o.ln)}</h1><b>${t.title ? (O.season ? 'The final, for a million dollars' : O.belt ? `For the ${O.short} title` : 'National final') : t.stage || (r.first ? `${r.first / 60} minutes, then ${r.rounds - 1} rounds of ${r.seconds / 60}` : `${r.rounds} rounds of ${r.seconds / 60} minutes`)}</b>`;
    poster.venue = t.org; poster.look(0, lookOf(x)); poster.look(1, lookOf(o)); poster.place(t.rules.small ? 'pocket' : 'range', null, 0, '');
    const hint = C.expects(W, t), kg = t.weight, scars = W.pend.br || W.pend.step ? t.carry[0] : null, sum = scars ? scars.head + scars.body + scars.legs : 0, meet = x.hist.filter((h) => h.o === o.id);
    const tale = [[PMC.claimed(x), 'Record', PMC.claimed(o)], [PMC.age(W, x), 'Age', PMC.age(W, o)], [PMC.KINDS[x.kind].name, 'Style', PMC.KINDS[o.kind].name]];
    if (kg) tale.push([`${Math.round(kg.me)} lb`, 'Weight tonight', `${Math.round(kg.him)} lb`]);
    $('posterBody').innerHTML = `<table>${tale.map((q) => `<tr><td>${q[0]}</td><td>${q[1]}</td><td>${q[2]}</td></tr>`).join('')}</table>
      <p>${o.hist.length >= 3 ? `<b>Scouting:</b> ${PMC.toDef(W, o).scout}.` : '<b>Scouting:</b> nobody has film on him.'} ${PMC.coachView(W, o)}${meet.length ? ` You have met ${meet.length === 1 ? 'once' : meet.length + ' times'} before.` : ''}</p>
      <div class="his"><h3>His style</h3>${edge(o.kind)}</div>
      ${sum > 8 ? `<p><b>You are carrying damage</b> from ${W.pend.ev.house ? 'your last fight in the house' : 'earlier today'}${scars.legs > 18 ? ', mostly in your legs' : scars.head > 22 ? ', mostly to your head' : ''}.</p>` : ''}${W.pend.b && W.pend.b.short === W.me ? '<p><b>Short notice.</b> You start with less stamina.</p>' : W.camp && W.camp.tired > 47 ? '<p><b>You trained too hard.</b> You start tired.</p>' : W.camp && W.camp.tired > 30 ? '<p>You come in a little tired from camp.</p>' : ''}
      ${kg && kg.dry > 20 ? `<p><b>${kg.dry > 40 ? 'The weight cut emptied you.' : 'The weight cut took something.'}</b> Less stamina, and your chin is softer.</p>` : ''}${kg && kg.me - kg.him < -5 ? '<p><b>He is much bigger.</b> He will be stronger in the clinch and hit harder.</p>' : kg && kg.me - kg.him > 5 ? '<p><b>You are much bigger.</b> Lean on him.</p>' : ''}
      ${W.camp && W.camp.knock ? `<p><b>${W.camp.knock.text}</b> You bring that into the fight.</p>` : ''}
      ${hint ? `<p><b>He has watched your fights.</b> He expects you to ${{ strike: 'strike', shoot: 'grapple', slip: 'wait and counter', sprawl: 'sprawl', feint: 'feint' }[hint]}.</p>` : ''}${t.rules.home === 1 ? '<p><b>The crowd is his.</b> Close rounds will go his way.</p>' : t.rules.home === 0 ? '<p><b>The crowd is yours.</b> Close rounds will go your way.</p>' : ''}
      ${W.pend.ev.house ? '<p><b>The cameras are rolling.</b> Fights in the house do not go on your record.</p>' : ''}${W.camp && W.camp.heat && t.org === 'pvh' ? '<p><b>He is angry with you.</b> He will hit harder and think less.</p>' : ''}${r.open ? '<p><b>Open scoring.</b> You will both hear the judges after every round.</p>' : ''}
      ${t.tryout ? `<p><b>They mark ${t.tryout.marks.join(', ').toLowerCase()}.</b> This does not go on your record.</p>` : ''}`;
    $('walkBtn').textContent = C.live(W, t).log.length ? 'Back to the fight' : 'Walk out';
    $('walkBtn').onclick = () => PMC.teach(() => walk(t));
  }

  async function walk(t) {
    audio.start(); persist();
    const x = f(), O = ORGS[t.org], k = C.corner(W, t), live = C.live(W, t);
    C.keepLive(live);
    const { bout, result } = await PMC.runBout(k.me, k.him, { seed: live.seed, plain: !live.v, perks: live.perks, log: live.log, film: k.film, onLog: (log) => { live.log = log; C.keepLive(live); }, rules: t.rules, carry: t.carry, stam: t.stam, venue: t.org, stake: true, banner: `${full(t.opp)}, ${PMC.claimed(t.opp)}. ${O.short}${t.stage ? ', ' + t.stage.toLowerCase() : ''}.` });
    const res = result || { winner: 1, method: 'TKO', detail: 'corner stoppage', round: bout.fight.round, time: bout.fight.len - bout.fight.clock };
    Object.assign(res, bout.fight.after(), { used: bout.brain.total });
    const out = C.finish(W, res); persist(); C.dropLive();
    const rep = PMC.report(bout, res), lines = out.lines.slice();
    if (!out.tryout && out.r !== 'D' && res.winner === null) lines.unshift(out.r === 'W' ? 'The judges had it level, so the referee chose. He chose you.' : 'The judges had it level, so the referee chose. He chose him.');
    if (out.bracket && !out.done) lines.unshift(`You are through. ${W.pend.br.alive.length === 4 ? 'Semi-final next.' : 'One more for the bracket.'}`);
    if (out.bracket && out.done) lines.unshift(out.winner === W.me ? 'Three wins in one weekend. The bracket is yours.' : `${esc(full(W.f[out.winner]))} won the bracket.`);
    if (out.pay) lines.push(`${out.tickets ? `You sold ${out.tickets} tickets and earned` : 'You earned'} $${out.pay.toLocaleString('en-US')}.`);
    if (out.done && out.board) lines.unshift(out.passed ? 'You made it. There is a contract waiting for you.' : 'No contract this time.');
    PMC.show('career'); tab = 'home'; draw();
    sheet.show(`<div class="card">${rep.head}${lines.map((l) => `<p class="ln"><b>${l}</b></p>`).join('')}${out.board ? board(out) : ''}<button class="btn main" data-x="ok">${(out.bracket || out.tryout) && !out.done ? 'Next opponent' : 'Continue'}</button>${rep.body}</div>`, (b) => { if (b.dataset.x !== 'ok') return; sheet.hide(); if (W.pend) fightNight(); else draw(); });
  }

  /* How everybody at the tryout was marked, you included. */
  const board = (o) => `<table class="marks"><tr><th>Fighter</th>${o.marks.map((m) => `<th>${m}</th>`).join('')}<th>Total</th></tr>${o.board.rows.map((x) => `<tr class="${x.me ? 'me' : ''} ${x.ok ? 'in' : ''}"><td>${esc(x.me ? 'You' : x.name)}${x.ok ? '<small>Contract</small>' : ''}</td>${x.marks.map((m) => `<td>${m}</td>`).join('')}<td><b>${x.total}</b></td></tr>`).join('')}</table>`;

  // ---------------------------------------------------------------- the end
  function epitaph() {
    const s = W.over.sum, fights = s.am[0] + s.am[1] + s.am[2] + s.pro[0] + s.pro[1] + s.pro[2], win = s.pro[0] + s.pro[1] ? s.pro[0] / (s.pro[0] + s.pro[1]) : 0, t = s.top;
    const line = s.titles > 2 ? 'They will hang your picture in the hall.' : s.titles ? 'You were a champion once. Nobody can take that back.' : t && t.lvl >= 2 && t.n <= 10 ? 'You were good enough to be feared and never quite got the belt.' :
      s.pro[0] + s.pro[1] > 25 ? 'A working fighter. Half the champions of your time had to get past you.' : s.pro[0] + s.pro[1] > 0 ? (win > 0.5 ? 'You turned professional and won more than you lost. Most people never do either.' : 'You turned professional. It was harder than it looked.') : 'You never turned professional. You still got in there more times than almost anyone.';
    return `<section class="block end"><h2>${esc(full(f()))}</h2><p><b>${line}</b></p><p>${W.over.why ? esc(W.over.why) + ' ' : ''}You retired at ${s.age} after ${s.years} year${s.years > 1 ? 's' : ''} and ${fights} fights.</p>
      <div class="rounds"><div>Amateur<b>${s.am.slice(0, 2).join('-')}</b></div><div>Professional<b>${s.pro.slice(0, 2).join('-')}</b></div><div>Titles<b>${s.titles}</b></div></div>
      ${[['All-time list', s.goat ? `${s.goat.n}${suffix(s.goat.n)} of ${s.goat.of}` : 'Never turned professional'], ['Best ranking', t ? (t.n ? `${t.n}${suffix(t.n)}, ${ORGS[t.org].short}` : `Champion, ${ORGS[t.org].short}`) : 'Never ranked'], ['Best win', s.best ? esc(s.best) : 'None'], ['Knockouts', s.ko], ['Submissions', s.sub], ['Earnings', '$' + s.earn.toLocaleString('en-US')]].map(([a, b]) => `<div class="pair"><span>${a}</span><b>${b}</b></div>`).join('')}</section>`;
  }

  home();
})();
