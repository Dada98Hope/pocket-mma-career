/* The organizations. Rules change how you fight, not just the logo.
   tier: 0 Backyard, 1 National, 2 Rust Belt, 3 the first step out into the world, 4 the big houses of the east and the Titan season, 5 Vanguard, 6 Apex.
   phase: which week of its cycle an organization books on. pay: what a man of average worth is offered. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  PMC.ORGS = {
    byc: {
      id: 'byc', name: 'Backyard Amateur Circuit', founded: 1988, story: 'Nobody founded it. Somebody\'s cousin had a trampoline mat and a cash box, and people kept coming back.', short: 'Backyard', colour: '#f3b72c', ink: '#1b1418', amateur: true, tier: 0, lift: -160, size: 310,
      every: 1, phase: 0, bouts: 10, lead: 2, rules: { rounds: 3, seconds: 120, noElbows: true, sting: 1.55 },
      facts: ['Two-minute rounds', 'No elbows', 'Records are whatever people claim'],
      places: ['the old tyre shop', 'Hanley\'s barn', 'a church car park', 'the scrapyard', 'behind the diner', 'Uncle Ray\'s garage', 'the closed swimming pool', 'the fairground'],
      host: 'Big Sal, matchmaker',
    },
    nal: {
      id: 'nal', name: 'National Amateur League', founded: 1979, story: 'College coaches started it so their wrestlers had somewhere to go in the winter. Its November finals are where professionals come to shop.', short: 'National', colour: '#2246c9', ink: '#fbf6ea', amateur: true, tier: 1, lift: -60, size: 115,
      every: 4, phase: 1, brackets: 2, lead: 3, rules: { rounds: 3, seconds: 180, noElbows: true, sting: 1.25 },
      facts: ['Eight-man brackets, one weekend', 'Damage carries into the next fight', 'Official records'],
      places: ['Dayton sports hall', 'Erie Community College', 'Toledo field house', 'Akron arena', 'Flint civic centre', 'Scranton sports hall'],
      host: 'Joan Pruitt, League office',
    },
    rbc: {
      id: 'rbc', name: 'Rust Belt Cagefights', founded: 1999, story: 'The mills closed and the halls stayed. Small cages, hard men, and tickets sold by hand.', short: 'Rust Belt', colour: '#b8452a', ink: '#fbf6ea', amateur: false, tier: 2, lift: 0, belt: true, title: { rounds: 5 }, size: 130, pay: { show: 400, win: 500, title: 4000, fights: 4 },
      every: 2, phase: 1, bouts: 9, lead: 5, rules: { rounds: 3, seconds: 300, small: true, sting: 1.05 },
      facts: ['Professional', 'Small cage, nowhere to hide', 'Paid by the tickets you sell'],
      places: ['Youngstown Steelworkers\' Hall', 'Gary Armory', 'Buffalo Dockside', 'Cleveland Foundry', 'Pittsburgh Union Hall', 'Detroit Engine Works'],
      host: 'Marla Voss, Rust Belt',
    },
    cvt: {
      id: 'cvt', name: 'Costa Vale Tudo', founded: 1991, story: 'It began in an empty bullring, one gym against another, until nobody was left standing. The rules came later.', short: 'Costa', colour: '#0f7a52', ink: '#fbf6ea', tier: 3, lift: 95, belt: true, title: { rounds: 5 }, size: 64, locals: 46, away: true, pay: { show: 5000, win: 2000, title: 15000, fights: 4 },
      every: 3, phase: 0, bouts: 8, lead: 6, rules: { rounds: 3, seconds: 300, sting: 0.98, ref: 8, subs: 0.14 }, love: { bjj: 1, brawler: 0.6 }, kinds: { brawler: 24, boxer: 6, kick: 14, wrest: 10, bjj: 38, allround: 8 },
      facts: ['The referee almost never stands you up', 'The crowd leans on the judges, and you are the visitor', 'Bonus for every finish'],
      places: ['the old bullring, Porto Sereno', 'Ginásio da Praia', 'Mercado Velho', 'Docas Arena', 'the samba hall, Santa Rita'], host: 'Dona Célia, Costa Vale Tudo',
      tryout: { offset: 4, name: 'Open mat challenge', seconds: 300, rounds: 1, fights: 1, foe: 'local', marks: ['Fight', 'Daring', 'Heart'], how: 'One round against one of their own, with the whole gym watching. They want takedowns, submissions and nerve.' },
    },
    nfn: {
      id: 'nfn', name: 'Nordic Fight Night', founded: 2010, story: 'Two referees and a statistician wanted a sport that could be judged fairly. They are still arguing about it.', short: 'Nordic', colour: '#a9dbe8', ink: '#1b1418', tier: 3, lift: 95, belt: true, title: { rounds: 5 }, size: 64, locals: 46, pay: { show: 9000, win: 0, title: 15000, fights: 4 },
      every: 3, phase: 1, bouts: 8, lead: 6, rules: { rounds: 3, seconds: 300, strict: true, sting: 1 }, love: { allround: 1, kick: 0.6, boxer: 0.6 }, kinds: { brawler: 6, boxer: 22, kick: 24, wrest: 12, bjj: 10, allround: 26 },
      facts: ['Judges reward clean work, not control', 'Stalling gets a warning, then costs a point', 'Paid the same, win or lose'],
      places: ['Harbour Hall, Gothenburg', 'Tampere Ice Hall', 'Bergen Concert House', 'Aarhus Arena', 'Tallinn Song Hall'], host: 'Signe Dahl, Nordic Fight Night',
      tryout: { offset: 13, name: 'Scouting camp', seconds: 300, rounds: 1, fights: 1, foe: 'peer', marks: ['Reading', 'Precision', 'Composure'], how: 'One round against another hopeful. Winning is not the point. They mark right reads, clean work and a cool head.' },
    },
    sws: {
      id: 'sws', name: 'Steppe Warriors', founded: 2004, story: 'A colonel, a tent and five hundred wrestlers. Champions here are given horses.', short: 'Steppe', colour: '#8c2f63', ink: '#fbf6ea', tier: 3, lift: 95, belt: true, title: { seconds: 300 }, size: 64, locals: 46, pay: { show: 3500, win: 10500, title: 20000, fights: 4 },
      every: 3, phase: 2, bouts: 8, lead: 6, rules: { rounds: 5, seconds: 180, rest: 0.6, slam: true, sting: 1.05 }, love: { wrest: 1.1, bjj: 0.4 }, kinds: { brawler: 12, boxer: 8, kick: 10, wrest: 48, bjj: 12, allround: 10 },
      facts: ['Five short rounds with little rest between', 'Throws hurt and score big', 'The winner takes most of the money'],
      places: ['the Great Tent, Astana', 'Bishkek Sports Palace', 'Makhachkala Hall', 'Almaty Arena', 'Ulaanbaatar Wrestling Palace'], host: 'Colonel Bekov, Steppe Warriors',
      tryout: { offset: 21, name: 'Grind day', seconds: 180, rounds: 1, fights: 2, foe: 'peer', marks: ['Throws', 'Pace', 'Wins'], how: 'Two short fights in one morning, and the damage carries. They want throws, work rate and wins.' },
    },
    kzn: {
      id: 'kzn', name: 'Kaizen FC', founded: 1997, story: 'One night in Tokyo drew ninety thousand people. It never quite reached that number again, and it never stopped trying.', short: 'Kaizen', colour: '#f294a8', ink: '#1b1418', tier: 4, lift: 165, belt: true, title: {}, size: 56, locals: 34, pay: { show: 20000, win: 10000, title: 40000, fights: 3 },
      every: 4, phase: 2, bouts: 8, lead: 7, rules: { rounds: 3, seconds: 300, first: 600, knees: true, whole: true, noElbows: true, subs: -0.1, sting: 1.02 }, love: { brawler: 1, kick: 0.6, bjj: 0.5 }, kinds: { brawler: 24, boxer: 10, kick: 18, wrest: 14, bjj: 24, allround: 10 },
      facts: ['A ten-minute first round, then two of five', 'Knees to a man on the ground are legal', 'Judges pick a winner of the whole fight, and the end counts most', 'Bonus for the wildest fights'],
      places: ['the Great Dome, Tokyo', 'Osaka Castle Hall', 'Saitama Bay Arena', 'Nagoya Rainbow Hall', 'Yokohama Harbour Dome'], host: 'Mr. Kuroda, Kaizen FC',
      guest: 'One fight on their card as a guest. Win and you get a contract. Lose a wild one and you might get one anyway.',
    },
    lcc: {
      id: 'lcc', name: 'Lion City Championship', founded: 2012, story: 'Built on Thai boxing and good doctors after a young fighter died cutting weight.', short: 'Lion City', colour: '#f07a22', ink: '#1b1418', tier: 4, lift: 165, belt: true, title: { rounds: 5 }, size: 56, locals: 34, pay: { show: 16000, win: 16000, title: 40000, fights: 5 }, water: true,
      every: 4, phase: 0, bouts: 8, lead: 7, rules: { rounds: 3, seconds: 300, ref: 2, thai: 1.24, sting: 1.02 }, love: { kick: 1, allround: 0.6, boxer: 0.4 }, kinds: { brawler: 10, boxer: 10, kick: 38, wrest: 12, bjj: 12, allround: 18 },
      facts: ['Water test at the weigh-in, so nobody sweats off weight', 'You fight at 170 lb, near the weight you live at', 'Leg kicks, and elbows and knees in the clinch, hurt more', 'The referee stands you up quickly'],
      places: ['Marina Dome, Singapore', 'Bangkok Riverside Stadium', 'Manila Bay Coliseum', 'Jakarta Garuda Hall', 'Kuala Lumpur Axis Arena'], host: 'Ms. Tan, Lion City Championship',
      tryout: { offset: 17, name: 'Trials week', seconds: 300, rounds: 1, fights: 2, foe: 'peer', marks: ['Striking', 'Damage', 'Discipline'], how: 'Two one-round fights in a day. They want sharp hands, real damage, and a man who still looks fresh at the end.' },
    },
    pvh: {
      id: 'pvh', name: 'The Proving House', short: 'Proving House', pill: 'House', colour: '#36b3a4', ink: '#1b1418', tier: 3, lift: 130, size: 0, show: true, founded: 2014, pay: { show: 10000, win: 10000, title: 0, fights: 1 },
      rules: { rounds: 2, seconds: 300, extra: true, sting: 1.02 }, love: { brawler: 0.5, kick: 0.4, bjj: 0.2 },
      facts: ['Eight men, one house, six weeks of cameras', 'Two rounds, and a third if the judges have it level', 'Fights in the house stay off your record', 'The winner gets an Apex contract'],
      places: ['the house in the desert'], host: 'Robin Reyes, producer',
      story: 'A television show with real fights. Eight men live together with no phones and no friends, and the last one standing skips the queue to the top.',
    },
    ttn: {
      id: 'ttn', name: 'Titan League', short: 'Titan', colour: '#c3cad4', ink: '#1b1418', tier: 4, lift: 180, mid: 80, belt: true, season: true, title: { rounds: 5 }, size: 32, founded: 2018, pay: { show: 25000, win: 25000, title: 1000000, fights: 1 },
      bouts: 8, rules: { rounds: 3, seconds: 300, noElbows: true, sting: 1.05 }, love: { brawler: 0.7, kick: 0.5, wrest: 0.3, bjj: 0.3 }, kinds: { brawler: 20, boxer: 14, kick: 20, wrest: 18, bjj: 14, allround: 14 },
      facts: ['A season: two fights for points, then playoffs', 'A win is 3 points, a finish up to 3 more', 'A million dollars for the champion', 'The bottom eight lose their places'],
      places: ['Titan Dome, Dallas', 'Atlanta Exchange Arena', 'Desert Sky Arena, Phoenix', 'Philadelphia Ironworks Arena', 'Seattle Harbour Arena'], host: 'Grant Mercer, Titan League',
      story: 'Money from technology and rules from football. No matchmaker decides who gets a title shot here. A table does.',
    },
    vfc: {
      id: 'vfc', name: 'Vanguard FC', short: 'Vanguard', colour: '#5a3cc0', ink: '#fbf6ea', tier: 5, lift: 210, mid: 83, belt: true, vote: true, title: { rounds: 5 }, size: 60, founded: 2009, pay: { show: 45000, win: 30000, title: 120000, fights: 4 },
      every: 4, phase: 3, bouts: 8, lead: 7, rules: { rounds: 3, seconds: 300, open: true, sting: 1 }, love: { brawler: 0.6, kick: 0.6, allround: 0.3 }, kinds: { brawler: 16, boxer: 14, kick: 18, wrest: 22, bjj: 14, allround: 16 },
      facts: ['The judges\' scores are read out after every round', 'The crowd votes on who fights for the belt', 'The second biggest show in the world, and it hates that'],
      places: ['Vanguard Hall, Chicago', 'Boston Harbor Garden', 'Docklands Arena, London', 'Dublin Point Arena', 'San Jose Pavilion'], host: 'Victor Lang, Vanguard FC',
      story: 'Founded by a promoter that Apex laughed out of the room. He has spent every year since trying to prove he can do it better.',
      tryout: { offset: 8, name: 'Contender Night', seconds: 300, rounds: 3, fights: 1, foe: 'peer', marks: ['Winning', 'Excitement', 'Finishing'], how: 'One full fight against another hopeful, with the boss at the table. He signs the men he would pay to watch.' },
    },
    apx: {
      id: 'apx', name: 'Apex Fighting Championship', short: 'Apex', colour: '#070406', ink: '#ffd447', tier: 6, lift: 255, mid: 86, belt: true, top: true, title: { rounds: 5 }, size: 72, founded: 2001, pay: { show: 80000, win: 80000, title: 400000, fights: 4 },
      every: 3, phase: 1, bouts: 8, lead: 8, rules: { rounds: 3, seconds: 300, sting: 1 }, love: {}, kinds: { brawler: 12, boxer: 14, kick: 18, wrest: 24, bjj: 14, allround: 18 },
      facts: ['The best fighters in the world', 'Five rounds for the belt and for the fights that decide who gets it', 'Everybody here has studied you', 'Lose two in a row outside the top fifteen and you are gone'],
      places: ['Apex Center, Las Vegas', 'Hudson Garden, New York', 'T-Wharf Arena, Sydney', 'Estádio Atlântico, Rio', 'Royal Arena, Abu Dhabi', 'Saitama Superdome'], host: 'Carl Whitmore, Apex',
      story: 'Everyone else is measured against this. No tryouts and no applications. The phone rings, or it does not.',
    },
    free: { id: 'free', name: 'Unsigned', short: 'Unsigned', colour: '#5d4d55', ink: '#fbf6ea', amateur: false, tier: 2, lift: -20, facts: ['No organization', 'You live on late phone calls'], host: '' },
  };
  PMC.LIVE = ['byc', 'nal', 'rbc', 'cvt', 'nfn', 'sws', 'kzn', 'lcc', 'pvh', 'ttn', 'vfc', 'apx'];
  PMC.ABROAD = ['cvt', 'nfn', 'sws'];
  PMC.MAJOR = ['kzn', 'lcc'];
  PMC.TOP = ['vfc', 'apx'];
  PMC.WORLD = [...PMC.ABROAD, ...PMC.MAJOR, 'ttn', ...PMC.TOP]; // everyone with a roster of professionals beyond Rust Belt
  // Who each level calls when it needs men.
  PMC.FEED = { cvt: ['rbc'], nfn: ['rbc'], sws: ['rbc'], kzn: PMC.ABROAD, lcc: PMC.ABROAD, ttn: [...PMC.MAJOR, ...PMC.ABROAD], vfc: [...PMC.MAJOR, ...PMC.ABROAD], apx: ['vfc', ...PMC.MAJOR] };
  /* Band and card colours. Apex is black, so it needs an edge to stand on black. */
  PMC.paint = (O) => `background:${O.colour};color:${O.ink}${O.top ? `;box-shadow:inset 0 0 0 2px ${O.ink}` : ''}`;
  PMC.rulesFor = (org, title) => ({ ...PMC.ORGS[org].rules, ...(title ? PMC.ORGS[org].title : null) });
})(typeof window !== 'undefined' ? window : globalThis);
