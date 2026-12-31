/* Draws one body from its joints: muscle shapes, gloves, shorts, a face that reacts. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp } = PMC, INK = '#1b1418', PAPER = [251, 246, 234], INKC = [27, 20, 24], RED = [196, 38, 44];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, a) => `rgba(${c.map(Math.round).join(',')},${a === undefined ? 1 : a})`;
  const at = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];

  /* A limb: round at both ends, fuller in the middle. */
  function limb(g, A, B, r1, rm, r2, hem) {
    const an = Math.atan2(B[1] - A[1], B[0] - A[0]), nx = -Math.sin(an), ny = Math.cos(an), c = 2 * rm - (r1 + r2) / 2, mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
    g.beginPath(); g.arc(A[0], A[1], r1, an + Math.PI / 2, an - Math.PI / 2);
    g.quadraticCurveTo(mx - nx * c, my - ny * c, B[0] - nx * r2, B[1] - ny * r2); if (hem) { const e = 0.22 * r2, dx = Math.cos(an), dy = Math.sin(an); g.quadraticCurveTo(B[0] + dx * e, B[1] + dy * e, B[0] + nx * r2, B[1] + ny * r2); } else g.arc(B[0], B[1], r2, an - Math.PI / 2, an + Math.PI / 2);
    g.quadraticCurveTo(mx + nx * c, my + ny * c, A[0] + nx * r1, A[1] + ny * r1); g.closePath(); g.fill();
  }

  const grow = (A, B, n) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [B[0] + ((B[0] - A[0]) / l) * n, B[1] + ((B[1] - A[1]) / l) * n]; };

  /* layer: 'far', 'core' or 'near'. The stage decides the order, so two bodies can wrap around each other. */
  PMC.drawFigure = function (g, a, map, s, layer) {
    const K = a.sk, f = a.fc, q = (P) => map(P), base = hex(a.tone), H = 2.1, ref = a.referee;
    const skin = (part, far) => mix(mix(base, RED, clamp(a.hurt[part] / 100, 0, 1) * 0.62), INKC, far ? 0.25 : 0);
    const shorts = hex(a.shorts), glove = ref ? base : hex(a.i ? '#2246c9' : '#e23a34'), shirt = [52, 44, 52];
    // each part is drawn twice: once a little bigger in ink, once in colour, so shapes in one layer melt together
    const parts = []; const L = (A, B, r1, rm, r2, col, plain, hem) => parts.push([q(A), q(B), r1, rm, r2, col, plain, hem]);
    const paint = () => {
      g.fillStyle = INK; for (const [A, B, r1, rm, r2, , , hem] of parts) limb(g, A, hem ? grow(A, B, H) : B, r1 * s + H, rm * s + H, r2 * s + H, hem);
      for (const [A, B, r1, rm, r2, col, plain, hem] of parts) {
        g.fillStyle = css(col); limb(g, A, B, r1 * s, rm * s, r2 * s, hem); if (plain) continue;
        g.fillStyle = css(mix(col, PAPER, 0.2)); const d = [-0.26, -0.28]; // light from the upper left
        limb(g, [A[0] + d[0] * r1 * s, A[1] + d[1] * r1 * s], [B[0] + d[0] * r2 * s, B[1] + d[1] * r2 * s], r1 * 0.46 * s, rm * 0.46 * s, r2 * 0.46 * s);
      }
      parts.length = 0;
    };
    const foot = (kn, an) => { // flat on the mat, or following the shin when it is in the air
      const dx = an[0] - kn[0], dy = an[1] - kn[1], l = Math.hypot(dx, dy) || 1, air = clamp((-an[1] - 11) / 9, 0, 1), pt = a.point ? 0.75 : 0;
      const up = [an[0] + ((dy / l) * (1 - pt) + (dx / l) * pt) * 9, an[1] + ((-dx / l) * (1 - pt) + (dy / l) * pt) * 9], flat = [an[0] + (a.low && dx < -8 ? -5 : 8.4), -1.9]; const t = at(flat, up, air); t[1] = Math.min(-1.6, t[1]); return t;
    };
    const leg = (hip, kn, an, far) => {
      const c = ref ? mix(shirt, INKC, far ? 0.4 : 0.15) : skin('legs', far), n = far ? 0.94 : 1, thigh = at(hip, kn, 0.66), cloth = far ? mix(shorts, INKC, 0.28) : shorts;
      L(kn, an, 5.2 * n, 5.7 * n, 3.1 * n, c); L(an, foot(kn, an), 3.5 * n, 3.4 * n, 2.6 * n, ref ? INKC : c); L(hip, kn, 8 * n, 7.6 * n, 5.5 * n, c);
      if (!ref) { L(hip, thigh, 8.6 * n, 8.5 * n, 8.3 * n, cloth, true, true); if (!far) L(K.hp, K.hp, 8.8, 8.8, 8.8, shorts, true); }
    };
    const arm = (sh, el, ha, far) => {
      const c = skin('body', far), n = far ? 0.94 : 1, dx = ha[0] - el[0], dy = ha[1] - el[1], l = Math.hypot(dx, dy) || 1, u = [dx / l, dy / l];
      L(sh, el, 5.9 * n, 5.3 * n, 4 * n, ref ? mix(shirt, INKC, far ? 0.3 : 0) : c); L(el, ha, 4.1 * n, 4.5 * n, 3.1 * n, c);
      if (!ref) L(at(el, ha, 0.72), at(el, ha, 0.9), 3.9 * n, 3.9 * n, 4 * n, mix(PAPER, INKC, far ? 0.3 : 0.06), true);
      const G = far ? mix(glove, INKC, 0.22) : glove, open = a.open ? 1.5 : 0;
      if (ref) { L(ha, [ha[0] + u[0] * 3, ha[1] + u[1] * 3], 3.3, 3.2, 2.6, G); return; }
      L([ha[0] - u[0] * 0.8, ha[1] - u[1] * 0.8], [ha[0] + u[0] * (2.6 + open), ha[1] + u[1] * (2.6 + open)], 4.9 * n, 5.3 * n, 4.7 * n, G);
    };

    /* Waistband and the stripe down the side, so you see the hips turn. */
    const trim = () => {
      const ux = K.back[0] - K.hp[0], uy = K.back[1] - K.hp[1], l = Math.hypot(ux, uy) || 1, F = [-uy / l, ux / l], c = [K.hp[0] + (ux / l) * 6.4, K.hp[1] + (uy / l) * 6.4], W = (n, m) => q([c[0] + F[0] * n + (ux / l) * m, c[1] + F[1] * n + (uy / l) * m]);
      g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...W(-7.6, 0)); g.quadraticCurveTo(...W(0, -2.2), ...W(7.6, 0)); g.strokeStyle = INK; g.lineWidth = 4.4 * s; g.stroke(); g.strokeStyle = css(mix(glove, PAPER, 0.15)); g.lineWidth = 2.2 * s; g.stroke();
      const o = -2.4 + K.tw * 2, t = at(K.rp, K.rk, 0.6), kx = K.rk[0] - K.rp[0], ky = K.rk[1] - K.rp[1], m = Math.hypot(kx, ky) || 1, N = [-ky / m, kx / m]; g.lineCap = 'butt';
      g.beginPath(); g.moveTo(...q([K.rp[0] - N[0] * o + (kx / m) * 2, K.rp[1] - N[1] * o + (ky / m) * 2])); g.lineTo(...q([t[0] - N[0] * o, t[1] - N[1] * o])); g.strokeStyle = css(mix(shorts, a.i ? PAPER : glove, 0.75)); g.lineWidth = 2.3 * s; g.stroke();
    };

    if (layer === 'far') { arm(K.ls, K.le, K.lh, true); paint(); leg(K.lp, K.lk, K.lf, true); paint(); return; }
    if (layer === 'near') { leg(K.rp, K.rk, K.rf, false); paint(); if (!ref) trim(); arm(K.rs, K.re, K.rh, false); paint(); return; }

    // trunk: chest, waist and hips along a bent spine
    const body = ref ? shirt : skin('body'), chest = at(K.sc, K.back, 0.35);
    L(K.nk, at(K.nk, K.hd, 0.7), 5, 4.7, 4.5, skin('head', 1));
    L(K.back, K.hp, 8.6, 8.2, 8.8, ref ? body : body); L(at(K.ls, K.rs, 0.5), K.back, 10.6, 10.8, 8.6, body); L(K.ls, K.rs, 6.4, 7, 6.4, body, true); L(K.sc, chest, 9.6, 10.2, 9.6, body);
    if (!ref) L(at(K.hp, K.back, 0.12), K.hp, 8.6, 8.8, 8.8, shorts, true); else L(K.hp, K.hp, 9, 9, 9, mix(shirt, INKC, 0.15), true);
    paint();
    // the lines that show which way he is turned
    if (!ref) {
      const ux = K.nk[0] - K.hp[0], uy = K.nk[1] - K.hp[1], l = Math.hypot(ux, uy) || 1, F = [-uy / l, ux / l], o = 4.4 - K.tw * 2.6;
      const P = (t, n) => { const c = at(K.back, K.sc, t); return q([c[0] + F[0] * n, c[1] + F[1] * n]); };
      g.strokeStyle = css(INKC, 0.3); g.lineWidth = 1.1 * s; g.lineCap = 'round'; g.beginPath();
      let A = P(0.62, o - 5.6), B = P(0.42, o), C = P(0.6, o + 3.6); g.moveTo(...A); g.quadraticCurveTo(...B, ...C); A = P(0.42, o); B = P(-0.55, o + 0.4); g.moveTo(...A); g.lineTo(...B); g.stroke();
    }
    head(g, a, q(K.hd), q(K.nk), s, f, skin('head'));
  };

  function head(g, a, hd, nk, s, f, skin) {
    const dir = f < 0 ? -1 : 1, sq = Math.max(0.25, Math.abs(f)), up = Math.atan2(hd[1] - nk[1], hd[0] - nk[0]) + Math.PI / 2, tilt = (a.nod || 0) * dir;
    g.save(); g.translate(hd[0], hd[1]); g.rotate(up + tilt - 0.12 * dir); g.scale(s * dir * sq, s);
    const skull = () => { g.beginPath(); g.moveTo(-7.4, -1); g.bezierCurveTo(-7.8, -9.8, 7.2, -10.4, 7.4, -2.6); g.lineTo(8.7, 1.2); g.lineTo(7.2, 2.2); g.bezierCurveTo(7.6, 5.4, 6.8, 8.6, 3.6, 8.9); g.bezierCurveTo(-0.6, 9, -3.6, 6.4, -4.6, 4.4); g.bezierCurveTo(-6.4, 3.4, -7.3, 1.4, -7.4, -1); g.closePath(); };
    skull(); g.lineJoin = 'round'; g.lineWidth = 4.2 / s; g.strokeStyle = INK; g.stroke(); g.fillStyle = css(skin); g.fill();
    g.fillStyle = css(mix(skin, PAPER, 0.2)); g.beginPath(); g.ellipse(-0.6, -3.6, 4.6, 3.6, -0.3, 0, 7); g.fill();
    const col = a.hairCol || '#0f0a0d', h = a.hair, ink = (w) => { g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = w; };
    // damage you can see
    const hurt = a.hurt.head;
    if (hurt > 30) { g.fillStyle = css([150, 20, 40], clamp((hurt - 20) / 90, 0, 0.75)); g.beginPath(); g.ellipse(5, 2.4, 2.6, 1.9, 0, 0, 7); g.fill(); }
    if (hurt > 58) { g.strokeStyle = '#a3121c'; g.lineCap = 'round'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(4.6, -3.6); g.quadraticCurveTo(3, 0, 3.8, hurt > 78 ? 7 : 3.4); g.stroke(); }
    // hair
    g.fillStyle = col;
    if (h === 'mohawk') { g.beginPath(); g.moveTo(-7, -5); g.bezierCurveTo(-7, -14, 5, -14.5, 6.6, -6.6); g.bezierCurveTo(3, -10, -3, -10, -7, -5); g.fill(); }
    else if (h !== 'bald') { g.beginPath(); g.moveTo(7.3, -3.6); g.bezierCurveTo(7.4, -11, -8.4, -11.6, -7.9, -0.6); g.bezierCurveTo(-7.6, 1.2, -6.6, 2.6, -5.6, 3.2); g.lineTo(-4.2, -0.8); g.bezierCurveTo(-3, -4.4, 2, -5.6, 7.3, -3.6); g.fill(); }
    if (h === 'beard') { g.beginPath(); g.moveTo(-3.4, 2); g.bezierCurveTo(0, 3.4, 4, 3, 7.4, 2.8); g.bezierCurveTo(8.6, 8.6, 6, 11, 2.8, 10.2); g.bezierCurveTo(-1, 9.6, -3.4, 6, -3.4, 2); g.fill(); }
    if (h === 'bun') { g.beginPath(); g.arc(-6, -8, 3.8, 0, 7); g.fill(); }
    // ear, brow, eye, mouth
    g.fillStyle = css(mix(skin, INKC, 0.2)); g.beginPath(); g.ellipse(-2.4, 0.8, 1.7, 2.4, 0.2, 0, 7); g.fill();
    const wince = a.wince > 0.05, out = a.asleep; ink(1.5);
    g.beginPath(); g.moveTo(2.7, wince || a.rocked ? -2.9 : -3.1); g.lineTo(6.6, wince ? -1.3 : a.rocked ? -3.7 : -2.1); g.stroke();
    if (out || wince) { ink(1.2); g.beginPath(); g.moveTo(3.6, -0.4); g.lineTo(6.2, 0.2); g.stroke(); } else { ink(a.rocked ? 1.1 : 1.9); g.beginPath(); g.moveTo(4.8, -0.4); g.lineTo((a.rocked ? 6.2 : 5.2), -0.2); g.stroke(); }
    if (wince || out || a.stam < 32) { g.fillStyle = '#5b1a20'; g.beginPath(); g.ellipse(5.6, 5.2, 1.9, wince ? 1.8 : 1.2, 0, 0, 7); g.fill(); g.fillStyle = css(PAPER); g.fillRect(4.2, 4.1, 2.9, 0.9); }
    else if (h !== 'beard') { ink(1.1); g.beginPath(); g.moveTo(4, 5.2); g.lineTo(6.6, 4.9); g.stroke(); }
    g.restore();
  }
  PMC.figureColours = { hex, mix, css };
})(typeof window !== 'undefined' ? window : globalThis);
