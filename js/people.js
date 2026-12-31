/* Fighters as people: names, gyms, talent, growth and decline. You are made of exactly the same stuff. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp } = PMC;
  const STATS = (PMC.STATS = ['strike', 'power', 'wrestle', 'grapple', 'speed', 'cardio', 'chin', 'iq']);
  PMC.STAT_NAME = { strike: 'Striking', power: 'Power', wrestle: 'Wrestling', grapple: 'Jiu-jitsu', speed: 'Speed', cardio: 'Cardio', chin: 'Chin', iq: 'Fight IQ' };

  const FIRST = 'Andre Malik Cody Mateo Wes Tariq Jonah Emeka Luka Darnell Trey Hector Silas Omar Bryce Rafa Kofi Dmitri Shane Isaiah Paolo Travis Yusuf Colby Marco Devin Anton Keanu Niall Jamal Oscar Rhys Vince Bilal Tomas Garrett Sione Eli Marcus Ravi Declan Nico Tobias Amir Lamar Joaquin Stefan Caleb Idris Gino Kyle Aleks Ruben Dante Peter Hamza Cruz Willem Terrence Abel Miles Zane Ivo Felix Rashad Beau Kenji Lorenzo Quinn Samir'.split(' ');
  const LAST = 'Abara Kowalczyk Brandt Okafor Delgado Hanlon Varga Pruett Castellan Boone Tuilagi Marsh Petrov Whitlock Sandoval Achebe Lindqvist Rourke Farouk Becker Ortega Dombrowski Kane Vuković Hollis Mbeki Grady Santoro Yildiz Teague Novak Barrera Quigley Osei Larkin Drummond Haddad Szabo Purcell Ibarra Colvin Nakamura Ferrante Stokes Amari Gallo Ridley Zielinski Tran Maddox Escobedo Voight Kaplan Dunleavy Asante Pacheco Holt Rahimi Leclerc Bauer Cisneros Tate Moreau Kovalenko Whelan Adeyemi Fontaine Roper Salazar Lindgren Burke Dragan Espino Harkin Balogun Sloane Medrano Jessup Koroma Winslow Arroyo Falk Nwosu Tierney Bellamy Cho Hargrove Zamora Pike Obradović Renner Yates Collazo Stroud Demir Mercer Quintero Ashby Solís Gorman'.split(' ');
  const NICK = 'Freight Train|The Mechanic|Lights Out|Smokestack|The Librarian|Hammerhead|Two Times|Bad News|The Plumber|Ironside|Whiplash|The Preacher|Night Shift|Rattlesnake|Choirboy|The Tax Man|Overtime|Brickhouse|Ghost|The Janitor|Pitbull|Sandman|Slow Burn|The Accountant|Wildcat|Snowplow|Cannonball|The Butcher\'s Boy|Mad Dog|Payday|Southside|The Eel|Crowbar|Grizzly|Double Shift|The Surgeon|Thunder|Gravedigger|Stonewall|Moonlight'.split('|');
  const GYMS = [
    ['Ironworks Boxing & MMA', 'strike', 'Lou Bassano'], ['Riverside Wrestling Club', 'wrestle', 'Coach Dale Pruitt'], ['Third Street Jiu-Jitsu', 'grapple', 'Renata Salles'],
    ['Southpaw Social Club', 'strike', 'Mickey Doyle'], ['Millhand Grappling', 'wrestle', 'Teddy Kowal'], ['Lakefront Submission', 'grapple', 'Ana Beltrán'],
    ['Corner Store Kickboxing', 'strike', 'Sam Okoye'], ['Union Hall Fight Team', 'mixed', 'Big Jo Hanley'], ['Railyard MMA', 'mixed', 'Curtis Vale'], ['Basement 9', 'mixed', 'Pete Zeller'],
    ['Hillcrest High mat room', 'wrestle', 'Coach Abrams'], ['Red Brick Muay Thai', 'strike', 'Noi Srisai'], ['Garage Door Jiu-Jitsu', 'grapple', 'Tyler Finch'], ['Foundry Combat', 'mixed', 'Vera Kosta'],
    ['Eastside Boxing Annex', 'strike', 'Hector Luna'], ['The Pit on Fifth', 'mixed', 'Rob Tanner'], ['Lockdown Academy', 'grapple', 'Ines Prado'], ['Grindstone Wrestling', 'wrestle', 'Bill Hruska'],
  ];
  const HOME_GYMS = GYMS.length; // everything after this belongs to fighters from abroad
  const AWAY = {
    cvt: { first: 'Thiago Caio Edson Rafael Jonas Wagner Leandro Igor Davi Murilo Renan Alexandre Fabrício Gilson Otávio Sandro Vitor Zeca Anderson Marcelo'.split(' '),
      last: 'Barros Nogueira Teixeira Cardoso Moraes Pinheiro Falcão Ribeiro Azevedo Lacerda Siqueira Batista Queiroz Vidal Coutinho Furtado Macedo Tavares Peixoto Damasceno'.split(' '),
      gyms: [['Academia Maré', 'grapple', 'Mestre Zito'], ['Porto Sereno Luta Livre', 'grapple', 'Mestre Adão'], ['Casa do Muay Thai', 'strike', 'Jurandir Pires'], ['Clube da Areia', 'mixed', 'Neide Campos'], ['Docas Jiu-Jitsu', 'grapple', 'Mestre Lauro']] },
    nfn: { first: 'Anders Mikael Jonas Eero Lars Henrik Sander Oskar Villem Aksel Joonas Emil Rasmus Tor Marten Kasper Elias Juho Sven Magnus'.split(' '),
      last: 'Halvorsen Lindholm Nieminen Berglund Tamm Eriksen Korhonen Dahlgren Madsen Virtanen Solberg Kask Nyström Hagen Laine Vestergaard Holm Sepp Aalto Bakke'.split(' '),
      gyms: [['Göta Kampsport', 'strike', 'Ulla Ek'], ['Tampere Fight Lab', 'mixed', 'Pekka Rinne'], ['Fjord MMA', 'mixed', 'Odd Haugen'], ['Baltic Boxing House', 'strike', 'Rein Saar'], ['Aarhus Grappling', 'grapple', 'Mette Krogh']] },
    sws: { first: 'Aslan Ruslan Timur Murad Bekzat Nurlan Zaur Islam Daniyar Batyr Magomed Erlan Shamil Temuujin Adlan Arman Kanat Rustam Tamerlan Akhmed'.split(' '),
      last: 'Akhmedov Bekmuratov Tsagaev Omarov Nurzhanov Dzhabrailov Sultanov Iskakov Gadzhiev Batbayar Kaliyev Magomedov Abdulov Zhumabek Khasanov Ismailov Toktarov Aliyev Mukhtarov Ganbold'.split(' '),
      gyms: [['Eagle Pass Wrestling', 'wrestle', 'Uncle Mansur'], ['Astana Combat School', 'mixed', 'Major Seitov'], ['Red Felt Wrestling', 'wrestle', 'Old Batyr'], ['Caspian Sambo', 'grapple', 'Zarema Guseva'], ['Mountain Gate Club', 'wrestle', 'Coach Khalid']] },
  };
  // These two draw from several countries, so names come in matching sets.
  const set = (first, last) => ({ first: first.split(' '), last: last.split(' ') });
  AWAY.kzn = { sets: [set('Haruto Kenta Daisuke Ryo Shota Takumi Hiroki Naoki Yuto Kohei Sota Masato Tetsuya Jun Akira Makoto Shin Eiji Koji Goro', 'Tanabe Morioka Hayashi Fujimoto Nishimura Kuroda Ishihara Matsuda Shimizu Ueno Hattori Sugiyama Kawabe Ogawa Yamane Arakawa Miyata Endo Tsuchida Nagase')],
    gyms: [['Red Sun Dojo', 'mixed', 'Sensei Morita'], ['Osaka Shoot Gym', 'grapple', 'Hana Ide'], ['Katsushika Judo Hall', 'wrestle', 'Old Man Sakai'], ['Shinjuku Kickboxing', 'strike', 'Rei Tachibana'], ['Hakata Grapplers', 'grapple', 'Jiro Hamada']] };
  AWAY.lcc = { sets: [
    set('Somchai Anucha Nattapong Prasert Kiet Wichai Arthit Chaiwat', 'Srisuk Wongsakul Tanaporn Chaiyasit Bunmee Rattana Saengdao Phromma'), set('Wei Jian Kai Zhiyong Boon Eugene Terence Jun', 'Lim Ong Goh Teo Koh Seah Chua Yeo'),
    set('Jomar Rodel Edwin Arnel Nestor Ramil Dindo Crisanto', 'Magbanua Villanueva Dimaculangan Salonga Macaraeg Abella Tolentino Bacani'), set('Rizal Danial Faisal Haziq Bayu Dimas Agus Hendra', 'Siregar Wijaya Halim Rahman Santoso Lubis Hamzah Nasution')],
    gyms: [['Bukit Muay Thai', 'strike', 'Kru Daeng'], ['Jurong Martial Arts', 'mixed', 'Selina Koh'], ['Chiang Mai Stadium Gym', 'strike', 'Kru Somsak'], ['Cebu Fight House', 'strike', 'Boy Alcantara'], ['Straits Jiu-Jitsu', 'grapple', 'Farid Osman']] };
  for (const org in AWAY) for (const g of AWAY[org].gyms) GYMS.push([...g, org]);
  PMC.GYMS = GYMS.map(([name, kind, coach, org], id) => ({ id, name, kind, coach, org }));
  PMC.TONES = ['#f0c6a4', '#dfa67e', '#c98f63', '#a86f48', '#80512f', '#5c3823'];
  /* Same weight, different men: some lean, some thick, some inked. Always the same for the same man. */
  PMC.physique = (id) => { const h = ((id * 2654435761) >>> 0) / 4294967296; return { mass: 0.95 + ((h * 97) % 1) * 0.12, tat: h < 0.52 ? 0 : 1 + Math.floor(((h * 31) % 1) * 3) }; };
  PMC.HAIRS = ['short', 'bald', 'mohawk', 'bun', 'beard'];
  const HAIR_COL = ['#0f0a0d', '#0f0a0d', '#2d1a12', '#5a3418', '#a8752f', '#7c2f18'];

  //           strike power wrestle grapple speed cardio chin iq
  const KINDS = (PMC.KINDS = {
    brawler: { name: 'Brawler', mod: [13, 15, 3, -5, 1, 0, 12, -4], bias: { strike: 0.22, shoot: -0.2, slip: -0.2, sprawl: 0.1, feint: 0 }, targets: { head: 0.8, body: 0.12, legs: 0.08 }, ground: 0.4, commit: 0.33, trait: 'temper',
      tips: ['Swings hard and gets angry when tagged', 'Loads up on everything. Counter him', 'Throws his whole body into every punch'] },
    boxer: { name: 'Boxer', mod: [13, 7, -2, -8, 8, 1, 2, 1], bias: { strike: 0.12, shoot: -0.35, slip: 0.12, sprawl: 0.12, feint: 0.05 }, targets: { head: 0.65, body: 0.35, legs: 0 }, ground: 0.3, commit: 0.2, trait: 'outfighter',
      tips: ['Sharp hands, lost on his back', 'Never kicks. Lives in the pocket', 'Hates being held. Take him down'] },
    kick: { name: 'Kickboxer', mod: [12, 7, -1, -7, 8, 1, 1, 0], bias: { strike: 0.14, shoot: -0.25, slip: 0.05, sprawl: 0.12, feint: 0.05 }, targets: { head: 0.4, body: 0.25, legs: 0.35 }, ground: 0.45, commit: 0.25, trait: null,
      tips: ['Chops the legs early', 'Best at long range. Get close', 'Kicks first, thinks later'] },
    wrest: { name: 'Wrestler', mod: [-8, 0, 12, 0, 0, 7, 1, -2], bias: { strike: 0.12, shoot: 0, slip: -0.05, sprawl: 0.05, feint: 0.05 }, targets: { head: 0.55, body: 0.25, legs: 0.2 }, ground: 1.15, commit: 0.2, trait: 'chain',
      tips: ['One failed shot means another is coming', 'Wants you on the fence and tired', 'Heavy on top. Do not give him the clinch'] },
    bjj: { name: 'Jiu-jitsu', mod: [-8, -6, 1, 15, 0, 1, -1, 4], bias: { strike: 0.05, shoot: 0.1, slip: 0, sprawl: 0, feint: 0.05 }, targets: { head: 0.45, body: 0.3, legs: 0.25 }, ground: 1.25, commit: 0.15, trait: null,
      tips: ['Dangerous off his back', 'Will happily pull you into his world', 'Keep it standing. He wants your neck'] },
    allround: { name: 'Tactician', mod: [2, -3, 1, 1, 2, 2, -1, 9], bias: { strike: 0, shoot: -0.05, slip: 0.06, sprawl: 0.14, feint: 0.05 }, targets: { head: 0.4, body: 0.25, legs: 0.35 }, ground: 0.8, commit: 0.18, trait: 'outfighter',
      tips: ['Remembers what you do twice', 'No holes. You will have to surprise him', 'Fakes more than he throws'] },
  });
  const KIND_ODDS = { brawler: 20, boxer: 13, kick: 18, wrest: 21, bjj: 16, allround: 12 };

  PMC.age = (W, f) => Math.floor((W.wk - f.born) / 52);
  PMC.full = (f) => `${f.fn} ${f.ln}`;
  PMC.stat = (f, k) => f.st[STATS.indexOf(k)];

  /* One number for how good someone is: their best weapons count most. */
  PMC.ovr = function (f) {
    const [s, p, w, g, sp, c, ch, iq] = f.st, t = [s, w, g].sort((a, b) => b - a);
    return t[0] * 0.3 + t[1] * 0.19 + t[2] * 0.09 + p * 0.09 + sp * 0.12 + c * 0.07 + ch * 0.07 + iq * 0.07;
  };

  PMC.makeFighter = function (W, r, o) {
    const land = AWAY[o.loc], from = land && land.sets ? r.pick(land.sets) : land, kind = o.kind || r.weighted(from ? PMC.ORGS[o.loc].kinds : KIND_ODDS), pot = o.pot || clamp(61 + r.gauss() * 8.5, 42, 90), mod = KINDS[kind].mod;
    const age = o.age;
    const f = {
      id: W.nid++, fn: o.fn || r.pick(from ? from.first : FIRST), ln: o.ln || r.pick(from ? from.last : LAST), nk: o.nk !== undefined ? o.nk : !from && r.next() < 0.45 ? r.pick(NICK) : '',
      born: W.wk - age * 52 - Math.floor(r.next() * 52), kind, tone: o.tone !== undefined ? o.tone : Math.floor(r.next() * 6), hair: o.hair || r.pick(PMC.HAIRS), hc: r.pick(HAIR_COL), gym: o.gym !== undefined ? o.gym : from ? r.pick(PMC.GYMS.filter((g) => g.org === o.loc)).id : Math.floor(r.next() * HOME_GYMS),
      cap: mod.map((m) => Math.round(clamp(pot + m * 0.9 + r.gauss() * 4, 25, 97))), st: [], org: o.org, am: [0, 0, 0], pro: [0, 0, 0], ko: 0, sub: 0,
      rt: 1000, hype: 5, free: W.wk, book: 0, last: W.wk - Math.floor(r.next() * 12), run: 0, kod: 0, hist: [], since: W.wk, lie: r.next() < 0.35 ? 1 + Math.floor(r.next() * 4) : 0,
    };
    f.st = f.cap.map((c, i) => clamp((i === 6 ? c * 0.9 : c * 0.6) + r.gauss() * 3, 18, 95));
    if (from) f.loc = o.loc; // born into that scene
    // Live through the years since sixteen.
    const real = f.born; let wk = f.born + 16 * 52;
    for (; wk < W.wk; wk += 13) PMC.grow(f, 13, (wk - real) / 52, null, r);
    return f;
  };

  const FOCUS = (PMC.FOCUS = {
    strike: { name: 'Striking', idx: [0, 1] }, wrestle: { name: 'Wrestling', idx: [2, 5] }, grapple: { name: 'Jiu-jitsu', idx: [3, 7] },
    engine: { name: 'Conditioning', idx: [5, 4] }, mind: { name: 'Film study', idx: [7, 0] }, even: { name: 'A bit of all', idx: [] },
  });
  const GYM_IDX = { strike: [0, 1], wrestle: [2, 5], grapple: [3, 7], mixed: [] };

  /* Weeks of training at a given age. The gap to your ceiling closes fast when young, then time takes over. */
  PMC.grow = function (f, weeks, age, focus) {
    const pace = age < 20 ? 0.0056 : age < 24 ? 0.0047 : age < 28 ? 0.0036 : age < 32 ? 0.002 : 0.0008;
    const main = focus && FOCUS[focus] ? FOCUS[focus].idx : [], gym = GYM_IDX[GYMS[f.gym][1]];
    f.st = f.st.map((v, i) => {
      let m = focus && focus !== 'even' ? (main[0] === i ? 1.9 : main[1] === i ? 1.35 : 0.78) : 1;
      if (gym.includes(i)) m *= 1.18; else if (!gym.length) m *= 1.05;
      let n = v + Math.max(0, f.cap[i] - v) * (1 - Math.exp(-pace * m * weeks));
      const old = [0.004, 0.006, 0.006, 0.003, 0.012, 0.009, 0.007, 0][i], from = [35, 36, 35, 37, 31, 33, 33, 99][i];
      if (age > from) n -= old * weeks * Math.min(6, age - from);
      return Math.round(clamp(n, 15, 97) * 100) / 100;
    });
  };

  /* Turn a person into something the fight engine understands. */
  PMC.toDef = function (W, f) {
    const K = KINDS[f.kind], d = {};
    STATS.forEach((k, i) => (d[k] = f.st[i]));
    const iq = d.iq / 100, o = PMC.ovr(f) / 100;
    return Object.assign(d, {
      id: f.id, kind: f.kind, name: PMC.full(f), short: f.ln, nick: f.nk, record: PMC.claimed(f), style: K.name, trait: K.trait, bias: K.bias, targets: K.targets, ground: K.ground, commit: K.commit,
      timing: clamp(0.31 + iq * 0.3 + o * 0.25, 0.4, 0.82), adapt: clamp((d.iq - 22) / 66, 0.1, 0.95), tone: PMC.TONES[f.tone], hair: f.hair, hairCol: f.hc, ...PMC.physique(f.id),
      scout: K.tips[f.id % K.tips.length],
    });
  };

  const show = (r) => `${r[0]}-${r[1]}${r[2] ? '-' + r[2] : ''}`;
  PMC.record = (f) => show(PMC.isPro(f) ? f.pro : f.am);
  PMC.isPro = (f) => (PMC.ORGS[f.org] && PMC.ORGS[f.org].tier > 1) || f.pro[0] + f.pro[1] + f.pro[2] > 0;
  /* Backyard records are gossip: some fighters round theirs up. */
  PMC.claimed = (f) => (f.org === 'byc' && f.lie && !f.me ? show([f.am[0] + f.lie, Math.max(0, f.am[1] - (f.lie > 2 ? 2 : 1)), f.am[2]]) : PMC.record(f));
})(typeof window !== 'undefined' ? window : globalThis);
