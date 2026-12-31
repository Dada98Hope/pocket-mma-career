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
    { id: 'kick', name: 'Kickboxer', blurb: 'Fast hands, heavy kicks. Keep it standing.',
      strike: 74, power: 70, wrestle: 52, grapple: 46, speed: 71, cardio: 65, chin: 67, iq: 62 },
    { id: 'wrest', name: 'Wrestler', blurb: 'Strong shots and a deep tank. Make it ugly.',
      strike: 57, power: 66, wrestle: 76, grapple: 60, speed: 61, cardio: 74, chin: 69, iq: 60 },
    { id: 'bjj', name: 'Jiu-jitsu', blurb: 'Dangerous on the mat, even from the bottom.',
      strike: 58, power: 58, wrestle: 63, grapple: 81, speed: 62, cardio: 67, chin: 66, iq: 69 },
  ];

  PMC.OPPONENTS = [
    { id: 'kovacs', trait: 'temper', name: 'Dre Kovacs', short: 'Kovacs', nick: 'Sledge', record: '7-4', style: 'Brawler', level: 'Easy',
      scout: 'Swings hard and gets angry when you tag him. Fades after round one.',
      strike: 63, power: 84, wrestle: 47, grapple: 40, speed: 54, cardio: 46, chin: 75, iq: 36,
      timing: 0.56, adapt: 0.4, commit: 0.4,
      bias: { strike: 0.22, shoot: -0.2, slip: -0.2, sprawl: 0.1, feint: 0 },
      targets: { head: 0.8, body: 0.12, legs: 0.08 }, ground: 0.4, tone: '#e3b08c', hair: 'mohawk', mass: 1.03, tat: 2 },
    { id: 'temirov', trait: 'chain', name: 'Ilyas Temirov', short: 'Temirov', nick: 'The Blanket', record: '11-2', style: 'Wrestler', level: 'Medium',
      scout: 'One failed shot means another is coming. Hates being hit to the body.',
      strike: 55, power: 58, wrestle: 78, grapple: 65, speed: 62, cardio: 78, chin: 67, iq: 60,
      timing: 0.66, adapt: 0.65, commit: 0.2,
      bias: { strike: 0.12, shoot: 0, slip: -0.05, sprawl: 0.05, feint: 0.05 },
      targets: { head: 0.55, body: 0.25, legs: 0.2 }, ground: 1.15, tone: '#d09a6c', hair: 'beard', mass: 1.06, tat: 1 },
    { id: 'duarte', trait: 'outfighter', name: 'Mateus Duarte', short: 'Duarte', nick: 'Clockwork', record: '15-1', style: 'Tactician', level: 'Hard',
      scout: 'Remembers everything. Whatever you do twice, he is waiting for the third.',
      strike: 78, power: 67, wrestle: 69, grapple: 66, speed: 76, cardio: 73, chin: 69, iq: 85,
      timing: 0.76, adapt: 0.92, commit: 0.2,
      bias: { strike: 0, shoot: -0.05, slip: 0.06, sprawl: 0.14, feint: 0.05 },
      targets: { head: 0.4, body: 0.25, legs: 0.35 }, ground: 0.8, tone: '#84543a', hair: 'bun', mass: 0.97, tat: 3 },
  ];

  PMC.CORNER_PLANS = [
    { id: 'breathe', name: 'Breathe', text: 'Get extra stamina back.' },
    { id: 'read', name: 'Watch the tape', text: 'See his habits. Clearer reads next round.' },
    { id: 'fire', name: 'Turn it up', text: 'Hit harder next round, tire faster.' },
  ];
})(typeof window !== 'undefined' ? window : globalThis);
