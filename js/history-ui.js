/* The History tab: the greatest of all time, every belt's story, and the sport year by year. Returns HTML; career-ui.js handles the taps. */
(function () {
  const PMC = window.PMC, C = PMC.career, { ORGS, full, suffix, sheet } = PMC;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { part: 'goat', org: 'apx', now: false, all: false };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, pct = (a, b) => (b ? Math.round((100 * a) / b) : 0) + '%', rec = (q) => `${q[0]}-${q[1]}${q[2] ? '-' + q[2] : ''}`;
  const span = (w) => (w < 9 ? plural(Math.max(1, w), 'week') : w < 100 ? plural(Math.round(w / 4.34), 'month') : `${(w / 52).toFixed(1)} years`);
  const link = (W, id, name) => (PMC.person(W, id) ? `<button class="name" data-p="${id}">${esc(name)}</button>` : `<b class="name">${esc(name)}</b>`);

  PMC.historyTab = function (W) {
    const parts = { goat: 'Greatest', orgs: 'Organizations', years: 'Years' };
    return `<div class="seg" role="group" aria-label="History">${Object.entries(parts).map(([k, v]) => `<button data-h="part:${k}" aria-pressed="${k === S.part}">${v}</button>`).join('')}</div>${{ goat, orgs, years }[S.part](W)}`;
  };
  /* Returns true when the tap was ours. */
  PMC.historyTap = function (W, d) {
    if (d.y) { year(W, +d.y); return 'sheet'; }
    if (d.g) { sum(W, +d.g); return 'sheet'; }
    if (!d.h) return false;
    const [k, v] = d.h.split(':'); if (k === 'how') { how(); return 'sheet'; }
    if (k === 'org') { S.org = v; S.all = false; } else if (k === 'now') S.now = v === '1'; else if (k === 'all') S.all = true; else S.part = v;
    return true;
  };

  // ---------------------------------------------------------------- the greatest
  /* His best place in the sport, in a few words. */
  function fame(f) {
    const best = PMC.LIVE.slice().reverse().find((o) => o !== 'pvh' && f.o[o] && f.o[o][5]), n = PMC.goat(f).n;
    return best ? `${ORGS[best].short} champion${n.df ? `, ${plural(n.df, 'defence')}` : ''}` : `${plural(n.ko, 'knockout')}, no belt`;
  }
  const where = (f) => (f.org === 'out' ? `Retired ${PMC.date(f.left).year}` : ORGS[f.org].short);
  function goat(W) {
    const list = PMC.goatList(W), ranked = list.map((x, i) => ({ ...x, n: i + 1 })), show = (S.now ? ranked.filter((x) => x.f.org !== 'out') : ranked).slice(0, 50), mine = ranked.find((x) => x.f.me);
    const row = ({ f, pts, n }) => `<button class="rk goat ${f.me ? 'me' : ''}" data-p="${f.id}"><b>${n}</b><span>${esc(full(f))}<small>${rec(f.pro)}. ${fame(f)}. ${where(f)}</small></span><i>${pts}</i></button>`;
    return `<div class="seg" role="group" aria-label="Who to show"><button data-h="now:0" aria-pressed="${!S.now}">All time</button><button data-h="now:1" aria-pressed="${S.now}">Still fighting</button></div>
      <button class="focus" data-h="how:1"><span>${plural(list.length, 'professional')} ranked by what they did</span><b>How points are counted</b><i>Show</i></button>
      <div class="list">${show.map(row).join('')}${mine && !show.some((x) => x.f.me) ? row(mine) : ''}</div>
      ${mine ? '' : '<p class="info">You are not on this list yet. It starts with your first professional fight.</p>'}`;
  }
  function how() {
    const V = PMC.VALUE, G = PMC.GOAT, by = {}; PMC.LIVE.filter((o) => V[o]).forEach((o) => (by[V[o]] = by[V[o]] || []).push(ORGS[o].short));
    sheet.show(`<div class="card"><h2>How points are counted</h2><p>A win is worth more the bigger the stage.</p>
      <div>${Object.keys(by).sort((a, b) => b - a).map((v) => `<div class="pair"><span>${by[v].join(', ')}</span><b>${v}</b></div>`).join('')}<div class="pair"><span>Small shows</span><b>1</b></div></div>
      <h3>Then add it up</h3><div>${[['Winning a title', `${G.title} wins there`], ['Defending it', `${G.defence} wins there`], ['Each knockout or submission', `+${G.finish}`], ['Each fight, for showing up', `+${G.fight}`], ['Longest win streak', `+${G.streak} a win`], ['Each loss', 'Half a win there, taken off']].map(([a, b]) => `<div class="pair"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
      <p>An Apex title is worth ${V.apx * G.title} points. Amateur fights do not count. The same sum is used for you.</p><button class="btn main">Close</button></div>`, () => sheet.hide());
  }
  /* One man's sum, line by line. */
  function sum(W, id) {
    const f = PMC.person(W, id); if (!f || !f.o) return; const s = PMC.goat(f), n = s.n, i = PMC.goatList(W).findIndex((x) => x.f.id === id) + 1;
    const rows = [[plural(n.w, 'win'), s.wins], [plural(n.ko, 'knockout'), s.ko], [plural(n.sub, 'submission'), s.sub], [plural(n.t + ((f.o.pvh && f.o.pvh[5]) || 0), 'title'), s.titles], [plural(n.df, 'defence'), s.defences], [plural(n.w + n.l + n.d, 'fight'), s.fights], [`Best streak, ${n.bs}`, s.streak], [n.l === 1 ? '1 loss' : `${n.l} losses`, s.losses]];
    sheet.show(`<div class="card"><h2>${esc(full(f))}</h2><p><b>${i}${suffix(i)} on the all-time list</b></p><div>${rows.map(([a, b]) => `<div class="pair"><span>${a}</span><b>${b < 0 ? '\u2212' + -b : b}</b></div>`).join('')}<div class="pair total"><span>Total</span><b>${s.total}</b></div></div><button class="btn main">Close</button></div>`, () => sheet.hide());
  }
  /* A career, organization by organization. Used on profiles and on your own page. */
  PMC.legacy = function (W, f) {
    if (!f.o) return ''; const i = PMC.goatList(W).findIndex((x) => x.f.id === f.id) + 1, V = PMC.VALUE; if (!i) return '';
    const l = Object.keys(f.o).filter((o) => f.o[o].some((n) => n)).sort((a, b) => V[b] - V[a]);
    return `<div class="legacy">${l.map((o) => { const q = f.o[o], t = q[5]; return `<div class="pair"><span>${o === 'free' ? 'Small shows' : ORGS[o].name}${t ? `<small>${o === 'pvh' ? 'Won the show' : `Champion${t > 1 ? ` ${t} times` : ''}${q[6] ? `, ${plural(q[6], 'defence')}` : ''}`}</small>` : ''}</span><b>${rec(q)}</b></div>`; }).join('')}
      ${f.aw && f.aw.length ? `<div class="pair"><span>Fighter of the year</span><b>${f.aw.join(', ')}</b></div>` : ''}<button class="focus" data-g="${f.id}"><span>All-time list</span><b>${i}${suffix(i)}, ${PMC.goat(f).total} points</b><i>See why</i></button></div>`;
  };

  // ---------------------------------------------------------------- organizations
  const HOW = (h) => ({ lost: 'Lost it in the cage', retired: 'Retired', left: 'Left', stripped: 'Stripped of it' }[h] || `Left for ${ORGS[h] ? ORGS[h].short : 'somewhere bigger'}`);
  function orgs(W) {
    const org = S.org, O = ORGS[org], list = (W.annals.reigns[org] || []).slice().reverse(), r = PMC.records(W, org), m = r.marks, yearly = list.length && list[0].y, ch = !yearly && W.f[W.champ[org]];
    const rows = (S.all ? list : list.slice(0, 10)).map((x) => {
      const mine = x.id === W.me ? ' me' : '';
      if (x.y) return `<div class="reign${mine}"><b class="n">${x.y}</b><div>${link(W, x.id, x.n)}<small>${x.b ? `Beat ${esc(x.b)} in the final` : ''}</small></div></div>`;
      const end = x.e === undefined ? W.wk : x.e;
      return `<div class="reign${mine}"><b class="n">${list.length - list.indexOf(x)}</b><div>${link(W, x.id, x.n)}<small>${PMC.when(x.w)} to ${x.e === undefined ? 'now' : PMC.when(end)}. ${x.d ? plural(x.d, 'defence') : 'No defences'}.${x.b ? ` ${x.id && x.d === undefined ? '' : 'Won it against'} ${esc(x.b)}.` : ''}${x.e === undefined ? '' : ` ${HOW(x.h)}.`}</small></div><i>${span(end - x.w)}</i></div>`;
    }).join('');
    const best = [['Most wins', r.wins], ['Most knockouts', r.ko], ['Most submissions', r.sub], [org === 'ttn' ? 'Most seasons won' : 'Most titles', org === 'pvh' || !O.belt ? null : r.titles], ['Most defences', r.defences]].filter((x) => x[1] && x[1].n > 0 && org !== 'pvh');
    return `<div class="seg wrap" role="group" aria-label="Organization">${PMC.LIVE.map((k) => `<button data-h="org:${k}" aria-pressed="${k === org}">${ORGS[k].pill || ORGS[k].short}</button>`).join('')}</div>
      <section class="block founded" style="--c:${O.top ? O.ink : O.colour}"><h2>${O.name}</h2><p><b>Since ${O.founded}.</b> ${esc(O.story)}</p></section>
      ${ch ? `<button class="champ" data-p="${ch.id}" style="${PMC.paint(O)}"><span>Champion</span><b>${esc(full(ch))}</b><span>${PMC.record(ch)}, ${plural(W.defences[org] || 0, 'defence')}</span></button>` : ''}
      ${m[1] && !O.amateur && org !== 'pvh' ? `<div class="rounds"><div>Cards<b>${m[0].toLocaleString('en-US')}</b></div><div>Fights<b>${m[1].toLocaleString('en-US')}</b></div><div>Finished early<b>${pct(m[2] + m[3], m[1])}</b></div></div>` : ''}
      ${best.length ? `<section class="block"><h2>Record book</h2>${best.map(([t, x]) => `<div class="pair"><span>${t}</span><b>${link(W, x.f.id, full(x.f))} ${x.n}</b></div>`).join('')}${r.long ? `<div class="pair"><span>Longest reign</span><b>${link(W, r.long.x.id, r.long.x.n)} ${span(r.long.n)}</b></div>` : ''}</section>` : ''}
      <section class="block"><h2>${org === 'nal' ? 'National champions' : org === 'pvh' ? 'Winners' : org === 'ttn' ? 'Season champions' : 'Champions'}</h2>${rows || `<p>${org === 'byc' ? 'There has never been a belt here. Everybody who ever got anywhere started in a place like this.' : 'Nobody yet.'}</p>`}
      ${list.length > 10 && !S.all ? `<button class="btn ghost" data-h="all:1">Show all ${list.length}</button>` : ''}${rows && O.founded < 2006 ? '<p class="fine">Nobody kept proper records before 2006.</p>' : ''}</section>`;
  }

  // ---------------------------------------------------------------- years
  function years(W) {
    const l = W.annals.years.slice().reverse();
    return `<section class="block"><p>Pick a year to see who held the belts and what people talked about.</p></section><div class="list">${l.map((e) => { const apx = PMC.championsOf(W, e.y).find((x) => x.org === 'apx'); return `<button class="rk yr" data-y="${e.y}"><b>${e.y}</b><span>${e.foy ? esc(e.foy.n) : apx ? esc(apx.x.n) : 'No awards kept'}<small>${e.foy ? `Fighter of the Year, ${e.foy.r}` : apx ? 'Apex champion' : ''}</small></span></button>`; }).join('') || '<p class="info">The first year is not over yet.</p>'}</div>`;
  }
  function year(W, y) {
    const e = W.annals.years.find((x) => x.y === y), born = PMC.LIVE.filter((o) => ORGS[o].founded === y); if (!e) return;
    const held = PMC.championsOf(W, y), belts = PMC.LIVE.filter((o) => held.some((h) => h.org === o) || (PMC.LINEAGE.includes(o) && ORGS[o].founded < y && y > 2005 && (W.annals.reigns[o] || []).some((r) => r.w <= (y + 1 - PMC.epoch) * 52))).reverse().map((org) => held.find((h) => h.org === org) || { org });
    sheet.show(`<div class="card"><h2>${y}</h2>
      ${born.length ? `<p><b>${born.map((o) => ORGS[o].name).join(' and ')} opened ${born.length > 1 ? 'their' : 'its'} doors.</b></p>` : ''}
      ${e.foy ? `<div><h3>Fighter of the Year</h3><p><b>${esc(e.foy.n)}</b>, ${e.foy.r}${ORGS[e.foy.org] ? `, ${ORGS[e.foy.org].name}` : ''}.</p></div>` : ''}
      ${e.up ? `<div><h3>Upset of the year</h3><p><b>${esc(e.up.wn)}</b> beat ${esc(e.up.ln)} in ${ORGS[e.up.org].name}.</p></div>` : ''}
      <div><h3>Champions at the end of the year</h3>${belts.map(({ org, x }) => `<div class="pair ${x && x.id === W.me ? 'me' : ''}"><span>${ORGS[org].short}</span><b>${x ? esc(x.n) : 'Vacant'}</b></div>`).join('')}</div>
      ${e.goat ? `<p>Greatest of all time by then: <b>${esc(e.goat.n)}</b>, ${e.goat.p} points.</p>` : ''}<button class="btn main">Close</button></div>`, () => sheet.hide());
  }
})();
