/* Two rooms where careers are decided without a punch: the matchmaker's office and the weigh-in. */
(function () {
  const PMC = window.PMC, C = PMC.career, { ORGS, sheet, money, audio } = PMC;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lb = (n) => (Math.round(n * 10) / 10).toFixed(1);

  PMC.dealTable = (d, left) => `<div class="deal"><div><span>${d.org === 'ttn' ? 'Seasons' : 'Fights'}${left === undefined ? '' : ' left'}</span><b>${left === undefined ? d.fights : left}</b></div><div><span>To show up</span><b>${money(d.show)}</b></div><div><span>${d.win ? 'If you win' : 'Win bonus'}</span><b>${d.win ? '+' + money(d.win) : 'None'}</b></div></div>`;

  /* save() stores every answer at once, so nobody can reload their way to a better one. */
  PMC.talks = function (W, m, save, done) {
    const O = ORGS[m.org];
    const paint = () => {
      const [name, hint, n] = C.mood(m.talk);
      sheet.show(`<div class="card talks"><h2>${O.name}</h2>${PMC.dealTable(m.deal)}<p>${m.org === 'rbc' ? 'You also get a cut of every ticket you sell. ' : ''}${C.outText(m.deal)}</p>
        <blockquote>${esc(m.talk.said || 'Those are the numbers. What do you say?')}<cite>${esc(O.host)}</cite></blockquote>
        <div class="mood"><span>${name}</span><div role="img" aria-label="Patience ${n} of 3">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><p>${hint}</p></div>
        <div class="plans">${Object.entries(C.ASKS).filter(([k]) => !(k === 'out' && m.org === 'rbc')).map(([k, v]) => `<button data-k="${k}" ${C.canAsk(m, k) ? '' : 'disabled'}><b>${v.name}</b><span>${v.text}</span></button>`).join('')}</div>
        <div class="two eq"><button class="btn ghost" data-x="back">Think it over</button><button class="btn main" data-x="sign">Sign</button></div></div>`, (b) => {
        if (b.dataset.x === 'back') { sheet.hide(); return done(); }
        if (b.dataset.x === 'sign') { C.answer(W, m, true); save(); sheet.hide(); return done(); }
        const still = C.haggle(W, m, b.dataset.k); save();
        if (still) { const y = document.getElementById('sheet').scrollTop; paint(); document.getElementById('sheet').scrollTop = y; return; }
        sheet.show(`<div class="card"><h2>They walked out</h2><p>${esc(O.host)} closes the folder and stands up. There is no offer any more.${m.why === 'renew' ? ' You are a free agent.' : ''}</p><button class="btn main">Continue</button></div>`, () => { sheet.hide(); done(); });
      });
    };
    paint();
  };

  /* The scale. Sweat too little and you miss, too much and you fight on empty legs. */
  PMC.weighIn = function (W, save, next) {
    const s = C.scale(W), org = W.pend.ev.org, O = ORGS[org], b = W.pend.b, opp = W.f[b.a === W.me ? b.b : b.a], shot = b.title; save();
    const bar = () => { const lo = s.lim - 4, hi = Math.max(s.from, s.lim + 4) + 1, at = (v) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)); return `<div class="scale" role="img" aria-label="${lb(s.lb)} pounds, limit ${s.lim}"><i style="width:${at(s.lb)}%" class="${s.lb > s.lim ? 'over' : ''}"></i><u style="left:${at(s.lim)}%"></u><span style="left:${at(s.lim)}%">${s.lim}</span></div>`; };
    const paint = () => {
      const over = s.lb - s.lim;
      sheet.show(`<div class="card weigh"><div class="lbs"><h2>${lb(s.lb)}<small> lb</small></h2><p>${over > 0 ? `<b>${lb(over)} lb over</b> the ${s.lim} lb limit` : `<b>Under</b> the ${s.lim} lb limit`}</p></div>${bar()}
        ${s.water ? '<p>The doctors test your water, so there is no sweating it off here. Step on.</p>' : `<div class="pair"><span>How you feel</span><b class="${s.dry > 33 ? 'hot' : ''}">${C.dryness(s.dry)}</b></div><div class="pair"><span>Hours left before the scale</span><b>${s.left}</b></div>`}
        ${s.said ? `<p><b>${esc(s.said)}</b></p>` : !s.water && over > 0 ? '<p>Sweat it off, one hour at a time. The drier you get, the less you have tomorrow.</p>' : ''}
        ${!s.water && s.left && over > 0 ? `<div class="plans">${Object.entries(C.SWEAT).map(([k, v]) => `<button data-k="${k}"><b>${v.name}</b><span>${v.text}</span></button>`).join('')}</div>` : ''}
        <button class="btn main" data-x="on">Step on the scale</button></div>`, (e) => {
        audio.start();
        if (e.dataset.k) { C.sweat(W, e.dataset.k); save(); const y = document.getElementById('sheet').scrollTop; paint(); document.getElementById('sheet').scrollTop = y; return; }
        if (s.lb > s.lim && s.left && !s.sure && !s.water) { s.sure = true; s.said = `You are still ${lb(over)} lb over and you have time left. Step on now and you miss.`; return paint(); }
        verdict(C.stepOn(W)); save();
      });
    };
    const verdict = (v) => {
      const last = esc(opp.ln), T = {
        made: ['You make weight', s.dry > 33 ? 'You hold on to the rail on the way down. Drink. Eat. Sleep.' : s.dry > 10 ? 'Now drink, eat and sleep.' : 'Easy. You go for dinner.'],
        missed: [`${lb(s.over)} lb too heavy`, `He takes the fight anyway, for a fifth of your pay.${shot ? ' The belt is off the table.' : ''} The matchmaker does not look at you.`],
        his: [`${last} missed weight`, `He is ${s.his} lb too heavy. Fight him and take part of his pay, but he will be bigger and fresher. Or refuse, collect ${money(C.purse(W, org).show)} and go home.`],
        off: ['The fight is off', `${lb(s.over)} lb over. ${last} will not fight you at that weight, and nobody blames him.`],
      }[v];
      sheet.show(`<div class="card weigh"><div class="lbs"><h2>${lb(s.lb)}<small> lb</small></h2></div>${bar()}<h2 class="${v === 'made' ? 'good' : ''}">${T[0]}</h2><p>${T[1]}</p>${v === 'his' ? '<button class="btn main" data-x="fight">Fight him anyway</button><button class="btn ghost" data-x="no">Refuse</button>' : `<button class="btn main" data-x="go">${v === 'off' ? 'Go home' : 'On to fight night'}</button>`}</div>`, (e) => {
        if (v === 'his') { C.hisMiss(W, e.dataset.x === 'fight'); save(); }
        sheet.hide(); next();
      });
    };
    paint();
  };
})();
