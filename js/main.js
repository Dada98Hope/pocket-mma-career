/* Shared shell: screens, sheets, running a fight, quick fight menu, frame loop. */
(function () {
  const PMC = window.PMC, $ = (id) => document.getElementById(id), { audio } = PMC;
  const KEY = 'pmc-prototype-1';
  const save = { opp: 'kovacs', sty: 'kick', coach: true, sound: true, record: {} };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
  audio.on = save.sound;

  const opp = () => PMC.OPPONENTS.find((o) => o.id === save.opp) || PMC.OPPONENTS[0];
  const perk = (k) => `<span class="perk"><span class="up">${PMC.PERKS[k].pro}</span><span class="dn">${PMC.PERKS[k].con}</span></span>`;
  const sty = () => PMC.STYLES.find((s) => s.id === save.sty) || PMC.STYLES[0];

  // sheets
  const dlg = $('sheet');
  PMC.sheet = {
    show(html, onPick) {
      $('sheetBody').innerHTML = html; dlg.scrollTop = 0;
      $('sheetBody').onclick = (e) => { const b = e.target.closest('button'); if (b) onPick(b); };
      if (!dlg.open) dlg.showModal();
    },
    hide() { if (dlg.open) dlg.close(); },
  };
  dlg.addEventListener('cancel', (e) => e.preventDefault());

  const hero = new PMC.Stage($('heroCanvas')), stage = new PMC.Stage($('stage'));
  const stages = (PMC.stages = [hero]); // decorative ones; drawn only while visible
  hero.headroom = 88;
  let bout = null;
  PMC.debug = () => bout;

  function menu() {
    const seg = (id, list, cur, sub) => { $(id).innerHTML = list.map((x) => `<button data-id="${x.id}" aria-pressed="${x.id === cur}">${x.short || x.name}${sub ? `<small>${sub(x)}</small>` : ''}</button>`).join(''); };
    seg('oppSeg', PMC.OPPONENTS, opp().id, (o) => o.level); seg('stySeg', PMC.STYLES, sty().id);
    const o = opp(), r = save.record[o.id] || [0, 0, 0];
    $('oppInfo').innerHTML = `<b>${o.name}, "${o.nick}"</b> (${o.record}). ${o.style}. ${o.scout}${r[0] + r[1] + r[2] ? ` <b>You against him: ${r[0]}-${r[1]}${r[2] ? '-' + r[2] : ''}.</b>` : ''}`;
    $('styInfo').innerHTML = sty().blurb + perk(sty().kind); $('coach').checked = save.coach;
    hero.look(0, { tone: '#bd8458' }); hero.look(1, o);
    hero.place({ kovacs: 'pocket', temirov: 'clinch', duarte: 'range' }[o.id], null, 0, '');
  }
  $('oppSeg').onclick = (e) => { const b = e.target.closest('button'); if (b) { save.opp = b.dataset.id; store(); menu(); } };
  $('stySeg').onclick = (e) => { const b = e.target.closest('button'); if (b) { save.sty = b.dataset.id; store(); menu(); } };
  $('coach').onchange = (e) => { save.coach = e.target.checked; store(); };

  const HOW = `<h2>How it works</h2>
    <ol class="steps"><li><b>Read</b> the sign he gives you.</li><li><b>Choose</b> a move that beats it.</li><li><b>Tap</b> when the ring meets the band.</li></ol>
    <ul class="wheel">${PMC.INTENTS.map((k) => `<li>${PMC.icon(k)}<b>${PMC.INTENT_NAME[k]}</b><span>beats ${PMC.BEATS[k].map((b) => PMC.INTENT_NAME[b].toLowerCase()).join(' and ')}</span></li>`).join('')}</ul>
    <p><b>Fakes look like attacks.</b> When he shows a strike or a shot, it may be a feint waiting for you to react.</p>
    <p><b>The wheel never changes.</b> Move names change in the clinch and on the mat, but the symbols do not.</p>
    <p><b>Go hard</b> hits harder with a smaller window, costs more stamina, and hurts more if he beats you.</p>
    <p><b>He learns.</b> Repeat yourself and he will be waiting.</p>`;
  const how = (label, back) => PMC.sheet.show(`<div class="card">${HOW}<button class="btn main" data-ok>${label}</button></div>`, back);
  $('howBtn').onclick = () => how('Got it', () => PMC.sheet.hide());

  /* Show the rules once, then carry on. */
  PMC.teach = (then) => { if (save.seen) return then(); how('Fight', () => { save.seen = 1; store(); PMC.sheet.hide(); then(); }); };
  $('startBtn').onclick = () => {
    audio.start();
    PMC.teach(start);
  };

  const show = (PMC.show = (id) => {
    document.querySelectorAll('.screen').forEach((s) => (s.hidden = s.id !== id));
    stages.forEach((s) => s.resize());
  });

  /* Runs one fight on screen. Resolves to { bout, result }; result is null if you walked away. */
  PMC.runBout = async function (me, them, opts) {
    show('fight');
    $('hud0').textContent = ''; $('hud1').textContent = '';
    stage.resize(); stage.reset(); stage.ring = null;
    const b = (bout = new PMC.Bout(stage, me, them, save.coach, opts));
    const result = await b.run();
    bout = null; stage.ring = null; audio.murmur(0);
    return { bout: b, result };
  };
  PMC.settings = save; PMC.storeSettings = store;

  async function start() {
    const { bout: b, result: r } = await PMC.runBout(sty(), opp());
    if (!r) return home();
    const rec = (save.record[opp().id] = save.record[opp().id] || [0, 0, 0]);
    rec[r.winner === 0 ? 0 : r.winner === 1 ? 1 : 2]++; store();
    results(b, r);
  }
  function home() { PMC.sheet.hide(); show('menu'); menu(); }
  PMC.quickMenu = home; $('menuBack').onclick = () => PMC.home();

  /* The two tables every result screen shares. */
  PMC.report = function (b, r) {
    const [a, o] = b.fight.f.map((x) => x.stats), t = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
    const seen = b.brain.total, I = PMC.INTENTS, n = I.reduce((x, k) => x + seen[k], 0), top = I.reduce((x, k) => (seen[x] >= seen[k] ? x : k)), share = Math.round((100 * seen[top]) / n);
    const lesson = share >= 45 ? `You chose ${PMC.INTENT_NAME[top].toLowerCase()} ${share}% of the time. A sharp opponent will build his whole night around that.` : share >= 33 ? `You leaned on ${PMC.INTENT_NAME[top].toLowerCase()} (${share}%), but kept him guessing.` : 'You were very hard to predict.';
    // Two judges have to agree on a winner. Say so when they do not.
    const level = r.totals ? r.totals.filter((x) => x[0] === x[1]).length : 0, ahead = r.totals ? r.totals.filter((x) => x[0] > x[1]).length : 0;
    const draw = r.winner === null && r.totals ? (level === 3 ? ['Unanimous draw', 'All three judges had it level.'] : level === 2 ? ['Majority draw', `Two judges had it level and one had ${ahead ? 'you' : 'him'} ahead. It takes two judges to win.`] : ['Split draw', 'One judge for you, one for him, one level. It takes two judges to win.']) : null;
    const by = draw ? draw[0] : r.totals || r.votes ? r.method : `${r.method}${r.detail ? ` (${r.detail})` : ''}, round ${r.round}, ${t(r.time)}`;
    const row = (x, l, y) => `<tr><td>${x}</td><td>${l}</td><td>${y}</td></tr>`;
    const pct = (x, y) => (y ? Math.round((100 * x) / y) : 0) + '%';
    const title = r.winner === 0 ? 'You win' : r.winner === 1 ? 'You lose' : 'Draw';
    return { head: `<div class="result ${r.winner === 0 ? 'win' : ''}"><h2>${title}</h2><p><b>${by}</b></p>${draw ? `<p>${draw[1]}</p>` : ''}</div>`, body: `${r.votes ? `<div class="rounds">${r.votes.map((v, i) => `<div>Judge ${i + 1}<b>${v ? b.opp.short : 'You'}</b></div>`).join('')}</div>` : ''}${r.totals ? `<div class="rounds">${r.totals.map((x, i) => `<div>Judge ${i + 1}<b>${x[0]}-${x[1]}</b></div>`).join('')}</div>` : ''}
      <table><tr><th>You</th><th></th><th>${b.opp.short}</th></tr>
      ${row(a.landed, 'Strikes landed', o.landed)}${row(Math.round(a.dmg), 'Damage', Math.round(o.dmg))}${row(`${a.td}/${Math.max(a.tdTry, a.td)}`, 'Takedowns', `${o.td}/${Math.max(o.tdTry, o.td)}`)}${row(t(a.control), 'Control time', t(o.control))}${row(pct(a.reads, a.exchanges), 'Right reads', pct(o.reads, o.exchanges))}${row(pct(a.perfect, a.timed), 'Perfect timing', pct(o.perfect, o.timed))}</table>
      <div><h3>What he learned about you</h3>${PMC.habits(seen)}<p>${lesson}</p></div>` };
  };

  function results(b, r) {
    const p = PMC.report(b, r);
    PMC.sheet.show(`<div class="card">${p.head}${p.body}
      <div class="two"><button class="btn ghost" data-x="home">Change fight</button><button class="btn main" data-x="again">Rematch</button></div></div>`,
    (btn) => { PMC.sheet.hide(); btn.dataset.x === 'again' ? start() : home(); });
  }

  function pause() {
    if (!bout || bout.dead || bout.paused || dlg.open) return;
    bout.paused = true; audio.murmur(0);
    const draw = () => PMC.sheet.show(`<div class="card"><h2>Paused</h2><button class="btn main" data-p="go">Resume</button><button class="btn ghost" data-p="how">How it works</button><button class="btn ghost" data-p="snd">Sound: ${save.sound ? 'on' : 'off'}</button><button class="btn ghost" data-p="quit">${bout.opts.stake ? 'Throw in the towel (you lose)' : 'Leave the fight'}</button></div>`, (b) => {
      const k = b.dataset.p;
      if (k === 'how') return how('Back', draw);
      if (k === 'snd') { save.sound = !save.sound; store(); audio.set(save.sound); return draw(); }
      PMC.sheet.hide(); bout.paused = false;
      if (k === 'quit') bout.quit(); else audio.murmur(0.05);
    });
    draw();
  }
  $('pauseBtn').onclick = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // Tap anywhere on the fight screen to time the ring or skip a line of commentary.
  $('fight').addEventListener('pointerdown', (e) => {
    if (!bout || e.target.closest('#pauseBtn')) return;
    if (bout.ring) bout.tapRing(e.timeStamp); else if (bout.skip) bout.skip();
  });
  window.addEventListener('keydown', (e) => {
    if (!bout || dlg.open) return;
    if (e.key === 'Escape') return pause();
    if (bout.ring && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) bout.tapRing(e.timeStamp); } else if (bout.key && !e.repeat) bout.key(e);
  });
  window.addEventListener('resize', () => { stages.forEach((s) => s.resize()); stage.resize(); });

  let last = performance.now(), pace = 0.016;
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (dt && dt < 0.1) { pace += (dt - pace) * 0.01; if (pace > 0.042) PMC.simpleBodies = true; } // a phone that cannot keep up gets bodies without shading
    if (bout) { bout.tick(dt); if (!bout || !bout.paused) stage.update(dt); stage.draw(); } else for (const s of stages) if (s.c.offsetParent) { s.update(dt); s.draw(); }
    requestAnimationFrame(frame);
  }
  menu(); hero.resize();
  const ro = new ResizeObserver(() => { stages.forEach((s) => s.resize()); stage.resize(); }); ro.observe($('stageBox')); ro.observe($('app'));
  requestAnimationFrame(frame);
})();
