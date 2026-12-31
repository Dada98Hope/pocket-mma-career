/* How bodies move: a skeleton with bones that keep their length, key poses, and the moves built from them.
   Everything is written for a fighter facing right, feet at y = 0, about 100 tall. No drawing here. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp } = PMC;
  const J = ['hd', 'nk', 'hp', 'le', 'lh', 're', 'rh', 'lk', 'lf', 'rk', 'rf'];
  const CH = J.flatMap((k) => [k + 'x', k + 'y']).concat('tw'); // every number a pose is made of
  const LEN = { torso: 31, neck: 11.4, arm: 16.5, fore: 17.5, thigh: 24, shin: 24.5 };

  // ---------------------------------------------------------------- poses
  /* A pose is another pose plus what is different. "tw" turns the shoulders: 1 brings the rear one forward. */
  const POSE = {};
  const read = (s) => Object.fromEntries((s || '').trim().split(/\s+/).filter(Boolean).map((x) => { const [k, v] = x.split(':'); return [k, v.split(',').map(Number)]; }));
  const natural = (p, h) => { const x = p[h + 'x'] - p.nkx, y = p[h + 'y'] - p.nky, l = Math.hypot(x, y) || 1; return [(p.nkx + p[h + 'x']) / 2 - (y / l) * 11, (p.nky + p[h + 'y']) / 2 + (x / l) * 11]; };
  /* lift: the arms allowed to raise the elbow (hooks, a cocked fist). Any other elbow points down and in. */
  function from(base, s, lift) {
    const d = read(s), p = { ...(typeof base === 'string' ? POSE[base] : base) }, set = (k, v) => { p[k + 'x'] = v[0]; p[k + 'y'] = v[1]; };
    for (const k in d) if (k === 'tw') p.tw = d.tw[0]; else set(k, d[k]);
    // Elbows hang down and knees point forward unless a pose says otherwise.
    [['lh', 'le'], ['rh', 're']].forEach(([h, e]) => { const n = natural(p, h), ux = p[h + 'x'] - p.nkx, uy = p[h + 'y'] - p.nky, up = (ux * (p[e + 'y'] - p.nky) - uy * (p[e + 'x'] - p.nkx)) / (Math.hypot(ux, uy) || 1) < 2; if ((d[h] && !d[e]) || (up && !(lift || '').includes(h[0]))) set(e, n); });
    [['lf', 'lk'], ['rf', 'rk']].forEach(([f, k]) => { if (d[f] && !d[k]) set(k, [(p.hpx + p[f + 'x']) / 2 + 9, (p.hpy + p[f + 'y']) / 2]); });
    return p;
  }
  const pose = (name, base, s, lift) => (POSE[name] = from(base, s, lift));

  pose('stance', {}, 'tw:0 hd:8,-89 nk:3,-77 hp:-3,-47 le:13,-62 lh:23,-78 re:0,-60 rh:13,-77 lk:12,-26 lf:16,-3 rk:-9,-25 rf:-20,-4');
  pose('twitch', 'stance', 'tw:-.1 hd:9,-87 nk:4,-75 hp:-4,-45 lh:26,-76 rh:14,-75');
  // what he gives away
  pose('tell_strike', 'stance', 'tw:-.8 hp:-7,-46 nk:-3,-76 hd:1,-87 rh:-9,-80 re:-19,-68 lh:23,-80', 'r');
  pose('tell_shoot', 'stance', 'tw:.1 hp:-7,-36 nk:9,-61 hd:18,-69 lh:29,-52 rh:21,-47 lf:18,-3 lk:18,-24 rf:-26,-6 rk:-13,-19');
  pose('tell_slip', 'stance', 'tw:-.2 hp:-10,-46 nk:-9,-76 hd:-7,-88 lh:12,-84 rh:5,-82 lf:14,-4 rf:-21,-3');
  pose('tell_sprawl', 'stance', 'hp:-15,-41 nk:5,-65 hd:14,-74 lh:27,-46 rh:20,-41 lf:9,-3 lk:7,-23 rf:-32,-6 rk:-20,-21');
  // getting ready while the ring closes
  pose('set_strike', 'stance', 'tw:-.55 hp:-6,-46 nk:-1,-76 hd:4,-87 rh:1,-77 re:-12,-64 lh:26,-80', 'r');
  pose('set_low', 'stance', 'tw:-.35 hp:-5,-46 nk:-1,-76 hd:3,-88 rh:6,-79 lh:24,-83 rf:-22,-6');
  pose('set_shoot', 'stance', 'hp:-6,-40 nk:7,-67 hd:15,-76 lh:27,-60 rh:19,-57 rf:-23,-6');
  pose('set_wait', 'stance', 'tw:-.15 hp:-6,-45 nk:-1,-75 hd:2,-86 lh:16,-82 rh:10,-82');
  // tied up
  pose('clinch', 'stance', 'hp:-8,-46 nk:4,-75 hd:9,-86 lh:29,-83 le:19,-70 rh:24,-64 re:10,-59 lf:5,-3 lk:5,-25 rf:-25,-6 rk:-14,-24');
  pose('clinch_tell', 'clinch', 'tw:-.3 hp:-12,-41 nk:4,-68 hd:11,-78 lh:28,-73 rh:24,-54');
  pose('clinch_load', 'clinch', 'tw:-.6 hp:-12,-47 nk:-3,-76 hd:0,-88 rh:7,-74 re:-10,-68', 'r');
  // on the mat. Bottom man: on his back, head behind him. Number: 0 guard, 1 side control, 2 mount
  pose('bot0', {}, 'tw:0 hd:-43,-10 nk:-31,-9 hp:0,-10 le:-21,-22 lh:-6,-31 re:-23,-13 rh:-9,-24 lk:13,-34 lf:33,-33 rk:14,-31 rf:33,-25');
  pose('bot1', 'bot0', 'hd:-44,-9 nk:-32,-9 hp:0,-9 lh:-24,-31 le:-36,-22 rh:-9,-23 re:-24,-15 lk:17,-24 lf:26,-3 rk:12,-26 rf:18,-3');
  pose('bot2', 'bot1', 'lh:-12,-34 le:-25,-24 rh:-15,-30 re:-27,-17 lk:20,-24 lf:28,-3 rk:17,-27 rf:22,-3');
  pose('top0', {}, 'tw:0 hd:30,-54 nk:21,-45 hp:2,-20 le:31,-33 lh:37,-20 re:20,-28 rh:29,-17 lk:14,-5 lf:-11,-4 rk:10,-5 rf:-15,-4');
  pose('top1', 'top0', 'hd:28,-28 nk:17,-28 hp:-12,-18 le:34,-20 lh:40,-9 re:13,-13 rh:24,-7 lf:-55,-4 rf:-23,-4');
  pose('top2', 'top0', 'hd:20,-60 nk:14,-50 hp:4,-21 le:28,-40 lh:33,-26 re:18,-34 rh:27,-24 lk:22,-6 lf:-3,-4 rk:19,-5 rf:-6,-4');
  // finished, or close to it
  pose('down', 'bot1', 'tw:0 hd:-46,-7 nk:-34,-8 hp:-3,-9 le:-24,-4 lh:-9,-4 re:-38,-15 rh:-24,-17 lk:15,-18 lf:29,-3 rk:20,-6 rf:43,-4');
  pose('cover', 'bot1', 'hd:-41,-12 nk:-31,-9 hp:0,-9 le:-23,-26 lh:-37,-27 re:-26,-20 rh:-41,-22 lk:15,-27 lf:23,-3 rk:9,-29 rf:15,-3');
  pose('beat', 'stance', 'hd:7,-83 nk:0,-74 hp:-3,-47 le:8,-59 lh:4,-46 re:-9,-59 rh:-5,-46 lf:9,-3 rf:-13,-3');
  pose('win', 'stance', 'tw:.1 hd:2,-93 nk:-1,-80 hp:-2,-49 le:14,-88 lh:16,-107 re:-14,-88 rh:-17,-107 lf:12,-3 rf:-13,-3', 'lr');
  pose('win2', 'win', 'hd:4,-91 nk:0,-79 lh:23,-101 le:17,-84 rh:-13,-110 re:-13,-91', 'lr');
  pose('ref', 'stance', 'hd:3,-92 nk:0,-80 hp:-1,-49 le:9,-66 lh:12,-50 re:-6,-66 rh:0,-50 lf:8,-3 rf:-10,-3');

  // ---------------------------------------------------------------- moves
  /* keys: [seconds, pose or [pose, changes]]. hit: when it lands. limb: what it lands with.
     free: these feet follow the pose instead of standing on the mat. */
  const CLIP = {};
  const clip = (name, o, ...keys) => (CLIP[name] = { name, hit: 0, limb: null, free: '', ...o, keys: keys.map(([t, a, b]) => [t, b === undefined ? (POSE[a] || from('stance', a, o.lift)) : from(a, b, o.lift)]), dur: keys[keys.length - 1][0] });

  // hands
  clip('jab', { hit: 0.11, limb: 'lh' }, [0.05, 'tw:.15 lh:18,-78 nk:1,-77 hd:5,-88'], [0.14, 'tw:-.9 hp:3,-46 nk:9,-76 hd:13,-87 lh:47,-86 le:31,-80 rh:12,-82'], [0.27, 'stance', ''], [0.34, 'stance', '']);
  clip('cross', { lift: 'r', hit: 0.2, limb: 'rh' }, [0.1, 'tw:-.7 hp:-6,-45 nk:-1,-76 hd:4,-86 rh:2,-77 re:-12,-65 lh:27,-81'], [0.235, 'tw:1.1 hp:7,-46 nk:15,-75 hd:19,-85 rh:52,-86 re:34,-81 lh:12,-82 le:8,-66 rf:-13,-9 rk:-1,-27'], [0.29, 'tw:1 hp:7,-46 nk:15,-75 hd:19,-85 rh:49,-85 re:32,-79 lh:12,-82 le:8,-66 rf:-13,-9 rk:-1,-27'], [0.5, 'stance', 'tw:.2']);
  clip('onetwo', { lift: 'r', hit: 0.38, limb: 'rh' }, [0.05, 'tw:.1 lh:18,-79'], [0.14, 'tw:-.9 hp:2,-46 nk:8,-76 hd:12,-87 lh:45,-87 le:30,-81 rh:8,-82'], [0.26, 'tw:-.3 hp:2,-45 nk:6,-76 hd:10,-86 lh:25,-82 rh:3,-79 re:-10,-66'], [0.415, 'tw:1.1 hp:8,-46 nk:16,-75 hd:20,-85 rh:53,-86 re:35,-81 lh:12,-82 le:8,-66 rf:-13,-9 rk:-1,-27'], [0.47, 'tw:1 hp:8,-46 nk:16,-75 hd:20,-85 rh:50,-85 re:33,-79 lh:12,-82 le:8,-66 rf:-13,-9 rk:-1,-27'], [0.68, 'stance', 'tw:.2']);
  clip('overhand', { lift: 'r', hit: 0.29, limb: 'rh' }, [0.13, 'tw:-1.1 hp:-9,-43 nk:-6,-73 hd:-2,-84 rh:-17,-74 re:-22,-61 lh:26,-76'], [0.22, 'tw:.2 hp:1,-45 nk:7,-74 hd:9,-85 rh:9,-99 re:-5,-90 lh:22,-70'], [0.325, 'tw:1.2 hp:8,-44 nk:20,-70 hd:27,-78 rh:50,-78 re:38,-90 lh:14,-66 le:6,-56 rf:-21,-8'], [0.4, 'tw:1.1 hp:8,-44 nk:21,-69 hd:28,-76 rh:45,-64 re:38,-78 lh:14,-66 le:6,-56 rf:-21,-8'], [0.66, 'stance', 'tw:.2']);
  clip('hook', { lift: 'r', hit: 0.2, limb: 'rh' }, [0.1, 'tw:-.9 hp:-5,-44 nk:-1,-74 hd:3,-85 rh:-8,-73 re:-19,-64 lh:22,-82'], [0.235, 'tw:1.2 hp:5,-45 nk:10,-75 hd:12,-86 rh:36,-86 re:25,-93 lh:11,-84 le:7,-68 rf:-13,-9 rk:-1,-26'], [0.3, 'tw:1.35 hp:5,-45 nk:9,-75 hd:11,-86 rh:26,-83 re:27,-91 lh:11,-84 le:7,-68 rf:-13,-9 rk:-1,-26'], [0.52, 'stance', 'tw:.2']);
  clip('leadhook', { lift: 'l', hit: 0.19, limb: 'lh' }, [0.1, 'tw:.7 hp:-1,-44 nk:4,-74 hd:9,-84 lh:12,-72 le:9,-58 rh:14,-82'], [0.225, 'tw:-1.2 hp:3,-45 nk:7,-76 hd:9,-87 lh:38,-87 le:26,-93 rh:12,-84'], [0.29, 'tw:-1.3 hp:3,-45 nk:7,-76 hd:9,-87 lh:28,-85 le:28,-93 rh:12,-84'], [0.5, 'stance', '']);
  clip('bodyhook', { lift: 'r', hit: 0.22, limb: 'rh' }, [0.12, 'tw:-.9 hp:-5,-40 nk:4,-67 hd:11,-76 rh:-8,-52 re:-15,-58 lh:22,-74'], [0.255, 'tw:1.2 hp:5,-42 nk:17,-68 hd:24,-76 rh:41,-58 re:26,-56 lh:18,-79 le:14,-63 rf:-17,-7'], [0.32, 'tw:1.2 hp:6,-41 nk:16,-68 hd:23,-77 rh:35,-62 re:25,-54 lh:18,-79 le:14,-63 rf:-17,-7'], [0.55, 'stance', '']);
  clip('uppercut', { lift: 'r', hit: 0.2, limb: 'rh' }, [0.1, 'tw:-.6 hp:-4,-40 nk:4,-68 hd:11,-77 rh:4,-50 re:-7,-55 lh:22,-78'], [0.235, 'tw:1 hp:6,-48 nk:10,-79 hd:12,-91 rh:33,-90 re:25,-74 lh:14,-80 rf:-13,-9 rk:-1,-27'], [0.31, 'tw:1 hp:6,-49 nk:9,-80 hd:10,-92 rh:29,-98 re:26,-80 lh:14,-80 rf:-13,-9 rk:-1,-27'], [0.52, 'stance', '']);
  // legs. The rear one is nearest the camera, so you see all of it.
  clip('teep', { hit: 0.27, limb: 'rf', free: 'r', up: true }, [0.13, 'tw:.3 hp:2,-49 nk:1,-80 hd:5,-92 rk:19,-58 rf:12,-36 lh:20,-80 rh:8,-72 lf:7,-3 lk:9,-26'], [0.285, 'tw:.5 hp:6,-51 nk:-8,-79 hd:-6,-91 rk:31,-57 rf:56,-57 lh:13,-80 rh:-26,-50 lf:7,-3 lk:10,-27'], [0.34, 'tw:.5 hp:6,-51 nk:-8,-79 hd:-6,-91 rk:31,-56 rf:53,-55 lh:13,-80 rh:-26,-50 lf:7,-3 lk:10,-27'], [0.45, 'tw:.2 hp:2,-49 nk:0,-79 hd:4,-91 rk:18,-52 rf:12,-30 lh:20,-79 rh:8,-74 lf:9,-3 lk:10,-26'], [0.62, 'stance', '']);
  clip('lowkick', { hit: 0.3, limb: 'rf', free: 'r', up: true }, [0.12, 'tw:-.6 hp:-3,-47 nk:0,-77 hd:5,-88 rf:-25,-9 rk:-14,-28 lh:22,-83 rh:10,-80'], [0.21, 'tw:.3 hp:3,-48 nk:-1,-78 hd:2,-90 rk:16,-40 rf:-5,-24 lh:18,-84 rh:-2,-66'], [0.31, 'tw:1 hp:6,-48 nk:-4,-77 hd:-3,-89 rk:29,-36 rf:51,-25 lh:15,-85 rh:-24,-47 lf:9,-3 lk:11,-26'], [0.4, 'tw:1.1 hp:6,-48 nk:-3,-77 hd:-1,-89 rk:28,-34 rf:44,-16 lh:15,-85 rh:-23,-48 lf:9,-3 lk:11,-26'], [0.53, 'tw:.3 hp:1,-47 nk:2,-77 hd:6,-89 rk:9,-30 rf:-2,-10 lh:21,-80 rh:6,-73'], [0.66, 'stance', '']);
  // in the clinch
  clip('elbow', { lift: 'r', hit: 0.2, limb: 're' }, [0.1, 'clinch', 'tw:-.9 hp:-10,-46 nk:-2,-76 hd:2,-87 rh:3,-78 re:-13,-75'], [0.235, 'clinch', 'tw:1.3 hp:-2,-46 nk:8,-75 hd:9,-87 rh:12,-84 re:28,-89 lh:26,-80'], [0.31, 'clinch', 'tw:1.4 hp:-2,-46 nk:8,-75 hd:9,-86 rh:16,-74 re:31,-82 lh:26,-80'], [0.52, 'clinch', '']);
  clip('shorthook', { lift: 'r', hit: 0.19, limb: 'rh' }, [0.1, 'clinch', 'tw:-.8 nk:-1,-76 hd:3,-87 rh:-3,-70 re:-14,-64'], [0.225, 'clinch', 'tw:1.2 hp:-3,-46 nk:7,-75 hd:9,-87 rh:28,-87 re:20,-93'], [0.3, 'clinch', 'tw:1.2 hp:-3,-46 nk:7,-75 hd:9,-87 rh:21,-83 re:22,-91'], [0.5, 'clinch', '']);
  clip('knee', { hit: 0.24, limb: 'rk', free: 'r', up: true }, [0.12, 'clinch', 'tw:-.2 hp:-12,-46 nk:1,-74 hd:6,-85 rf:-32,-11 rk:-20,-30 lh:26,-80 rh:23,-76'], [0.275, 'clinch', 'tw:.5 hp:0,-51 nk:-9,-80 hd:-7,-92 rk:21,-61 rf:7,-40 lh:22,-74 rh:19,-70 lf:4,-3'], [0.34, 'clinch', 'tw:.5 hp:0,-51 nk:-9,-80 hd:-7,-92 rk:20,-59 rf:7,-38 lh:22,-74 rh:19,-70 lf:4,-3'], [0.55, 'clinch', '']);
  clip('lowknee', { hit: 0.22, limb: 'rk', free: 'r', up: true }, [0.11, 'clinch', 'hp:-11,-46 rf:-31,-10 rk:-19,-29'], [0.255, 'clinch', 'tw:.4 hp:-3,-48 nk:0,-78 hd:5,-90 rk:19,-39 rf:3,-20'], [0.32, 'clinch', 'tw:.4 hp:-3,-48 nk:0,-78 hd:5,-90 rk:18,-37 rf:3,-18'], [0.5, 'clinch', '']);
  // level changes
  clip('shoot', { hit: 0.29, limb: 'rh', free: 'lr', up: true }, [0.11, 'hp:-4,-34 nk:11,-60 hd:21,-67 lh:29,-54 rh:23,-50 lf:17,-3 lk:21,-22 rf:-26,-7 rk:-13,-20'], [0.24, 'hp:3,-26 nk:26,-45 hd:36,-52 lh:46,-40 le:38,-34 rh:42,-33 re:32,-28 lf:7,-3 lk:23,-10 rf:-34,-6 rk:-12,-15'], [0.34, 'hp:5,-28 nk:28,-47 hd:38,-55 lh:49,-39 le:40,-32 rh:46,-32 re:34,-28 lf:9,-3 lk:24,-14 rf:-28,-6 rk:-7,-14']);
  clip('drive', { free: 'lr', up: true }, [0.12, 'hp:6,-36 nk:25,-60 hd:33,-70 lh:45,-46 le:36,-40 rh:41,-38 re:30,-36 lf:12,-3 rf:-20,-6']);
  clip('lift', { free: 'lr', up: true }, [0.17, 'hp:3,-44 nk:14,-73 hd:14,-86 lh:33,-59 le:27,-50 rh:31,-53 re:22,-49 lf:13,-3 rf:-18,-4']);
  clip('dump', { free: 'lr' }, [0.16, 'hp:7,-31 nk:27,-54 hd:36,-60 lh:42,-28 rh:39,-24 lf:14,-3 lk:22,-20 rf:-17,-5 rk:-1,-13'], [0.27, 'top0', 'hp:4,-21 nk:27,-39 hd:37,-43']);
  clip('trip', { hit: 0.2, free: 'lr' }, [0.14, 'clinch', 'hp:-3,-44 nk:9,-72 hd:13,-83 rf:16,-12 rk:9,-29'], [0.27, 'clinch', 'hp:4,-39 nk:21,-64 hd:27,-74 rf:27,-6 rk:19,-24 lh:36,-66 rh:33,-52'], [0.44, 'hp:8,-26 nk:30,-46 hd:39,-51 lh:44,-26 rh:42,-20 lf:-10,-4 lk:4,-10 rf:22,-4 rk:23,-14'], [0.54, 'top0', '']);
  clip('stuffed', { free: 'lr' }, [0.13, 'hp:-10,-24 nk:15,-33 hd:26,-32 lh:35,-11 le:26,-22 rh:31,-6 re:21,-16 lf:-22,-4 lk:-1,-6 rf:-35,-4 rk:-17,-7'], [0.5, 'hp:-11,-23 nk:14,-31 hd:25,-29 lh:33,-8 le:24,-20 rh:29,-5 re:19,-15 lf:-24,-4 lk:-2,-6 rf:-36,-4 rk:-18,-6'], [0.75, 'tell_shoot', '']);
  clip('overreach', { free: 'lr', up: true }, [0.14, 'hp:-2,-26 nk:20,-46 hd:30,-49 lh:42,-24 rh:37,-16 lf:4,-3 lk:18,-11 rf:-34,-5 rk:-14,-11'], [0.36, 'tell_shoot', 'hp:-6,-32'], [0.55, 'stance', '']);
  // defence
  clip('slip', { lift: 'r', hit: 0.12 }, [0.12, 'tw:.5 hp:-2,-41 nk:7,-67 hd:18,-72 lh:21,-76 rh:16,-68'], [0.22, 'tw:-.6 hp:0,-41 nk:8,-68 hd:19,-74 lh:22,-77 rh:4,-63 re:-9,-58']);
  clip('roll', { lift: 'r', hit: 0.13 }, [0.08, 'tw:-.3 hp:-5,-39 nk:1,-66 hd:7,-76 lh:17,-76 rh:12,-73'], [0.16, 'tw:.2 hp:-4,-38 nk:9,-61 hd:19,-66 lh:24,-69 rh:19,-66 lf:14,-3 rf:-15,-4'], [0.26, 'tw:-.7 hp:0,-43 nk:11,-69 hd:18,-79 lh:23,-79 rh:0,-68 re:-12,-61']);
  clip('pull', { lift: 'r', hit: 0.12 }, [0.12, 'tw:-.2 hp:-11,-46 nk:-17,-75 hd:-19,-87 lh:13,-72 rh:2,-76'], [0.26, 'tw:-.6 hp:-7,-46 nk:-6,-76 hd:-3,-87 rh:-5,-77 re:-17,-66']);
  clip('check', { hit: 0.14, free: 'l', up: true }, [0.13, 'tw:-.2 hp:-7,-48 nk:-4,-78 hd:0,-90 lk:11,-51 lf:8,-28 lh:20,-80 rh:11,-80'], [0.24, 'tw:-.2 hp:-7,-48 nk:-4,-78 hd:0,-90 lk:11,-50 lf:8,-27 lh:20,-80 rh:11,-80'], [0.36, 'stance', '']);
  clip('block', { hit: 0.12 }, [0.1, 'hp:-6,-44 nk:-2,-73 hd:2,-83 lh:13,-88 le:15,-70 rh:9,-87 re:8,-68'], [0.24, 'hp:-9,-44 nk:-6,-73 hd:-2,-83 lh:9,-88 le:12,-70 rh:5,-87 re:4,-68'], [0.42, 'stance', '']);
  clip('blockbody', { hit: 0.12 }, [0.1, 'hp:-7,-42 nk:1,-69 hd:7,-79 lh:15,-72 le:17,-55 rh:11,-70 re:10,-51'], [0.24, 'hp:-10,-42 nk:-2,-69 hd:4,-79 lh:12,-71 le:14,-54 rh:8,-69 re:7,-50'], [0.42, 'stance', '']);
  clip('backstep', { hit: 0.14 }, [0.13, 'tw:-.1 hp:-14,-44 nk:0,-71 hd:7,-81 lh:27,-58 rh:20,-53'], [0.34, 'stance', '']);
  clip('sprawlair', {}, [0.12, 'tell_sprawl', ''], [0.24, 'hp:-17,-36 nk:7,-55 hd:17,-61 lh:29,-34 rh:23,-28 lf:7,-3 lk:7,-20 rf:-36,-6 rk:-23,-17'], [0.52, 'stance', '']);
  clip('sprawl', { hit: 0.16, free: 'lr' }, [0.1, 'hp:-14,-40 nk:7,-62 hd:17,-68 lh:25,-46 rh:21,-40 lf:-16,-9 lk:-6,-24 rf:-38,-9 rk:-26,-23'], [0.22, 'hp:-26,-30 nk:3,-42 hd:14,-46 lh:22,-24 le:18,-36 rh:18,-19 re:9,-29 lf:-62,-4 lk:-42,-15 rf:-68,-4 rk:-47,-13'], [0.34, 'hp:-25,-28 nk:4,-39 hd:15,-43 lh:23,-21 le:19,-33 rh:18,-17 re:9,-27 lf:-60,-4 lk:-41,-12 rf:-66,-4 rk:-46,-11'], [0.8, 'hp:-25,-28 nk:4,-40 hd:15,-44 lh:23,-21 le:19,-33 rh:16,-19 re:7,-28 lf:-60,-4 lk:-41,-12 rf:-66,-4 rk:-46,-11']);
  clip('sprawlpunch', { lift: 'r', hit: 0.17, limb: 'rh', free: 'lr' }, [0.1, 'tw:-.7 hp:-25,-29 nk:3,-42 hd:14,-46 lh:22,-23 le:18,-35 rh:-7,-52 re:-14,-42 lf:-60,-4 lk:-41,-12 rf:-66,-4 rk:-46,-11'], [0.2, 'tw:.8 hp:-24,-28 nk:5,-39 hd:16,-43 lh:22,-22 le:18,-34 rh:25,-24 re:18,-40 lf:-60,-4 lk:-41,-12 rf:-66,-4 rk:-46,-11'], [0.4, 'tell_sprawl', '']);
  clip('frame', { hit: 0.13 }, [0.12, 'clinch', 'tw:.3 hp:-14,-45 nk:-10,-75 hd:-11,-87 lh:20,-80 le:7,-74 rh:19,-72 re:5,-68'], [0.26, 'clinch', 'tw:-.4 hp:-11,-46 nk:-5,-76 hd:-4,-88 lh:22,-80']);
  clip('base', { hit: 0.14 }, [0.13, 'clinch', 'hp:-15,-38 nk:4,-64 hd:11,-73 lh:28,-70 rh:24,-54 lf:9,-3 rf:-33,-6'], [0.42, 'clinch', '']);
  clip('reach', { hit: 0.18 }, [0.12, 'hp:2,-44 nk:11,-73 hd:15,-83 lh:37,-80 rh:32,-72'], [0.24, 'clinch', 'hp:-2,-45 nk:9,-74 hd:13,-85'], [0.42, 'clinch', '']);
  clip('jerk', {}, [0.14, 'clinch', 'tw:.5 hp:-12,-42 nk:-4,-71 hd:-1,-83 lh:18,-68 rh:14,-54'], [0.3, 'clinch', '']);
  clip('pulled', {}, [0.15, 'clinch', 'hp:-3,-44 nk:14,-69 hd:23,-76 lh:31,-72 rh:28,-58'], [0.34, 'clinch', '']);
  // fakes
  clip('fakejab', {}, [0.07, 'tw:-.6 hp:1,-45 nk:7,-75 hd:11,-86 lh:33,-83'], [0.15, 'tw:.1 hp:-3,-45 nk:2,-75 hd:6,-86 lh:21,-79'], [0.26, 'stance', 'tw:-.3 rh:6,-77']);
  clip('fakeshot', { lift: 'r',}, [0.11, 'hp:-2,-36 nk:13,-61 hd:23,-67 lh:31,-49 rh:24,-45 lk:20,-22'], [0.24, 'tw:-.5 hp:-3,-44 nk:3,-74 hd:8,-84 rh:1,-75 re:-12,-63'], [0.3, 'stance', 'tw:-.4 rh:4,-77']);
  // taking it. Scaled by how hard it was.
  clip('hit_straight', { react: true }, [0.075, 'tw:-.4 hp:1,-47 nk:-8,-77 hd:-19,-84 lh:17,-68 rh:6,-66'], [0.16, 'tw:-.5 hp:-8,-44 nk:-15,-73 hd:-23,-82 lh:14,-60 rh:0,-58 lk:9,-24'], [0.42, 'stance', 'hp:-5,-45 nk:0,-75 hd:4,-85 lh:20,-72 rh:10,-72']);
  clip('hit_hook', { react: true }, [0.075, 'tw:.7 hp:0,-46 nk:-1,-76 hd:-9,-85 lh:16,-67 rh:12,-67'], [0.17, 'tw:.9 hp:-6,-42 nk:-6,-71 hd:-15,-78 lh:14,-58 rh:6,-56 lk:12,-23'], [0.44, 'stance', 'hp:-5,-45 nk:0,-75 hd:4,-85 lh:20,-72 rh:10,-72']);
  clip('hit_up', { react: true }, [0.075, 'tw:-.2 hp:0,-48 nk:-4,-79 hd:-13,-89 lh:18,-66 rh:8,-64'], [0.17, 'tw:-.4 hp:-8,-45 nk:-14,-74 hd:-25,-81 lh:13,-58 rh:0,-56'], [0.44, 'stance', 'hp:-5,-45 nk:0,-75 hd:4,-85 lh:20,-72 rh:10,-72']);
  clip('hit_body', { react: true }, [0.06, 'hp:-9,-46 nk:2,-73 hd:11,-81 lh:14,-60 rh:9,-56'], [0.2, 'hp:-13,-41 nk:4,-62 hd:14,-66 lh:9,-49 le:14,-58 rh:7,-46 re:3,-56 lk:8,-22'], [0.52, 'stance', 'hp:-6,-44 nk:4,-71 hd:10,-81 lh:18,-66 rh:9,-62']);
  clip('hit_legs', { react: true, free: 'l', up: true }, [0.06, 'hp:-2,-46 nk:4,-76 hd:10,-86 lf:9,-7 lk:0,-26 lh:21,-72'], [0.19, 'hp:-6,-42 nk:7,-69 hd:15,-78 lf:6,-6 lk:4,-23 lh:19,-62 rh:10,-64'], [0.42, 'stance', 'hp:-5,-45 nk:2,-75']);
  clip('hit_clinch', { react: true }, [0.055, 'clinch', 'tw:.5 hp:-7,-46 nk:-4,-75 hd:-15,-83 lh:22,-74 rh:18,-62'], [0.17, 'clinch', 'hp:-11,-43 nk:-4,-72 hd:-11,-80 lh:23,-72 rh:19,-58'], [0.42, 'clinch', '']);
  clip('hit_clinchbody', { react: true }, [0.06, 'clinch', 'hp:-16,-45 nk:2,-69 hd:11,-77 lh:27,-76'], [0.2, 'clinch', 'hp:-17,-41 nk:4,-63 hd:14,-68 lh:27,-70 rh:20,-54'], [0.48, 'clinch', '']);
  // going down
  // One unbroken fall: the hips never stop dropping, faster and faster, until the mat stops them. land: when that is.
  clip('ko_head', { free: 'lr', land: 0.445 }, [0.05, 'tw:-.5 hp:1,-45.5 nk:-10,-75 hd:-22,-80 lh:17,-64 rh:5,-62 lf:16,-3 rf:-20,-4'], [0.14, 'tw:-.5 hp:-3,-40 nk:-18,-67 hd:-31,-70 lh:12,-60 rh:-4,-54 lf:18,-3 lk:11,-24 rf:-17,-4 rk:-2,-23'], [0.26, 'tw:-.4 hp:-6,-31 nk:-28,-53 hd:-40,-57 lh:4,-58 le:-10,-58 rh:-16,-48 re:-24,-54 lf:21,-4 lk:13,-24 rf:-8,-4 rk:4,-22'], [0.375, 'tw:-.2 hp:-5,-16 nk:-33,-30 hd:-45,-32 lh:0,-46 le:-15,-42 rh:-26,-40 re:-34,-38 lf:25,-9 lk:14,-26 rf:4,-5 rk:9,-23'], [0.445, 'down', 'hp:-3,-9 nk:-34,-12 hd:-46,-13 lh:0,-32 le:-16,-26 rh:-32,-30 re:-38,-23 lf:28,-12 lk:15,-26 rf:14,-5 rk:13,-22'], [0.49, 'down', 'nk:-34,-8 hd:-46,-6 lh:-2,-20 rh:-32,-21 lf:29,-9 lk:15,-23 rf:19,-4 rk:15,-19'], [0.58, 'down', 'nk:-33,-10 hd:-44,-11 lh:-7,-8 rh:-27,-19 lf:29,-4 rf:29,-4 rk:18,-13'], [0.75, 'down', 'hd:-46,-7 rf:39,-4'], [0.95, 'down', '']);
  clip('ko_drop', { free: 'lr', land: 0.48 }, [0.05, 'tw:.7 hp:0,-44.5 nk:-3,-74 hd:-12,-81 lh:15,-64 rh:12,-62 lf:16,-3 rf:-20,-4'], [0.15, 'tw:.8 hp:-5,-36 nk:-7,-65 hd:-16,-73 lh:12,-54 rh:6,-50 lf:14,-3 lk:17,-21 rf:-17,-6 rk:6,-19'], [0.27, 'tw:.5 hp:-9,-25 nk:-14,-55 hd:-23,-62 lh:8,-44 rh:-3,-38 lf:14,-3 lk:18,-17 rf:-14,-4 rk:11,-11'], [0.385, 'tw:.2 hp:-9,-12 nk:-27,-36 hd:-37,-42 lh:3,-36 rh:-20,-28 re:-31,-34 lf:21,-3 lk:14,-21 rf:0,-4 rk:12,-11'], [0.48, 'down', 'hp:-4,-9 nk:-34,-13 hd:-46,-14 lh:-3,-22 le:-18,-19 rh:-30,-21 lf:27,-4 lk:14,-21 rf:19,-4 rk:16,-9'], [0.53, 'down', 'nk:-34,-8 hd:-46,-6 lh:-5,-14 rf:23,-4'], [0.62, 'down', 'nk:-33,-10 hd:-44,-10 rf:32,-4'], [0.85, 'down', '']);
  clip('ko_body', { free: 'lr', land: 0.42 }, [0.06, 'hp:-10,-43 nk:2,-68 hd:12,-74 lh:12,-56 rh:7,-53 lf:16,-3 rf:-20,-4'], [0.23, 'hp:-12,-33 nk:8,-53 hd:18,-54 lh:4,-39 le:12,-46 rh:2,-36 re:0,-46 lf:10,-4 lk:14,-19 rf:-18,-6 rk:-3,-15'], [0.42, 'hp:-11,-21 nk:2,-42 hd:11,-47 lh:0,-28 le:10,-34 rh:-2,-25 re:-5,-37 lf:-16,-4 lk:7,-6 rf:-28,-4 rk:-4,-5'], [0.64, 'hp:-6,-12 nk:-24,-30 hd:-31,-40 lh:-2,-20 rh:-6,-17 lf:22,-4 lk:12,-23 rf:12,-4 rk:4,-22'], [0.82, 'cover', 'lh:-6,-20 le:-18,-24 rh:-10,-17 re:-22,-19']);
  clip('ko_legs', { free: 'lr', land: 0.42 }, [0.06, 'hp:-2,-45 nk:5,-74 hd:12,-83 lf:7,-7 lk:0,-26 lh:21,-68 rf:-20,-4'], [0.23, 'hp:-9,-29 nk:4,-57 hd:9,-68 lh:16,-54 rh:-12,-36 re:-10,-50 lf:15,-5 lk:3,-17 rf:-16,-5 rk:0,-20'], [0.42, 'hp:-9,-11 nk:-19,-40 hd:-19,-53 lh:8,-34 rh:-33,-8 re:-34,-26 lf:27,-5 lk:12,-20 rf:16,-4 rk:6,-22'], [0.64, 'cover', 'hp:-2,-9 nk:-29,-14 hd:-39,-20 lh:2,-28 rh:-34,-6']);
  clip('carried', { free: 'lr' }, [0.17, 'tw:.3 hp:-7,-61 nk:10,-86 hd:19,-94 lh:25,-70 rh:22,-66 lf:14,-36 lk:13,-58 rf:6,-29 rk:8,-52']);
  clip('slammed', { free: 'lr' }, [0.12, 'hp:-8,-48 nk:-27,-70 hd:-36,-79 lh:-2,-66 rh:-10,-60 lf:23,-46 lk:9,-62 rf:18,-36 rk:10,-54'], [0.26, 'bot0', 'hp:0,-11 nk:-31,-13 hd:-42,-18 lh:-4,-34 rh:-11,-28 lk:13,-37 lf:30,-42'], [0.34, 'bot0', 'hp:0,-16 nk:-31,-9 hd:-43,-8'], [0.46, 'bot0', '']);
  clip('swept', { free: 'lr' }, [0.12, 'hp:-9,-42 nk:-2,-71 hd:4,-81 lh:20,-62 rh:12,-58 lf:14,-7 rf:-16,-5'], [0.27, 'hp:-10,-29 nk:-27,-53 hd:-36,-60 lh:3,-56 rh:-10,-50 lf:22,-26 lk:10,-38 rf:13,-16 rk:8,-32'], [0.4, 'bot0', 'hp:0,-10 nk:-31,-12 hd:-42,-16 lh:-4,-34 rh:-11,-28 lk:13,-36 lf:30,-39'], [0.48, 'bot0', 'hp:0,-13 nk:-31,-9 hd:-43,-8'], [0.6, 'bot0', '']);
  // on the mat
  for (const d of [0, 1, 2]) {
    const T = 'top' + d, B = 'bot' + d, up = ['hp:3,-24 nk:10,-54 hd:14,-66 lh:34,-24', 'hp:-9,-22 nk:7,-48 hd:14,-58 lh:33,-14', 'hp:4,-22 nk:7,-53 hd:10,-65 lh:32,-28'][d];
    const dip = ['hp:4,-21 nk:27,-40 hd:36,-46', 'hp:-9,-19 nk:18,-33 hd:28,-34', 'hp:6,-21 nk:23,-45 hd:31,-52'][d], hd = [62, 46, 44][d], hy = -14;
    clip('gnp' + d, { lift: 'r', hit: 0.2, limb: 'rh', free: 'lr' }, [0.12, T, `${up} tw:-.9 rh:-9,-73 re:-14,-58`], [0.235, T, `${dip} tw:1 rh:${hd - 8},${hy - 4} re:${hd - 20},-34`], [0.29, T, `${dip} tw:.9 rh:${hd - 12},${hy - 6} re:${hd - 22},-34`], [0.48, T, '']);
    clip('gnpbody' + d, { lift: 'r', hit: 0.19, limb: 'rh', free: 'lr' }, [0.11, T, `${up} tw:-.7 rh:-12,-52 re:-15,-50`], [0.225, T, `${dip} tw:.8 rh:${hd - 26},-18 re:${hd - 36},-30`], [0.28, T, `${dip} tw:.7 rh:${hd - 29},-20 re:${hd - 38},-30`], [0.46, T, '']);
    clip('posture' + d, { free: 'lr' }, [0.2, T, `${up} rh:20,-34`], [0.5, T, `${up} rh:12,-54`]);
    clip('heavy' + d, { free: 'lr', hit: 0.16 }, [0.16, T, ['hp:-2,-15 nk:25,-30 hd:35,-34 lh:44,-10 rh:38,-9', 'hp:-14,-14 nk:15,-22 hd:27,-21', 'hp:-2,-16 nk:23,-33 hd:32,-38 lh:42,-10 rh:37,-9'][d]], [0.5, T, ['hp:-2,-16 nk:24,-32 hd:34,-37 lh:44,-10 rh:38,-9', 'hp:-14,-15 nk:15,-23 hd:27,-22', 'hp:-1,-17 nk:23,-35 hd:32,-41 lh:42,-10 rh:37,-9'][d]], [0.8, T, '']);
    clip('fakepass' + d, { lift: 'r', free: 'lr' }, [0.14, T, `${up} rh:26,-26 rk:16,-14 rf:-8,-8`], [0.32, T, `${up} rh:0,-62 re:-10,-54 tw:-.6`]);
    clip('elbowup' + d, { lift: 'r', hit: 0.18, limb: 'rh', free: 'lr' }, [0.1, B, 'tw:-.6 nk:-30,-11 hd:-41,-15 rh:-29,-28 re:-40,-19'], [0.21, B, `tw:.9 hp:0,-11 nk:-28,-18 hd:-37,-27 rh:${[-9, -14, -13][d]},${[-46, -33, -50][d]} re:-22,-36`], [0.27, B, `tw:.8 nk:-28,-17 hd:-37,-26 rh:${[-12, -16, -15][d]},${[-43, -31, -46][d]} re:-23,-33`], [0.45, B, '']);
    clip('heel' + d, { hit: 0.22, limb: 'rf', free: 'lr' }, [0.12, B, 'hp:1,-13 rk:15,-40 rf:30,-55'], [0.25, B, 'hp:0,-10 rk:16,-34 rf:31,-28'], [0.31, B, 'rk:16,-34 rf:31,-30'], [0.5, B, '']);
    clip('hips' + d, { free: 'lr' }, [0.16, B, 'tw:.5 hp:3,-20 nk:-30,-9 lk:18,-34 lf:26,-5 rk:14,-35 rf:20,-4'], [0.36, B, 'tw:-.3 hp:1,-13 nk:-31,-9'], [0.5, B, '']);
    clip('framed' + d, { free: 'lr', hit: 0.13 }, [0.13, B, 'hp:-3,-12 nk:-33,-11 hd:-44,-16 lh:-10,-38 le:-22,-28 rh:-11,-32 re:-23,-23'], [0.42, B, '']);
    clip('dodge' + d, { free: 'lr', hit: 0.12 }, [0.11, B, 'tw:.7 hp:0,-10 nk:-34,-10 hd:-44,-19 lh:-16,-32 rh:-12,-30'], [0.26, B, 'tw:-.4 nk:-32,-10 hd:-43,-13']);
    clip('rear' + d, { lift: 'r', free: 'lr', hit: 0.12 }, [0.12, T, `${up.replace(/nk:\S+ hd:\S+/, d === 1 ? 'nk:0,-49 hd:0,-62' : 'nk:-3,-54 hd:-5,-67')} lh:20,-42 rh:14,-46`], [0.28, T, `${up} rh:-2,-66 re:-12,-56 tw:-.6`]);
    clip('hit_top' + d, { react: true, free: 'lr' }, [0.055, T, `${up} tw:-.4 ${d === 1 ? 'nk:-2,-46 hd:-12,-53' : 'nk:-2,-53 hd:-13,-60'}`], [0.2, T, `${up} ${d === 1 ? 'nk:1,-45 hd:-5,-54' : 'nk:1,-53 hd:-6,-61'} lh:24,-34`], [0.45, T, '']);
    clip('hit_topbody' + d, { react: true, free: 'lr' }, [0.07, T, `${dip}`], [0.22, T, `${dip} tw:.3`], [0.45, T, '']);
    clip('hit_bot' + d, { react: true, free: 'lr' }, [0.05, B, 'tw:.5 nk:-32,-7 hd:-45,-6 lh:-18,-22 rh:-20,-18'], [0.13, B, 'nk:-32,-9 hd:-43,-12 lh:-20,-24 rh:-22,-20'], [0.36, B, 'lh:-26,-28 le:-22,-22 rh:-28,-24']);
    clip('hit_botbody' + d, { react: true, free: 'lr' }, [0.06, B, 'hp:1,-9 nk:-30,-13 hd:-39,-20 lh:-14,-22 rh:-14,-18 lk:14,-34'], [0.2, B, 'nk:-31,-11 hd:-41,-16 lh:-14,-22 rh:-14,-18'], [0.42, B, '']);
  }
  clip('gknee', { hit: 0.26, limb: 'rk', free: 'lr' }, [0.14, 'top1', 'hp:-14,-26 nk:12,-33 hd:22,-34 rk:-18,-18 rf:-34,-9'], [0.29, 'top1', 'hp:-1,-27 nk:21,-35 hd:29,-36 rk:20,-13 rf:0,-6'], [0.36, 'top1', 'hp:-1,-27 nk:21,-35 hd:29,-36 rk:18,-13 rf:-1,-6'], [0.6, 'top1', '']);
  clip('passtop', { free: 'lr' }, [0.16, 'top0', 'hp:4,-30 nk:26,-41 hd:35,-46 lh:42,-15 rh:36,-13 rk:15,-22 rf:-7,-20 lk:10,-9 lf:-15,-4'], [0.34, 'top1', 'hp:-6,-24 nk:21,-32 hd:31,-32 rk:9,-14 rf:-14,-9'], [0.48, 'top1', '']);
  clip('mounttop', { free: 'lr' }, [0.17, 'top1', 'hp:-5,-29 nk:17,-42 hd:27,-44 rk:12,-23 rf:-9,-21'], [0.36, 'top2', 'hp:2,-24 nk:19,-45 hd:27,-53 rk:20,-9'], [0.5, 'top2', '']);
  clip('passed', { free: 'lr' }, [0.16, 'bot0', 'lk:18,-33 lf:36,-20 rk:15,-23 rf:32,-8 lh:-6,-36 rh:-9,-30'], [0.36, 'bot1', 'hd:-43,-13 lh:-22,-34'], [0.48, 'bot1', '']);
  clip('mounted', { free: 'lr' }, [0.17, 'bot1', 'hp:2,-14 lk:22,-28 rk:19,-29 lh:-14,-34'], [0.38, 'bot2', 'hd:-43,-12'], [0.5, 'bot2', '']);
  clip('bridge', { free: 'lr' }, [0.16, 'bot1', 'tw:.6 hp:2,-26 nk:-28,-9 hd:-40,-7 lh:-12,-40 rh:-10,-36 lk:20,-34 lf:18,-3 rk:17,-36 rf:14,-3'], [0.3, 'bot1', 'tw:.8 hp:3,-24 nk:-26,-12 hd:-37,-14 lh:-8,-42 rh:-6,-36 lk:20,-32 lf:18,-3 rk:17,-34 rf:14,-3']);
  clip('tipped', { free: 'lr' }, [0.16, 'top0', 'hp:4,-32 nk:24,-52 hd:33,-60 lh:46,-26 rh:36,-30'], [0.3, 'top0', 'tw:-.6 hp:-2,-31 nk:14,-57 hd:20,-68 lh:34,-44 rh:20,-46 lk:12,-10']);
  clip('sweepup', { free: 'lr' }, [0.14, 'bot0', 'tw:.5 hp:2,-20 nk:-20,-34 hd:-26,-46 lh:8,-46 rh:-30,-6 re:-32,-22 lk:20,-28 lf:22,-3 rk:8,-16 rf:-6,-4'], [0.32, 'top0', 'hp:1,-29 nk:16,-55 hd:24,-64 lh:36,-40 rh:30,-34 lk:20,-20 lf:16,-4 rk:4,-8 rf:-18,-4'], [0.52, 'top0', '']);
  clip('sweptoff', { free: 'lr' }, [0.14, 'top0', 'tw:-.5 hp:-3,-30 nk:-9,-59 hd:-11,-71 lh:18,-58 rh:4,-54 lk:16,-15 lf:8,-6'], [0.3, 'bot0', 'hp:-5,-19 nk:-29,-34 hd:-39,-41 lh:0,-46 rh:-12,-40 lk:14,-38 lf:27,-28 rk:12,-34 rf:24,-20'], [0.42, 'bot0', 'nk:-31,-8 hd:-43,-8'], [0.54, 'bot0', '']);
  clip('getup', { free: 'lr' }, [0.17, 'bot1', 'tw:.4 hp:-2,-13 nk:-19,-37 hd:-21,-50 lh:9,-46 rh:-34,-4 re:-34,-22 lk:15,-25 lf:19,-3 rk:9,-23 rf:8,-4'], [0.34, 'stance', 'tw:.3 hp:-12,-28 nk:-6,-58 hd:0,-69 lh:20,-56 rh:-26,-14 re:-25,-32 lk:11,-24 lf:16,-3 rk:-12,-15 rf:-31,-5'], [0.52, 'stance', 'hp:-6,-41 nk:2,-70 hd:9,-81']);
  clip('risetop', { free: 'lr' }, [0.17, 'top0', 'hp:-4,-32 nk:14,-56 hd:22,-65 lh:28,-34 rh:22,-32 lk:14,-20 lf:10,-3 rk:-2,-14 rf:-22,-5'], [0.38, 'tell_shoot', 'hp:-7,-39 nk:5,-67 hd:13,-76'], [0.52, 'stance', '']);
  clip('snapdown', { free: '' }, [0.13, 'hp:-6,-42 nk:6,-70 hd:14,-80 lh:31,-62 rh:28,-58'], [0.3, 'hp:-10,-33 nk:7,-58 hd:16,-64 lh:27,-26 rh:24,-24']);
  clip('kneeup', { hit: 0.25, limb: 'rk', free: 'r', up: true }, [0.13, 'tw:-.3 hp:-9,-44 nk:4,-72 hd:9,-83 lh:27,-52 rh:24,-50 rf:-32,-10 rk:-19,-28'], [0.285, 'tw:.5 hp:2,-51 nk:-4,-81 hd:-3,-93 lh:18,-52 rh:14,-54 rk:22,-55 rf:7,-36 lf:6,-3'], [0.35, 'tw:.5 hp:2,-51 nk:-4,-81 hd:-3,-93 lh:18,-52 rh:14,-54 rk:21,-52 rf:7,-34 lf:6,-3'], [0.6, 'stance', '']);
  clip('shove', { hit: 0.14 }, [0.07, 'clinch', 'hp:-10,-44 nk:0,-73 lh:18,-74 rh:15,-70'], [0.17, 'tw:.1 hp:4,-45 nk:14,-73 hd:19,-84 lh:44,-77 rh:42,-72'], [0.4, 'stance', '']);
  clip('waveoff', { lift: 'lr',}, [0.18, 'ref', 'lh:20,-100 le:16,-84 rh:-12,-102 re:-13,-86'], [0.34, 'ref', 'lh:-8,-106 le:10,-92 rh:12,-108 re:-9,-92'], [0.5, 'ref', 'lh:21,-100 le:16,-84 rh:-16,-102 re:-13,-86'], [0.66, 'ref', 'lh:-8,-106 le:10,-92 rh:12,-108 re:-9,-92'], [0.82, 'ref', 'lh:21,-100 le:16,-84 rh:-16,-102 re:-13,-86'], [1.05, 'ref', '']);

  /* Holds. [attacker, defender, distance between them, turn the defender round]. b: the attacker is underneath. */
  const HOLD = {
    'arm triangle': [from('top1', 'hd:34,-22 nk:22,-26 hp:-8,-15 lh:44,-16 le:34,-13 rh:40,-20 re:28,-14 lf:-51,-4 rf:-46,-4'), from('bot1', 'hd:-43,-11 rh:-44,-24 re:-32,-27 lh:-18,-28 le:-30,-22'), 2],
    'rear naked choke': [from('bot1', 'tw:.2 hd:-14,-49 nk:-10,-39 hp:-8,-10 lh:7,-40 le:7,-30 rh:3,-46 re:10,-38 lk:16,-27 lf:32,-13 rk:14,-25 rf:29,-9'), from('bot1', 'hd:-6,-46 nk:-3,-37 hp:4,-9 lh:4,-38 le:14,-27 rh:0,-40 re:12,-26 lk:24,-22 lf:42,-4 rk:22,-20 rf:38,-4'), -6, true],
    armbar: [from('bot1', 'hd:-42,-10 nk:-30,-9 hp:0,-11 lh:-13,-26 rh:-11,-23 lf:33,-20 rf:35,-15'), from('bot1', 'hd:-43,-8 nk:-31,-8 rh:-50,-27 lh:-30,-22'), -40, 'flip'],
    'triangle choke': [from('bot0', 'hd:-40,-14 nk:-29,-10 hp:3,-15 lh:-4,-34 rh:-6,-30 lf:29,-46 rf:34,-41'), from('top0', 'hd:31,-32 nk:21,-36 hp:-3,-23 lh:41,-24 rh:30,-10'), 24],
    guillotine: [from('bot0', 'hd:-37,-18 nk:-27,-13 hp:1,-11 lh:-13,-22 le:-10,-33 rh:-17,-17 re:-6,-25'), from('top0', 'hd:33,-24 nk:22,-30 hp:-3,-20 lh:32,-10 rh:26,-8 lk:9,-5 rk:5,-5'), 22],
  };
  HOLD.kneebar = HOLD.armbar;

  // ---------------------------------------------------------------- bones
  const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l, l]; };
  const FLOOR = -4.6, D = Math.PI / 180;
  /* Two bones between A and T. side 1: the joint sits on one side of the line, -1: on the other. */
  function reach(A, T, l1, l2, side, least) {
    const [ux, uy, d0] = norm(T[0] - A[0], T[1] - A[1]), d = clamp(d0, least, l1 + l2 - 0.2), c = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - c * c));
    return [[A[0] + ux * c - uy * h * side, A[1] + uy * c + ux * h * side], [A[0] + ux * d, A[1] + uy * d]];
  }
  /* An elbow can swing round the line from shoulder to hand. It does that at a human speed, never in one frame. */
  function arm(A, T, hint, mem, key, dt) {
    let [ux, uy, d] = norm(T[0] - A[0], T[1] - A[1]);
    if (mem) { // a fist that passes close to the shoulder swings round it in an arc
      const to = Math.atan2(uy, ux), was = mem[key + 'a'], turn = was === undefined ? 0 : Math.atan2(Math.sin(to - was), Math.cos(to - was)), most = 30 * dt, an = was === undefined || Math.abs(turn) <= most ? to : was + Math.sign(turn) * most;
      mem[key + 'a'] = an; ux = Math.cos(an); uy = Math.sin(an); T = [A[0] + ux * d, A[1] + uy * d];
    }
    let side = clamp((ux * (hint[1] - A[1]) - uy * (hint[0] - A[0])) / 5, -1, 1);
    if (mem) { if (mem[key] !== undefined) side = mem[key] + clamp(side - mem[key], -11 * dt, 11 * dt); mem[key] = side; }
    const [e, h] = reach(A, T, LEN.arm, LEN.fore, side, 9.2); e[1] = Math.min(e[1], -3.6); return [e, h];
  }
  /* The angle of a foot on the mat: 0 flat, then up on the toes as the shin leans over it, 180 when the shin lies down and the instep is flat. Heel down and toes up for a leg stretched out in front. */
  const tread = (sx, sy) => Math.min(sx < -0.3 ? Math.atan2(Math.max(sy, 0.001), sx) : 9, (sx > 0.55 ? -55 * clamp((sx - 0.55) / 0.4, 0, 1) : sx > -0.3 ? 0 : sx > -0.88 ? ((-sx - 0.3) / 0.58) * 50 : 50 + clamp((-sx - 0.88) / 0.1, 0, 1) * 130) * D);
  const airborne = (y) => clamp((-y - 11) / 9, 0, 1), FOOT = 8.6, BALL = 6.6;
  /* A knee only ever bends one way. If it meets the mat it stays on the mat, and the shin lies down behind it. */
  function leg(A, T) {
    let [k, f] = reach(A, T, LEN.thigh, LEN.shin, -1, 16);
    const on = 1 - airborne(T[1]), heel = on * Math.max(0, Math.sin(tread(...norm(f[0] - k[0], f[1] - k[1])))) * BALL;
    if (heel > 0.2) [k, f] = reach(A, [T[0], Math.min(T[1], -1.7 - heel)], LEN.thigh, LEN.shin, -1, 16);
    if (k[1] > FLOOR) {
      const dy = FLOOR - A[1], dx = Math.sqrt(Math.max(0, LEN.thigh ** 2 - dy * dy)); k = [A[0] + dx * clamp((k[0] - A[0]) / (dx * 0.3 + 0.01), -1, 1), FLOOR]; // slides along the mat from front to back, never jumps
      const [x, y] = norm(T[0] - k[0], Math.min(T[1], -3.4) - k[1]); f = [k[0] + x * LEN.shin, k[1] + y * LEN.shin];
      if ((f[0] - A[0]) * dy - (f[1] - A[1]) * (k[0] - A[0]) > 0) f = [k[0] - LEN.shin, -4]; // never past straight
    }
    return [k, f];
  }
  function toe(k, f, point) {
    const [sx, sy] = norm(f[0] - k[0], f[1] - k[1]), air = airborne(f[1] + Math.max(0, Math.sin(tread(...norm(f[0] - k[0], f[1] - k[1])))) * FOOT), a = tread(sx, sy), b = (point ? 50 : 12) * D;
    const [x, y] = norm(Math.cos(a) * (1 - air) + (sy * Math.cos(b) + sx * Math.sin(b)) * air, Math.sin(a) * (1 - air) + (-sx * Math.cos(b) + sy * Math.sin(b)) * air);
    return [f[0] + x * FOOT, Math.min(-1.7, f[1] + y * FOOT)];
  }
  /* Turns the numbers of a pose into joints a real body could hold. */
  PMC.skeleton = function (p, mem, dt, point) {
    const g = (k) => [p[k + 'x'], p[k + 'y']], hp = g('hp'), [ux, uy, l] = norm(p.nkx - hp[0], p.nky - hp[1]), T = clamp(l, LEN.torso * 0.72, LEN.torso * 1.03), fx = -uy, fy = ux;
    const nk = [hp[0] + ux * T, hp[1] + uy * T], [hx, hy] = norm(p.hdx - p.nkx, p.hdy - p.nky), na = clamp(Math.atan2(hx * fx + hy * fy, hx * ux + hy * uy), -46 * D, 64 * D), nc = Math.cos(na), ns = Math.sin(na);
    const hd = [nk[0] + (ux * nc + fx * ns) * LEN.neck, nk[1] + (uy * nc + fy * ns) * LEN.neck];
    const slack = Math.sqrt(Math.max(0, LEN.torso ** 2 - T * T)) * 0.42, back = [(hp[0] + nk[0]) / 2 - fx * slack, (hp[1] + nk[1]) / 2 - fy * slack]; // a folded spine rounds
    const sc = [nk[0] - ux * 5, nk[1] - uy * 5], tw = p.tw, at = (c, n) => [c[0] + fx * n, c[1] + fy * n];
    const ls = at(sc, 2.6 - 5.4 * tw), rs = at(sc, -2.6 + 5.4 * tw), lp = at(hp, 2.4 - 1.6 * tw), rp = at(hp, -2.4 + 1.6 * tw);
    const [le, lh] = arm(ls, g('lh'), g('le'), mem, 'le', dt), [re, rh] = arm(rs, g('rh'), g('re'), mem, 're', dt), [lk, lf] = leg(lp, g('lf')), [rk, rf] = leg(rp, g('rf'));
    return { hd, nk, hp, back, sc, ls, rs, lp, rp, le, lh, re, rh, lk, lf, rk, rf, lt: toe(lk, lf, false), rt: toe(rk, rf, point), tw, belly: [nk[0] + (hp[0] - nk[0]) * 0.62 + fx * 6, nk[1] + (hp[1] - nk[1]) * 0.62 + fy * 6] };
  };

  // ---------------------------------------------------------------- playing a move
  /* The hips start a punch and the fist arrives last. */
  const LAG = { hp: 0, lf: 0, rf: 0, lk: 0, rk: 0, tw: 0.008, nk: 0.012, le: 0.014, re: 0.014, lh: 0.02, rh: 0.02, hd: 0.03 };
  const lagOf = (c) => LAG[c === 'tw' ? 'tw' : c.slice(0, 2)];
  /* Smooth curves through the keys that never swing past them. */
  function curve(ts, vs) {
    const n = ts.length, m = new Array(n).fill(0), s = []; for (let i = 0; i < n - 1; i++) s.push((vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]));
    for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]);
    return m;
  }
  PMC.track = function (name, start, vel, amount) {
    const c = CLIP[name], k = amount === undefined ? 1 : amount, ts = [0].concat(c.keys.map((x) => x[0])), ch = {};
    for (const q of CH) { const vs = [start[q]].concat(c.keys.map((x) => (k === 1 ? x[1][q] : start[q] + (x[1][q] - start[q]) * k))); if (c.land && q === 'hpy') for (let i = 1; i < vs.length; i++) vs[i] = Math.max(vs[i], vs[i - 1]); /* a falling man never stands up first */ const m = curve(ts, vs); m[0] = clamp((vel && vel[q]) || 0, -400, 400) * 0.5; ch[q] = { vs, m }; }
    return { c, ts, ch, dur: c.dur + 0.03 };
  };
  PMC.sample = function (tr, q, t) {
    const { ts } = tr, { vs, m } = tr.ch[q]; t -= lagOf(q); if (t <= 0) return vs[0]; const n = ts.length - 1; if (t >= ts[n]) return vs[n];
    let i = 0; while (t > ts[i + 1]) i++;
    const h = ts[i + 1] - ts[i], x = (t - ts[i]) / h, a = 1 - x;
    return vs[i] * (1 + 2 * x) * a * a + m[i] * h * x * a * a + vs[i + 1] * x * x * (3 - 2 * x) - m[i + 1] * h * x * x * a;
  };
  Object.assign(PMC, { POSE, CLIP, HOLD, CHANNELS: CH, poseFrom: from });
})(typeof window !== 'undefined' ? window : globalThis);
