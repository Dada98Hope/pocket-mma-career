/* Fighters, move names and the exchange wheel. No logic lives here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});

  PMC.INTENTS = ['strike', 'shoot', 'slip', 'sprawl', 'feint'];

  // The whole game hangs on this wheel. It is the same in every position.
  PMC.BEATS = {
    strike: ['sprawl', 'feint'],
    shoot: ['slip', 'feint'],
    slip: ['strike'],
    sprawl: ['shoot'],
    feint: ['slip', 'sprawl'],
  };

  // What each intent is called in each position. "top"/"bottom" are on the mat.
  PMC.MOVES = {
    range: {
      strike: { head: 'Straight right', body: 'Teep to body', legs: 'Leg kick' },
      shoot: 'Double leg', slip: 'Slip & counter', sprawl: 'Sprawl', feint: 'Feint',
    },
    pocket: {
      strike: { head: 'Hook', body: 'Liver hook', legs: 'Low kick' },
      shoot: 'Duck under', slip: 'Roll & counter', sprawl: 'Sprawl', feint: 'Feint',
    },
    clinch: {
      strike: { head: 'Elbow', body: 'Knee', legs: 'Thigh knee' },
      shoot: 'Trip', slip: 'Frame & counter', sprawl: 'Base out', feint: 'Off-balance',
    },
    top: {
      strike: { head: 'Ground & pound', body: 'Body shots' },
      shoot: 'Pass guard', slip: 'Posture & counter', sprawl: 'Heavy hips', feint: 'Fake the pass',
    },
    bottom: {
      strike: { head: 'Elbows up', body: 'Heel kicks' },
      shoot: 'Sweep', slip: 'Tie up', sprawl: 'Frame', feint: 'Hip fake',
    },
  };

  PMC.INTENT_NAME = { strike: 'Strike', shoot: 'Grapple', slip: 'Counter', sprawl: 'Sprawl', feint: 'Feint' };

  // Stats are 0-100. "timing" is only used by the computer; yours is your thumb.
  PMC.STYLES = [
    { id: 'kick', kind: 'kick', name: 'Kickboxer', blurb: 'Fast hands and heavy kicks.',
      strike: 74, power: 70, wrestle: 52, grapple: 46, speed: 71, cardio: 65, chin: 67, iq: 62 },
    { id: 'wrest', kind: 'wrest', name: 'Wrestler', blurb: 'Strong shots and a deep tank.',
      strike: 57, power: 66, wrestle: 76, grapple: 60, speed: 61, cardio: 74, chin: 69, iq: 60 },
    { id: 'bjj', kind: 'bjj', name: 'Jiu-jitsu', blurb: 'Dangerous on the mat, even from the bottom.',
      strike: 58, power: 58, wrestle: 63, grapple: 81, speed: 62, cardio: 67, chin: 66, iq: 69 },
  ];

  PMC.OPPONENTS = [
    { id: 'kovacs', kind: 'brawler', trait: 'temper', name: 'Dre Kovacs', short: 'Kovacs', nick: 'Sledge', record: '7-4', style: 'Brawler', level: 'Easy',
      scout: 'Swings hard and gets angry when you tag him. Fades after round one.',
      strike: 52, power: 70, wrestle: 47, grapple: 40, speed: 54, cardio: 46, chin: 75, iq: 36,
      timing: 0.56, adapt: 0.4, commit: 0.4,
      bias: { strike: 0.22, shoot: -0.2, slip: -0.2, sprawl: 0.1, feint: 0 },
      targets: { head: 0.8, body: 0.12, legs: 0.08 }, ground: 0.4, tone: '#e3b08c', hair: 'mohawk', mass: 1.03, tat: 2 },
    { id: 'temirov', kind: 'wrest', trait: 'chain', name: 'Ilyas Temirov', short: 'Temirov', nick: 'The Blanket', record: '11-2', style: 'Wrestler', level: 'Medium',
      scout: 'One failed shot means another is coming. Hates being hit to the body.',
      strike: 55, power: 58, wrestle: 78, grapple: 65, speed: 62, cardio: 78, chin: 67, iq: 60,
      timing: 0.66, adapt: 0.65, commit: 0.2,
      bias: { strike: 0.12, shoot: 0, slip: -0.05, sprawl: 0.05, feint: 0.05 },
      targets: { head: 0.55, body: 0.25, legs: 0.2 }, ground: 1.15, tone: '#d09a6c', hair: 'beard', mass: 1.06, tat: 1 },
    { id: 'duarte', kind: 'allround', trait: 'outfighter', name: 'Mateus Duarte', short: 'Duarte', nick: 'Clockwork', record: '15-1', style: 'Tactician', level: 'Hard',
      scout: 'Remembers everything. Whatever you do twice, he is waiting for the third.',
      strike: 78, power: 67, wrestle: 69, grapple: 66, speed: 76, cardio: 73, chin: 69, iq: 85,
      timing: 0.76, adapt: 0.92, commit: 0.2,
      bias: { strike: 0, shoot: -0.05, slip: 0.06, sprawl: 0.14, feint: 0.05 },
      targets: { head: 0.4, body: 0.25, legs: 0.35 }, ground: 0.8, tone: '#84543a', hair: 'bun', mass: 0.97, tat: 3 },
  ];

  /* What a style means once the bell rings, on top of the numbers. One thing you do better than anyone, one hole.
     hit: damage by target. stand: damage on the feet. counter: damage of a counter. stun: how easily he hurts you. take: damage he takes on the feet.
     prey: extra damage to a soft chin, less to a hard one, so a style is worth the same among amateurs and champions. burn: extra energy per move. edge: skill added per move on the feet. mat, back: skill added on the ground, and under someone. weigh: energy he takes from the man under him.
     hold: how much longer the referee leaves him on top. glue: half an escape from under him is no escape. sub: finishing a choke. early: may go for one before he has passed far. caught: a grapple that beats his strike always ends on the mat.
     read: seeing what is coming. bias, taste: what the computer likes to do with it.
     Tuned together: every style wins 48 to 53 in 100 at equal talent. Change one and measure them all. */
  PMC.PERKS = {
    boxer: { pro: 'Counters on the feet hit much harder', con: 'Helpless under someone', counter: 1.27, prey: 0.28, back: -0.08, edge: { sprawl: 0.096, slip: 0.04, strike: 0.063 }, bias: { shoot: -0.4 }, taste: { standup: 4 } },
    kick: { pro: 'Leg and body kicks do much more damage', con: 'Kicks get caught: grapple through one and he is down', hit: { legs: 1.5, body: 1.25 }, prey: 0.31, caught: true, edge: { sprawl: 0.133, strike: 0.156 }, bias: { shoot: -0.38 }, taste: { standup: 4 } },
    brawler: { pro: 'Every punch can end it', con: 'Burns energy fast', stun: 1.27, hit: { head: 1.08 }, prey: 0.52, burn: 0.9, edge: { sprawl: 0.093, strike: 0.092 }, bias: { shoot: -0.35 }, taste: { standup: 2 } },
    wrest: { pro: 'Drains whoever is under him and is hard to stand up from', con: 'His hands do less damage', weigh: 1.6, hold: 4, glue: true, stand: 0.8, bias: { shoot: 0.12 } },
    bjj: { pro: 'Hunts submissions from anywhere on the mat', con: 'Easy to hit on the feet', early: true, sub: -0.03, hold: 4, glue: true, take: 1.26, bias: { shoot: 0.12 }, taste: { standup: 0.3 } },
    allround: { pro: 'Sees moves coming better than anyone', con: 'No knockout punch', read: 0.145, prey: 0.34, stun: 0.8 },
  };

  PMC.CORNER_PLANS = [
    { id: 'breathe', name: 'Breathe', text: 'Get extra stamina back.' },
    { id: 'read', name: 'Watch the tape', text: 'See his habits. Clearer reads next round.' },
    { id: 'fire', name: 'Turn it up', text: 'Hit harder next round, tire faster.' },
  ];
})(typeof window !== 'undefined' ? window : globalThis);
