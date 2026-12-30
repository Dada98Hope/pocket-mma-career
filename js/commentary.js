/* Turns results into words. Every line says what happened AND why, so losing teaches you something. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});

  PMC.SIGNS = {
    stand: { strike: 'His shoulder loads up', shoot: 'He drops his level', slip: 'He sits back, waiting', sprawl: 'Hips back, hands low', feint: 'That is a fake' },
    clinch: { strike: 'He makes room for a strike', shoot: 'His foot hunts for a trip', slip: 'He squares up, waiting', sprawl: 'He widens his base', feint: 'That is a fake' },
    top: { strike: 'He postures up to punch', shoot: 'He starts to step over', slip: 'He sits tight, hands ready', sprawl: 'His hips go heavy', feint: 'That is a fake' },
    bottom: { strike: 'His elbow cocks back', shoot: 'His hips climb for a sweep', slip: 'He fishes for your wrists', sprawl: 'He frames on your hip', feint: 'That is a fake' },
  };

  PMC.COACH = {
    strike: 'Counter it, unless it is a fake.', shoot: 'The shield stops it, unless it is a fake.',
    slip: 'He wants you to strike. Grapple or feint.', sprawl: 'He expects a shot. Strike or feint.',
    feint: 'Strike or grapple straight through it.',
    half: 'One of these two. Try to cover both.', none: 'No read. Trust your game or feint.',
  };

  PMC.FOLLOW = {
    press: ['Press in', 'Move into the pocket'], long: ['Back out', 'Reset at range, catch breath'], clinch: ['Tie him up', 'Clinch, with you in control'],
    combo: ['Keep hitting', 'One more timed shot'], pin: ['Pin him to the cage', 'Drains him, wins the round'], heavy: ['Stay heavy', 'Drains him, runs the clock'],
    standup: ['Stand up', 'Back to range'], posture: ['Posture up', 'Next strike hits harder'], sweep: ['Sweep him', 'Take top position'],
    sub: ['Hunt the submission', 'Three taps to finish'], headlock: ['Snap him down', 'Take top position'], knee: ['Knee up the middle', 'One timed strike'], gknee: ['Knee him on the ground', 'One timed strike, very heavy'],
  };

  const WHY = {
    'strike>sprawl': 'hands were low for a shot that never came', 'strike>feint': 'the punch landed mid-fake',
    'shoot>slip': 'waiting to counter left the hips open', 'shoot>feint': 'the attack went right through the fake',
    'slip>strike': 'the strike missed and the counter was waiting', 'sprawl>shoot': 'the attempt was read and stuffed',
    'feint>slip': 'the fake drew the counter out early', 'feint>sprawl': 'the fake dropped the hands and opened the door',
  };
  const HIT = { head: 'to the head', body: 'to the body', legs: 'to the legs' };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  PMC.moveName = (view, mv) => { if (PMC.groundKnees && mv.intent === 'strike' && mv.target === 'head' && view === 'top') return 'Knees to the head'; if (PMC.noElbows && mv.intent === 'strike' && mv.target === 'head' && (view === 'clinch' || view === 'bottom')) return view === 'clinch' ? 'Short hook' : 'Punches up'; const m = PMC.MOVES[view][mv.intent]; return typeof m === 'string' ? m : m[mv.target] || m.head; };

  PMC.describe = function (out, name) {
    const [me, him] = out.moves, w = out.winner, W = w === 0, sub = W ? 'You' : name;
    const res = { tone: w === null ? 'even' : W ? 'good' : 'bad', head: '', why: '' };
    const v = (you, he) => (W ? you : he);
    const mine = out.moves[w], theirs = out.moves[1 - w];

    if (out.kind === 'standoff') { res.head = 'Nobody bites'; res.why = me.intent === 'feint' ? 'You both faked. Nothing there.' : 'You both waited on the other.'; }
    else if (out.kind === 'miss') { res.head = 'Nothing lands clean'; res.why = out.adv > 0 ? 'Right read, but the timing let him off.' : out.adv < 0 ? 'Wrong read. Your timing saved you.' : 'Even exchange.'; }
    else if (out.kind === 'trade') { res.head = w === null ? 'You trade' : v('You win the trade', `${name} wins the trade`); res.why = 'You both let your hands go. Better timing lands harder.'; }
    else if (out.kind === 'escape') { res.head = v('You get away with it', `${name} gets away with it`); res.why = W ? 'Wrong read, but sharp timing kept you safe.' : 'Right read. Your timing was off.'; }
    else {
      const clean = out.tier === 'clean';
      const heads = {
        strike: `${sub} ${v('land', 'lands')} ${clean ? 'clean ' : ''}${HIT[mine.target]}`,
        slip: `${sub} ${v('counter', 'counters')} ${clean ? 'hard' : 'light'}`,
        sprawl: `${sub} ${v('stuff', 'stuffs')} it`,
        feint: `${sub} ${v('fake and land', 'fakes and lands')}`,
        takedown: `${v('You get the takedown', name + ' takes you down')}`,
        tieup: `${sub} ${v('tie', 'ties')} it up`,
        pass: `${sub} ${v('improve', 'improves')} position`,
        reversal: v('You turn the tables', `${name} turns the tables`),
        reguard: v('You recover guard', `${name} recovers guard`),
        scramble: v('You scramble to your feet', `${name} scrambles up`),
      };
      res.head = heads[out.kind] || 'Contact';
      if (out.upset) res.why = W ? 'Wrong read, but your timing won it.' : 'Right read, but your timing was off.';
      else if (out.adv === 0) res.why = mine.q > theirs.q + 0.15 ? 'You both attacked. Better timing got there first.' : 'You both attacked. Skill decided it.';
      else res.why = cap(WHY[mine.intent + '>' + theirs.intent]) + '.';
    }
    if (out.hits.some((h) => h.rocked)) {
      const h = out.hits.find((x) => x.rocked);
      res.head = h.by === 0 ? `${name} is rocked!` : 'You are rocked!'; res.tone = h.by === 0 ? 'good' : 'bad';
    }
    if (out.note === 'standup') res.why = 'The referee stands you both up.';
    if (out.note === 'break') res.why = 'The referee breaks the clinch.';
    return res;
  };
})(typeof window !== 'undefined' ? window : globalThis);
