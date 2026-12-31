/* Runs one fight on screen: read, choose, time, resolve, follow up. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const $ = (id) => document.getElementById(id);
  const { audio, clamp } = PMC;
  const I = PMC.INTENTS;

  const PATHS = {
    strike: 'M12.0 1.9L14.2 7.9L20.2 5.9L16.9 11.3L22.2 14.7L15.9 15.5L16.6 21.9L12.0 17.4L7.4 21.9L8.1 15.5L1.8 14.7L7.1 11.3L3.8 5.9L9.8 7.9z',
    shoot: 'M5 4v7a5 5 0 005 5h9M14 10.500l5.500 5.500-5.500 5.500',
    slip: 'M20 18V11a6 6 0 00-12 0v8M3 14.500L8 20l5-5.500',
    sprawl: 'M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6z',
    feint: 'M3 15c3-9 6-9 9-3s6 6 9-3M4 21h3M10.500 21h3M17 21h3',
  };
  PMC.icon = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[k]}"/></svg>`;
  const ABORT = { abort: true };

  class Bout {
    constructor(stage, style, opp, coach, opts) {
      const o = (this.opts = opts || {});
      this.stage = stage; this.coach = coach; this.opp = opp;
      const seed = o.seed || (Date.now() ^ (Math.random() * 1e9)) >>> 0;
      this.log = (o.log || []).slice(); this.at = 0; // every choice and tap so far; replaying them rebuilds the fight
      this.fight = new PMC.Fight({ a: { ...style, name: 'You' }, b: opp, seed, rules: o.rules, carry: o.carry, stam: o.stam, plain: o.plain, perks: o.perks });
      PMC.noElbows = this.fight.rules.noElbows; PMC.groundKnees = this.fight.rules.knees; stage.venue = o.venue || null;
      this.brain = new PMC.Brain(opp, this.fight.rng); if (o.film) this.brain.prime(o.film);
      this.seen = Object.fromEntries(I.map((k) => [k, 0]));
      this.now = 0; this.timers = []; this.target = 'head'; this.commit = false; this.paused = false; this.dead = false; this.warned = 0;
      stage.look(0, { tone: style.tone || '#bd8458', hair: style.hair, hairCol: style.hairCol }); stage.look(1, opp);
      stage.actors.forEach((a) => { a.hurt = { head: 0, body: 0, legs: 0 }; a.stam = 100; a.rocked = 0; });
    }

    /* Everything waits on this clock, so pausing or hiding the tab freezes the fight. */
    tick(dt) {
      if (this.paused || this.dead) return;
      this.now += dt * 1000; this.frameAt = performance.now();
      if (this.ring && !this.ring.done) {
        this.ring.t = this.now - this.ring.from;
        if (this.ring.t > this.ring.ms + this.ring.window * 2) this.tapRing();
      }
      if (this.decide) {
        const left = 1 - (this.now - this.decide.from) / this.decide.ms;
        this.bar.style.transform = `scaleX(${clamp(left, 0, 1)})`;
        if (left <= 0) this.decide.expire();
      }
      const due = this.timers.filter((t) => t.at <= this.now);
      this.timers = this.timers.filter((t) => t.at > this.now);
      due.forEach((t) => t.go());
    }

    guard(fn) { return new Promise((ok, no) => { this.reject = no; if (this.dead) return no(ABORT); fn(ok); }); }
    get replaying() { return this.at < this.log.length; }
    /* Every decision goes through here. After a reload the saved ones answer for themselves,
       so the fight carries on from the very exchange you left. */
    async input(live, ok) {
      if (this.replaying) { const v = this.log[this.at++]; if (!this.replaying) { audio.mute = false; this.stage.bursts = []; this.stage.shake = 0; this.stage.flash = 0; } if (!ok || ok(v)) return v; this.log.length = this.at - 1; this.at--; }
      const v = await live();
      this.log.push(v); this.at++;
      if (this.opts.onLog) this.opts.onLog(this.log);
      return v;
    }
    wait(ms) { if (this.replaying) return Promise.resolve(); return this.guard((ok) => this.timers.push({ at: this.now + ms, go: ok })); }
    /* A pause you can skip by tapping. */
    read(ms) { if (this.replaying) return Promise.resolve(); return this.guard((ok) => { const at = this.now; const t = { at: at + ms, go: ok }; this.timers.push(t); this.skip = () => { if (this.now - at > 260) t.at = this.now; }; }); }

    quit() { this.dead = true; if (this.reject) this.reject(ABORT); }

    async run() {
      this.bar = $('timer').firstElementChild;
      const f = this.fight;
      audio.mute = this.replaying;
      try {
        this.scene(); this.hud();
        while (!f.result) {
          audio.murmur(0.05);
          this.scene(); this.hud();
          this.say(f.extra ? 'Deciding round' : f.round === f.maxRounds ? 'Final round' : `Round ${f.round}`, f.round === 1 ? this.opts.banner || `${this.opp.name}, ${this.opp.record}. ${this.opp.style}.` : '', 'even');
          this.idle(''); audio.bell(1);
          await this.wait(1500); this.hush();
          while (!f.result && f.clock > 0) await this.exchange();
          if (f.result) break;
          audio.bell(3); audio.roar(0.6);
          this.say('End of round', '', 'even'); this.idle('');
          await this.wait(1300); this.hush();
          f.endRound();
          if (!f.result) await this.corner();
        }
        await this.finale();
        return f.result;
      } catch (e) { if (e !== ABORT) throw e; return null; }
    }

    /* Where the fight is now, for the stage. */
    get next() { const f = this.fight; return { pos: f.pos, ctrl: f.ctrl, dom: f.dom, word: f.pos === 'ground' ? ['GUARD', 'SIDE CONTROL', 'MOUNT'][f.dom] : f.pos.toUpperCase() }; }
    /* Keeps sound in step with the picture. */
    async watch(plan, first) {
      let now = 0;
      for (const e of plan.events) {
        await this.wait(e.ms - now); now = e.ms;
        if (e.hit) this.land([e.hit]); else if (e.mat) audio.mat(); else if (e.block) audio.hit(2, 'body'); else audio.whiff();
        if (first && (e.hit || e.mat)) { first(); first = null; }
      }
      if (first) first();
      await this.wait(plan.end - now);
    }

    scene() {
      const f = this.fight, w = { range: 'RANGE', pocket: 'POCKET', clinch: 'CLINCH' };
      this.stage.place(f.pos, f.ctrl, f.dom, f.pos === 'ground' ? ['GUARD', 'SIDE CONTROL', 'MOUNT'][f.dom] : w[f.pos], this.replaying);
    }

    hud() {
      const f = this.fight;
      f.f.forEach((x, i) => {
        const a = this.stage.actors[i]; a.hurt = { head: x.head, body: x.body, legs: x.legs }; a.stam = x.stam; a.rocked = x.rocked > 0;
        const el = $('hud' + i);
        if (!el.firstChild) {
          el.innerHTML = `<svg class="man" viewBox="0 0 26 46" role="img"><circle class="head" cx="13" cy="6.500" r="5.500"/><path class="body" d="M5 14h16l3 11h-4l-1 3H7l-1-3H2z"/><path class="legs" d="M7 30h12l1 15h-5l-2-10-2 10H6z"/></svg><div><b></b><div class="bar" role="img"><i></i><u></u></div></div>`;
          el.querySelector('b').textContent = i ? this.opp.short : 'You';
        }
        const heat = (n) => { const t = clamp(n / 85, 0, 1); return `color-mix(in oklab, #e4dccd ${Math.round((1 - t) * 100)}%, #e02f34)`; };
        for (const p of ['head', 'body', 'legs']) el.querySelector('.' + p).style.fill = heat(x[p]);
        const word = (n) => (n < 20 ? 'fresh' : n < 45 ? 'marked' : n < 70 ? 'hurt' : 'badly hurt');
        el.querySelector('.man').setAttribute('aria-label', `Head ${word(x.head)}, body ${word(x.body)}, legs ${word(x.legs)}`);
        const bar = el.querySelector('.bar');
        bar.classList.toggle('low', x.stam < 30); bar.setAttribute('aria-label', `Stamina ${Math.round(x.stam)}`);
        bar.firstChild.style.transform = `scaleX(${x.stam / 100})`; bar.lastChild.style.width = 100 - f.maxStam(i) + '%';
      });
      $('rnd').textContent = `Round ${f.round}`;
      const c = Math.max(0, Math.round(f.clock)); $('clk').textContent = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`;
    }

    say(head, why, tone) {
      const c = $('call'); c.className = 'call on ' + (tone || 'even'); c.textContent = '';
      const b = document.createElement('b'); b.textContent = head; c.append(b);
      if (why) { const s = document.createElement('span'); s.textContent = why; c.append(s); }
    }
    hush() { $('call').classList.remove('on'); }

    strip(signs, head, sub) {
      const s = $('signs'); s.className = 'signs' + (signs.length === 2 ? ' two' : '');
      s.innerHTML = signs.map((k) => (k === '?' ? '<div class="sign dim">?</div>' : `<div class="sign">${PMC.icon(k)}</div>`)).join('');
      $('readHead').textContent = head; $('readSub').textContent = sub || '';
    }
    idle(text) { this.strip([], '', ''); $('controls').innerHTML = `<button class="wait" id="skip"></button>`; $('skip').textContent = text || ''; }

    /* Shows both moves side by side, so every exchange teaches the wheel. */
    versus(mine, his, view, hisView) {
      const adv = PMC.matchup(mine, his);
      const timing = (q) => (q === 1 ? 'Perfect' : q >= 0.7 ? 'Sharp' : q >= 0.48 ? 'Okay' : q > 0.2 ? 'Sloppy' : 'Missed');
      const side = (mv, v, who, win) => `<div class="${win ? 'won' : ''}"><small>${who}</small>${PMC.icon(mv.intent)}<b>${mv.froze ? 'Froze' : PMC.moveName(v, mv)}</b><small>Timing: ${timing(mv.q).toLowerCase()}</small></div>`;
      this.strip([], '', '');
      $('controls').innerHTML = `<div class="versus">${side(mine, view, 'You', adv > 0)}<em>${adv > 0 ? 'beats' : adv < 0 ? 'loses to' : 'against'}</em>${side(his, hisView, this.opp.short, adv < 0)}<span>Tap to continue</span></div>`;
    }

    async exchange() {
      const f = this.fight, st = this.stage, opp = this.opp;
      const his = this.brain.choose(f, 1), tell = f.readTell(0, his), view = f.view(0), hisView = f.view(1);
      if (!f.targets().includes(this.target)) this.target = 'head';

      // 1. read
      st.tell(1, tell.clarity === 'clear' ? tell.looks : null); st.tell(0, null);
      const book = PMC.SIGNS[view === 'top' ? 'bottom' : view === 'bottom' ? 'top' : view === 'clinch' ? 'clinch' : 'stand'];
      const names = tell.signs.map((k) => PMC.INTENT_NAME[k].toLowerCase());
      let head = tell.clarity === 'clear' ? book[tell.signs[0]] : tell.clarity === 'half' ? `A ${names[0]} or a ${names[1]}?` : 'You cannot read him';
      let sub = this.coach ? PMC.COACH[tell.clarity === 'clear' ? tell.signs[0] : tell.clarity] : '';
      const on = this.brain.onTo();
      if (on && f.f[0].stats.exchanges - this.warned > 4) { sub = `Corner: he is waiting for your ${PMC.INTENT_NAME[on].toLowerCase()}. Mix it up!`; this.warned = f.f[0].stats.exchanges; }
      this.strip(tell.signs.length ? tell.signs : ['?'], head, sub);

      // 2. choose
      const mine = { ...(await this.input(() => this.choose(view))) };

      // 3. time
      if (!mine.froze && !this.replaying) st.ready(0, mine);
      if (!mine.froze) this.target = mine.target;
      if (mine.froze) mine.q = 0;
      else { const spec = f.ringSpec(0, mine); mine.q = await this.input(() => this.time(spec, mine, `${PMC.moveName(view, mine)}${mine.commit ? ', loaded up' : ''}`)); }
      his.q = f.cpuTiming(1, his.commit);

      // 4. resolve
      const out = f.resolve(mine, his);
      this.brain.observe(hisView, tell.looks, mine.intent, out, 1);
      this.seen[his.intent]++;
      const words = PMC.describe(out, opp.short);
      if (mine.froze) words.why = out.winner === 1 ? 'You froze and gave him a free move.' : 'You froze, and got away with it.';
      const card = out.cards.find((x) => x.who === 0) || out.cards[0];
      if (card) words.why = card.who ? (card.point ? 'He loses a point for stalling.' : 'The referee warns him for stalling.') : card.point ? 'You lose a point for stalling. Attack or feint.' : 'The referee warns you for stalling. Next time it costs a point.';
      this.versus(mine, his, view, hisView);
      const tellIt = () => { this.say(words.head, words.why, words.tone); this.hud(); };
      if (this.replaying) { tellIt(); this.scene(); } else await this.watch(st.exchange(out, this.next), tellIt);
      await this.read(this.coach ? 2300 : 1500);
      this.hush();

      // 5. the winner decides what is next
      let fin = out.finish;
      if (!fin && out.follow) fin = await this.followUp(out.follow);
      if (fin) await this.finish(fin);
    }

    land(hits) {
      hits.forEach((h) => {
        audio.hit(h.dmg, h.target);
        if (h.by === 1) audio.buzz(clamp(h.dmg * 5, 20, 90)); else if (h.dmg > 9) audio.buzz(18);
      });
    }

    choose(view) {
      const f = this.fight, c = $('controls'), T = f.targets();
      const label = { head: 'Head', body: 'Body', legs: 'Legs' };
      const act = (k, cls) => {
        const nm = PMC.moveName(view, { intent: k, target: this.target });
        return `<button class="act ${cls}" data-act="${k}" aria-label="${nm}. Beats ${PMC.BEATS[k].map((b) => PMC.INTENT_NAME[b]).join(' and ')}"><span class="nm">${PMC.icon(k)}<span>${nm}</span></span><span class="vs">beats ${PMC.BEATS[k].map(PMC.icon).join('')}</span></button>`;
      };
      const paint = () => {
        c.innerHTML = `<div class="row mods"><div class="group" role="group" aria-label="Target">${T.map((t) => `<button data-t="${t}" aria-pressed="${t === this.target}">${label[t]}</button>`).join('')}</div><button class="hard" data-hard aria-pressed="${this.commit}">Go hard</button></div>
          <div class="row">${act('strike', 'attack')}${act('shoot', 'attack')}</div>
          <div class="row three">${act('slip', 'defend')}${act('sprawl', 'defend')}${act('feint', 'fake')}</div>`;
      };
      paint();
      return this.guard((ok) => {
        const done = (mv) => { c.onclick = null; this.key = null; this.decide = null; this.bar.style.transform = 'scaleX(0)'; ok(mv); };
        const pick = (k) => { audio.start(); const mv = { intent: k, target: this.target, commit: this.commit }; this.commit = false; done(mv); };
        c.onclick = (e) => {
          const b = e.target.closest('button'); if (!b || this.paused) return;
          if (b.dataset.act) return pick(b.dataset.act);
          if (b.dataset.t) this.target = b.dataset.t; else this.commit = !this.commit;
          paint();
        };
        this.key = (e) => { const n = '12345'.indexOf(e.key); if (n >= 0) pick(I[n]); };
        if (!this.coach) this.decide = { from: this.now, ms: 5500 + f.f[0].def.iq * 12, expire: () => done({ intent: 'slip', target: 'head', commit: false, froze: true }) };
      });
    }

    /* The ring. Judged on the moment your thumb touched, not when the frame drew. */
    time(spec, mv, label, opts) {
      const o = opts || {}, own = o.own !== undefined ? o.own : mv.intent === 'slip' || mv.intent === 'sprawl';
      const joint = own ? (mv.intent === 'sprawl' ? 'hp' : 'hd') : mv.intent === 'shoot' ? 'hp' : { head: 'hd', body: 'hp', legs: 'lk' }[mv.target];
      $('controls').innerHTML = `<button class="tapzone ${o.red ? 'red' : ''}" id="tapz"><b>Tap</b><span>when the ring meets the band</span></button>`;
      if (!o.quiet) this.strip([mv.intent], label, spec.wobble ? 'You are hurt. The target is swimming.' : spec.window < 62 ? 'Small window. Stay calm.' : '');
      return this.guard((ok) => {
        this.ring = { ...spec, from: this.now + (o.lead === undefined ? 180 : o.lead), t: 0, own, joint };
        this.stage.ring = this.ring; this.ringDone = ok;
      });
    }

    tapRing(stamp) {
      const r = this.ring;
      if (!r || r.done || this.paused) return;
      const lag = stamp && this.frameAt ? clamp(stamp - this.frameAt, -40, 40) : 0;
      const t = this.now - r.from + lag;
      if (stamp !== undefined && t < 120) return; // the tap that chose the move
      const g = PMC.Fight.grade(t - r.ms, r.window);
      r.t = t; r.done = g; audio.tap(g.q); if (g.q === 1) audio.buzz(12);
      const ok = this.ringDone;
      this.timers.push({ at: this.now + 260, go: () => { if (this.ring === r) { this.ring = null; this.stage.ring = null; } ok(g.q); } });
    }

    async followUp(fo) {
      const f = this.fight, st = this.stage, me = fo.who === 0;
      let key;
      if (me) {
        this.strip([], 'You won that one clean', 'Choose what happens next');
        const c = $('controls');
        c.innerHTML = fo.options.map((k) => `<button class="act wide" data-f="${k}"><span class="nm">${PMC.FOLLOW[k][0]}</span><small>${PMC.FOLLOW[k][1]}</small></button>`).join('');
        key = await this.input(() => this.guard((ok) => {
          const go = (k) => { c.onclick = null; this.key = null; this.decide = null; this.bar.style.transform = 'scaleX(0)'; ok(k); };
          c.onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.f && !this.paused) go(b.dataset.f); };
          this.key = (e) => { const k = fo.options['123'.indexOf(e.key)]; if ('123'.includes(e.key) && k) go(k); };
          if (!this.coach) this.decide = { from: this.now, ms: 4500, expire: () => go(fo.options[fo.options.length - 1]) };
        }), (k) => fo.options.includes(k));
      } else key = this.brain.follow(fo.options, f, 1);

      const strike = key === 'combo' || key === 'knee' || key === 'gknee';
      let q = 0;
      if (strike && me) { const spec = f.ringSpec(0, { intent: 'strike' }); q = await this.input(() => this.time(spec, { intent: 'strike', target: 'head' }, PMC.FOLLOW[key][0])); } else if (strike) q = f.cpuTiming(1);
      const seen = f.view(fo.who), out = f.follow(fo.who, key, q), act = () => (this.replaying ? (this.scene(), Promise.resolve()) : this.watch(st.follow(key, fo.who, seen, out.hits, this.next)));
      if (strike) {
        this.idle(''); await act();
        const h = out.hits[0];
        this.say(h ? (me ? 'You keep the pressure on' : `${this.opp.short} keeps coming`) : me ? 'The follow-up misses' : 'You slip the follow-up', h && h.rocked ? (me ? 'He is rocked!' : 'You are rocked!') : '', h ? (me ? 'good' : 'bad') : 'even');
        this.hud(); await this.read(700); this.hush();
      } else {
        this.hud(); const done = act();
        if (!me) { this.idle(''); this.say({ press: `${this.opp.short} steps in`, long: `${this.opp.short} backs off`, clinch: `${this.opp.short} ties you up`, pin: 'You are pinned on the cage', heavy: 'He makes you carry his weight', standup: `${this.opp.short} stands up`, posture: 'He postures up to punch', sweep: `${this.opp.short} sweeps you`, headlock: 'He snaps you down', sub: 'He goes for a submission' }[key], '', 'bad'); await done; await this.read(650); this.hush(); }
        else await done;
      }
      return out.finish;
    }

    /* Three fast rings. This is where fights end. */
    async finish(fin) {
      const f = this.fight, st = this.stage, me = fin.attacker === 0, sub = fin.kind === 'sub';
      audio.roar(1); if (!sub) { st.downed = 1 - fin.attacker; }
      st.zoomTo = st.calm ? 1 : 1.12; if (sub) st.hold(fin.attacker, f.ctrl === fin.attacker ? 'arm triangle' : 'triangle choke');
      this.idle('');
      this.say(me ? (sub ? 'Submission is there!' : 'He is down!') : sub ? 'He has your neck!' : 'You are down!', me ? 'Three taps. Finish it.' : 'Three taps. Survive.', me ? 'good' : 'bad');
      await this.wait(1250); this.hush();
      if (!sub) { f.goGround(fin.attacker, 0); this.scene(); await this.wait(420); }
      const qa = [], qd = [];
      for (let i = 0; i < 3; i++) {
        this.strip([me ? (sub ? 'shoot' : 'strike') : 'sprawl'], me ? (sub ? 'Squeeze' : 'Pour it on') : sub ? 'Fight the hands' : 'Cover up', `Tap ${i + 1} of 3`);
        const q = await this.input(() => this.time(f.finishRingSpec(0, i), { intent: me ? 'strike' : 'sprawl', target: 'head' }, '', { own: !me, red: !me, quiet: true, lead: i ? 60 : 180 }));
        const c = f.cpuTiming(1);
        qa.push(me ? q : c); qd.push(me ? c : q);
        if (this.replaying) continue;
        if (!sub) { const force = me ? q : c; this.timers.push({ at: this.now + st.pound(fin.attacker, i, force), go: () => audio.hit(5 + force * 9, 'head') }); if (i === 2) await this.wait(300); }
        else { st.squeeze(fin.attacker, i); audio.hit(3, 'body'); }
      }
      this.idle('');
      const r = f.resolveFinish(fin, qa, qd);
      st.zoomTo = 1;
      if (r.stopped) {
        audio.bell(4); audio.roar(1); this.hud(); st.stoppage(fin.attacker, f.result.method, f.result.detail);
        this.say(f.result.method === 'Submission' ? (me ? 'He taps!' : 'You tap') : 'It is all over!', '', me ? 'good' : 'bad');
        await this.wait(2000); this.hush();
      } else {
        st.downed = null; st.actors.forEach((a) => (a.face = a.i ? -1 : 1));
        this.say(me ? 'He survives!' : 'You survive!', sub ? 'The hold is broken.' : 'Still in the fight.', me ? 'even' : 'good');
        this.scene(); this.hud(); await this.read(1300); this.hush();
      }
    }

    async corner() {
      const f = this.fight, sheet = PMC.sheet, marks = f.cornerScore(0);
      const me = f.f[0], him = f.f[1], w = { won: 'Yours', lost: 'His', close: 'Too close' };
      const open = f.rules.open ? f.tally(0) : null, lead = open ? open.filter((t) => t[0] > t[1]).length - open.filter((t) => t[1] > t[0]).length : marks.filter((m) => m === 'won').length - marks.filter((m) => m === 'lost').length;
      const talk = me.head > 60 ? 'You are taking too many to the head. Protect yourself.' : me.stam < 40 ? 'You are blowing hard. Pick your moments.' :
        him.stam < 40 ? 'He is exhausted. Make him work.' : him.legs > 45 ? 'He is limping. His shots are slower now.' : him.body > 45 ? 'He folds when you go to the body. Keep going there.' :
          lead > 0 ? 'I like where we are. Do not get greedy.' : lead < 0 ? 'We need this one. Go and take it.' : 'This is anyone\'s fight.';
      const plan = await this.input(() => this.guard((ok) => {
        sheet.show(`<div class="card"><h2>Your corner</h2><p><b>${talk}</b></p>
          ${f.extra ? '<p><b>Level after two rounds.</b> One more decides it.</p>' : ''}<div class="rounds">${open ? open.map((t, i) => `<div>Judge ${i + 1}<b>${t[0]}-${t[1]}</b></div>`).join('') : marks.map((m, i) => `<div>Round ${i + 1}<b>${w[m]}</b></div>`).join('')}</div>
          <p>${open ? 'The scores are read out after every round here. He heard them too.' : "That is your coach's opinion. The judges keep theirs secret."}</p>
          <div class="plans">${PMC.CORNER_PLANS.map((p) => `<button data-plan="${p.id}"><b>${p.name}</b><span>${p.text}</span></button>`).join('')}</div></div>`,
        (b) => b.dataset.plan && ok(b.dataset.plan));
      }));
      if (plan === 'read' && !this.replaying) {
        await this.guard((ok) => sheet.show(`<div class="card"><h2>His habits so far</h2>${PMC.habits(this.seen)}<p>${this.seen.feint >= 0.18 * I.reduce((t, k) => t + this.seen[k], 0) ? 'Remember, his fakes look like strikes and shots.' : 'He is not faking much. Trust what you see.'}</p><button class="btn main" data-go>Back out there</button></div>`, (b) => b.dataset.go !== undefined && ok()));
      }
      sheet.hide();
      f.rest([plan, this.brain.plan(f, 1)]);
    }

    async finale() {
      const r = this.fight.result, st = this.stage;
      audio.murmur(0.05); this.idle('');
      if (/decision|Draw/i.test(r.method)) {
        this.fight.goFeet('range'); this.scene();
        this.say('To the judges', '', 'even'); await this.wait(1700); audio.roar(1);
      }
      if (r.winner !== null) st.celebrate(r);
      this.say(r.winner === 0 ? 'You win' : r.winner === 1 ? `${this.opp.short} wins` : 'Draw', r.method, r.winner === 0 ? 'good' : r.winner === 1 ? 'bad' : 'even');
      await this.read(2300); this.hush();
    }
  }

  PMC.habits = function (counts) {
    const n = I.reduce((t, k) => t + counts[k], 0) || 1, max = Math.max(...I.map((k) => counts[k]), 1);
    return '<div>' + [...I].sort((a, b) => counts[b] - counts[a]).map((k, i) =>
      `<div class="habit ${i ? '' : 'top'}"><span>${PMC.INTENT_NAME[k]}</span><i style="width:${(100 * counts[k]) / max}%"></i><span>${Math.round((100 * counts[k]) / n)}%</span></div>`).join('') + '</div>';
  };
  PMC.Bout = Bout;
})(window);
