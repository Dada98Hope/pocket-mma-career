/* Draws one body from its joints: muscle under skin, fight gloves, shorts, feet, and a face that reacts.
   Flat colour with one light from the upper left, so it still reads as a poster. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  const { clamp } = PMC, INK = '#1b1418', PAPER = [251, 246, 234], INKC = [27, 20, 24], RED = [196, 38, 44], SHADE = [74, 18, 30], LIGHT = [255, 238, 212];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c, a) => `rgba(${c.map(Math.round).join(',')},${a === undefined ? 1 : a})`;
  const at = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];

  /* Muscle by muscle: how far the skin is from the bone. [how far down the bone, towards the front, towards the back] */
  const FORM = {
    thigh: [[-0.14, 3.6, 5], [0.04, 7.6, 8.6], [0.28, 8.7, 8.4], [0.52, 8, 7], [0.74, 6.5, 5.5], [0.9, 5.7, 4.7], [1.02, 5, 4.2], [1.1, 3, 2.6]],
    shin: [[-0.1, 3, 2.6], [0, 4.8, 4], [0.12, 4.5, 5], [0.28, 3.9, 6.5], [0.44, 3.6, 6.2], [0.62, 3.1, 4.3], [0.8, 2.6, 2.9], [0.96, 2.6, 2.7], [1.06, 1.8, 2]],
    upper: [[-0.3, 2.4, 2.6], [-0.14, 5.4, 5.4], [0.08, 6.5, 6.4], [0.28, 5.7, 5.8], [0.46, 5.1, 5.1], [0.66, 4.8, 4.5], [0.86, 3.7, 3.7], [1, 3.3, 3.6], [1.1, 1.9, 2.3]],
    fore: [[-0.12, 2, 2.6], [0, 3.6, 3.7], [0.16, 4.7, 4.1], [0.34, 4.6, 4], [0.56, 3.6, 3.3], [0.78, 2.7, 2.6], [0.94, 2.4, 2.4], [1.02, 1.6, 1.6]],
    cloth: [[-0.16, 4.6, 6], [0.02, 8.4, 9.2], [0.3, 9.5, 9.3], [0.62, 9.6, 8.8]],
    sleeve: [[-0.3, 2.8, 3], [-0.12, 6.2, 6.2], [0.12, 7, 7], [0.55, 6.6, 6.4]],
    trouser: [[-0.14, 4.6, 6], [0.05, 8.4, 9], [0.5, 8, 7.6], [1, 6, 5.6], [1.1, 4, 4]],
    leg: [[-0.08, 4, 4], [0.1, 5.8, 5.8], [0.5, 5.2, 5.8], [1.02, 4.8, 5.2]],
  };

  /* A closed soft outline through a list of points. */
  function soft(P) { const p = new Path2D(), n = P.length, m = (i) => at(P[i % n], P[(i + 1) % n], 0.5); p.moveTo(...m(n - 1)); for (let i = 0; i < n; i++) p.quadraticCurveTo(...P[i], ...m(i)); p.closePath(); return p; }
  /* Soft down both sides, cut straight at the end: cloth. */
  function cut(F, B) { const p = new Path2D(), run = (L) => { for (let i = 1; i < L.length - 1; i++) { const e = i === L.length - 2 ? L[i + 1] : at(L[i], L[i + 1], 0.5); p.quadraticCurveTo(...L[i], ...e); } }; p.moveTo(...F[0]); run(F); const R = B.slice().reverse(); p.lineTo(...at(R[0], F[F.length - 1], 0.5)); p.lineTo(...R[0]); run(R); p.closePath(); return p; }

  /* layer: 'far', 'core' or 'near'. The stage decides the order, so two bodies can wrap around each other. */
  PMC.drawFigure = function (g, a, map, s, layer) {
    const K = a.sk, dir = a.fc < 0 ? -1 : 1, q = map, base = hex(a.tone), H = Math.max(1.1, 0.62 * s), ref = a.referee, W = (a.mass || 1) * s, tired = clamp((70 - a.stam) / 70, 0, 1);
    const skin = (part, far) => mix(mix(base, RED, clamp(a.hurt[part] / 100, 0, 1) * (part === 'head' ? 0.26 : 0.36)), INKC, far ? 0.24 : 0), dim = (c, far) => (far ? mix(c, INKC, 0.28) : c);
    const shorts = hex(a.shorts), glove = hex(a.i ? '#2246c9' : '#e23a34'), shirt = [50, 44, 52], trim = mix(glove, PAPER, 0.1);
    const parts = [], after = [], put = (path, col, o) => parts.push({ path, col, ...o });
    /* Frame of a bone on screen: along it, and towards the front of the body. */
    const frame = (A, B) => { const P = q(A), Q = q(B), x = Q[0] - P[0], y = Q[1] - P[1], l = Math.hypot(x, y) || 1, u = [x / l, y / l], n = [u[1] * dir, -u[0] * dir]; return { u, n, l, P, Q, at: (t, o) => [P[0] + x * t + n[0] * o, P[1] + y * t + n[1] * o] }; };
    const sides = (f, form, k) => [form.map(([t, o]) => f.at(t, o * k)), form.map(([t, , o]) => f.at(t, -o * k))];
    const bone = (A, B, form, col, k, o) => { const f = frame(A, B), [F, R] = sides(f, form, (k || 1) * W); put(o && o.cut ? cut(F, R) : soft(F.concat(R.reverse())), col, o); return f; };
    /* A line on the skin: where one muscle ends and the next begins. */
    const line = (pts, w, al, col) => after.push(() => { g.strokeStyle = css(col || SHADE, al); g.lineWidth = w * s; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 2) g.lineTo(...pts[1]); else for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], ...(i === pts.length - 2 ? pts[i + 1] : at(pts[i], pts[i + 1], 0.5))); g.stroke(); });
    const blob = (pts, col, al) => after.push(() => { g.fillStyle = css(col, al); g.fill(soft(pts)); });
    const paint = () => {
      g.lineJoin = 'round'; g.lineWidth = H * 2; for (const p of parts) { g.strokeStyle = g.fillStyle = p.ink || INK; g.stroke(p.path); if (!p.ink) g.fill(p.path); }
      for (const p of parts) {
        if (p.flat || (p.depth || 9) < 1 || PMC.simpleBodies) { g.fillStyle = css(p.col); g.fill(p.path); continue; } // too small to shade
        // shadow first, then the lit part of the same shape pushed towards the light
        const d = (p.depth || 1.9) * s; g.save(); g.clip(p.path); g.fillStyle = css(mix(p.col, SHADE, p.cloth ? 0.26 : 0.34)); g.fill(p.path); g.translate(-d * 0.8, -d * 0.62); g.fillStyle = css(p.col); g.fill(p.path);
        if (!p.cloth && layer !== 'far' && d > 1.6 * s) { g.translate(-d * 1.9, -d * 1.5); g.fillStyle = css(LIGHT, 0.13 + tired * 0.14); g.fill(p.path); } g.restore();
      }
      after.forEach((f) => f()); parts.length = after.length = 0;
    };

    const foot = (kn, an, to, far) => {
      const A = q(an), T = q(to), Kn = q(kn), x = T[0] - A[0], y = T[1] - A[1], l = Math.hypot(x, y) || 1, u = [x / l, y / l]; let m = [-u[1], u[0]]; if (m[0] * (Kn[0] - A[0]) + m[1] * (Kn[1] - A[1]) > 0) m = [-m[0], -m[1]];
      // toes stay flat on the mat when the heel comes up
      const an0 = Math.atan2(u[1], u[0] * dir), w = clamp((to[1] + 6) / 4, 0, 1) * clamp((an0 - 0.1) / 0.3, 0, 1) * clamp((2.4 - an0) / 0.5, 0, 1), an1 = an0 - Math.min(an0, 1.15) * w, v = [Math.cos(an1) * dir, Math.sin(an1)], mv = [m[0] * Math.cos((an1 - an0) * dir) - m[1] * Math.sin((an1 - an0) * dir), m[0] * Math.sin((an1 - an0) * dir) + m[1] * Math.cos((an1 - an0) * dir)], Bl = 6;
      const P = (i, j) => { const o = Math.min(i, Bl), e = i - o, M = e > 0 ? mv : m; return [A[0] + (u[0] * o + v[0] * e + M[0] * j) * s, A[1] + (u[1] * o + v[1] * e + M[1] * j) * s]; }, c = ref ? dim([30, 26, 32], far) : skin('legs', far);
      put(soft([P(-2.6, -2.8), P(-4.1, 0.2), P(-3.6, 2.5), P(-0.6, 2.5), P(2.4, 1.7), P(5.8, 2.4), P(9.4, 2.4), P(10, 0.7), P(7.6, -0.7), P(4, -2), P(1.8, -3.8)]), c, { depth: 1.1, cloth: ref });
      if (!ref) { line([P(8.3, 0.3), P(8, 1.9)], 0.45, 0.45); line([P(7.1, -0.1), P(6.9, 0.9)], 0.4, 0.3); line([P(-0.9, -0.4), P(-0.1, 0.3)], 0.8, 0.28); }
    };
    const leg = (hip, kn, an, to, far) => {
      if (ref) { const c = dim([44, 40, 48], far); foot(kn, an, to, far); bone(kn, an, FORM.leg, c, 0.95, { cloth: true }); bone(hip, kn, FORM.trouser, c, 0.95, { cloth: true }); return; }
      const c = skin('legs', far), n = far ? 0.95 : 1; foot(kn, an, to, far);
      const sh = bone(kn, an, FORM.shin, c, n), th = bone(hip, kn, FORM.thigh, c, n), w = W * n;
      line([sh.at(0.14, -2.4 * w), sh.at(0.34, -3.4 * w), sh.at(0.55, -2 * w)], 0.7, 0.3); line([sh.at(0.16, 2 * w), sh.at(0.5, 1.7 * w), sh.at(0.84, 1 * w)], 0.55, 0.2); // calf, shin bone
      line([th.at(0.84, 4.4 * w), th.at(0.97, 1.6 * w), th.at(1.05, 3.4 * w)], 0.7, 0.32); line([th.at(0.66, 1.4 * w), th.at(0.8, 3 * w), th.at(0.9, 1.4 * w)], 0.6, 0.24); // kneecap, the teardrop above it
      const cl = dim(shorts, far); bone(hip, kn, FORM.cloth, cl, n, { cut: true, cloth: true, depth: 2.4 });
      if (!far) { put(soft([[-6.8, -5.4], [6.8, -5.4], [8.6, 1], [5, 7.6], [-5.6, 7.6], [-8.8, 1]].map(([x, y]) => { const f = belt; return f.at0(x, y); })), cl, { cloth: true, depth: 2.4 }); }
      const pn = dim(a.i ? mix(shorts, PAPER, 0.82) : glove, far), o = (far ? 0 : -1.6 + K.tw * 1.4) * w; // side panel and slit
      after.push(() => { g.fillStyle = css(pn, 0.92); g.beginPath(); [th.at(0.1, o + 1 * w), th.at(0.605, o + 1.9 * w), th.at(0.605, o - 1.9 * w), th.at(0.1, o - 1 * w)].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.fill(); });
      line([th.at(0.5, o - 2.2 * w), th.at(0.62, o - 2.6 * w)], 0.7, 0.75, INKC); line([th.at(0.08, 6.6 * w), th.at(0.2, 3.4 * w), th.at(0.24, 1.6 * w)], 0.7, 0.3, INKC); line([th.at(0.02, 4.6 * w), th.at(0.1, 2.4 * w), th.at(0.12, 1 * w)], 0.6, 0.22, INKC); line([th.at(0.4, -6.4 * w), th.at(0.5, -5 * w), th.at(0.6, -5.4 * w)], 0.6, 0.22, INKC);
    };
    /* Pelvis frame, square to the lower back. */
    const belt = (() => { const A = q(K.hp), B = q(K.back), x = A[0] - B[0], y = A[1] - B[1], l = Math.hypot(x, y) || 1, u = [x / l, y / l], n = [u[1] * dir, -u[0] * dir]; return { at0: (o, d) => [A[0] + (n[0] * o + u[0] * d) * W, A[1] + (n[1] * o + u[1] * d) * W] }; })();
    const band = () => { const B = belt.at0, p = new Path2D(); p.moveTo(...B(-7.7, -6.7)); p.quadraticCurveTo(...B(0, -5.2), ...B(7.7, -6.9)); p.lineTo(...B(8, -4)); p.quadraticCurveTo(...B(0, -2.2), ...B(-8.1, -3.8)); p.closePath(); g.lineWidth = H * 1.3; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(p); g.fillStyle = css(trim); g.fill(p); g.fillStyle = css(PAPER, 0.9); const c = 1.6 + K.tw * 3; g.beginPath(); [B(c - 1.7, -5.3), B(c + 1.7, -5.4), B(c + 1.7, -3.6), B(c - 1.7, -3.5)].forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v))); g.fill(); };

    /* An open-finger fight glove: padding over the knuckles, bare fingers and thumb. */
    const hand = (f, far) => {
      const u = f.u, n = f.n, Q = f.Q, k = s * (far ? 0.95 : 1), P = (i, j) => [Q[0] + (u[0] * i + n[0] * j) * k, Q[1] + (u[1] * i + n[1] * j) * k], c = skin('body', far), G = dim(glove, far);
      if (ref) { put(soft([P(-1.6, 2), P(2.4, 2.7), P(5, 1.8), P(6.4, 0), P(4.6, -2), P(1, -2.4), P(-1.6, -1.8)]), dim([70, 110, 150], far), { depth: 0.8 }); return; }
      if (a.open) {
        [[7.8, 1.9], [8.6, 0.2], [7.9, -1.5]].forEach(([x, y]) => put(soft([P(2, y + 1), P(5, y * 1.05 + 1), P(x, y + 0.3), P(x, y - 0.8), P(5, y * 1.05 - 1), P(2, y - 1)]), c, { depth: 0.6 }));
        put(soft([P(-0.6, 1.8), P(1.6, 3.4), P(4.2, 5), P(5, 4.2), P(3.2, 2.2), P(1, 0.8)]), c, { depth: 0.6 });
        put(soft([P(-3.6, 2.4), P(-0.6, 3.2), P(3, 3.3), P(4.6, 2.2), P(4.6, -2.2), P(3, -3), P(-0.6, -2.9), P(-3.6, -2.4)]), G, { depth: 1.2 });
      } else {
        put(soft([P(-0.4, -1), P(0.4, -3.8), P(2.8, -4.4), P(5.4, -3.9), P(6.2, -1.4), P(5.6, 1), P(2, 1.2)]), c, { depth: 0.9 }); // curled fingers
        put(soft([P(-3.8, 2.4), P(-1, 3.7), P(2.4, 4.3), P(5.4, 3.7), P(6.6, 1.6), P(6.2, -0.7), P(3.4, -1.1), P(0.2, -1.7), P(-3.8, -2.5)]), G, { depth: 1.5 });
        line([P(5.4, -0.9), P(5.2, -3.4)], 0.45, 0.5); line([P(3.8, -1.2), P(3.6, -3.9)], 0.45, 0.45); line([P(2.2, -1.4), P(2.1, -3.8)], 0.45, 0.4);
        after.push(() => { const t = soft([P(-0.8, -0.2), P(1.4, 0.7), P(3.6, -0.3), P(4.2, -1.6), P(2.8, -2), P(0.8, -1.6)]); g.lineWidth = H; g.strokeStyle = css(INKC, 0.8); g.stroke(t); g.fillStyle = css(mix(c, LIGHT, 0.08)); g.fill(t); }); // thumb
      }
      line([P(1.9, 3.5), P(2.6, 1.6), P(2.6, 0.2)], 0.5, 0.45, INKC); line([P(-0.2, 2.9), P(1.6, 3.3), P(3.6, 2.9)], 0.7, 0.35, LIGHT);
    };
    const arm = (sh, el, ha, far) => {
      const c = skin('body', far), n = far ? 0.95 : 1, w = W * n, fo = bone(el, ha, FORM.fore, ref ? dim(hex(a.tone), far) : c, n), fade = (() => { const A = q(sh), B = q(el), gr = g.createLinearGradient(at(A, B, -0.32)[0], at(A, B, -0.32)[1], at(A, B, 0.42)[0], at(A, B, 0.42)[1]); gr.addColorStop(0, css(INKC, 0)); gr.addColorStop(0.35, css(INKC, 0.12)); gr.addColorStop(1, css(INKC, 1)); return gr; })(), up = bone(sh, el, FORM.upper, ref ? dim(hex(a.tone), far) : c, n, far || ref ? undefined : { ink: fade });
      if (ref) { bone(sh, el, FORM.sleeve, dim(shirt, far), n, { cut: true, cloth: true }); hand(fo, far); return; }
      line([up.at(0.02, -4.4 * w), up.at(0.3, -2.4 * w), up.at(0.42, 0.4 * w), up.at(0.3, 3.4 * w)], 0.75, 0.34); // shoulder cap
      line([up.at(0.48, -0.6 * w), up.at(0.68, -0.4 * w), up.at(0.88, 0.8 * w)], 0.7, 0.3); line([fo.at(0.04, 1.2 * w), fo.at(0.3, 0.6 * w), fo.at(0.6, 0.8 * w)], 0.6, 0.25); // biceps over triceps, forearm
      blob([up.at(0.5, 3.4 * w), up.at(0.62, 3.6 * w), up.at(0.76, 2.4 * w), up.at(0.62, 1.4 * w)], LIGHT, 0.16);
      if (a.tat && !far) { // some men are inked
        if (a.tat !== 2) { blob([up.at(0.1, 4.6 * w), up.at(0.36, 4.4 * w), up.at(0.5, 0), up.at(0.34, -4.4 * w), up.at(0.08, -4.8 * w), up.at(0.2, 0)], [28, 36, 58], 0.5); line([up.at(0.6, 3.8 * w), up.at(0.68, 0), up.at(0.6, -4 * w)], 1.5, 0.5, [28, 36, 58]); }
        if (a.tat > 1) { line([fo.at(0.2, 3.4 * w), fo.at(0.32, 0), fo.at(0.2, -3 * w)], 1.6, 0.5, [28, 36, 58]); line([fo.at(0.36, 3.2 * w), fo.at(0.48, 0), fo.at(0.36, -2.8 * w)], 1, 0.5, [28, 36, 58]); }
      }
      hand(fo, far);
      const cuff = sides(fo, [[0.72, 3.5, 3.4], [0.8, 3.4, 3.3], [0.9, 3.2, 3.1], [1, 3.2, 3]], w); put(cut(...cuff), dim(glove, far), { depth: 1.2 }); // wrist strap
      after.push(() => { g.fillStyle = css(dim(PAPER, far), 0.92); g.beginPath(); [fo.at(0.77, 3.3 * w), fo.at(0.86, 3.1 * w), fo.at(0.86, -3 * w), fo.at(0.77, -3.2 * w)].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.fill(); });
    };

    if (layer === 'far') { arm(K.ls, K.le, K.lh, true); paint(); leg(K.lp, K.lk, K.lf, K.lt, true); paint(); return; }
    if (layer === 'near') { leg(K.rp, K.rk, K.rf, K.rt, false); paint(); if (!ref) band(); arm(K.rs, K.re, K.rh, false); paint(); return; }

    // trunk: one shape round a spine that can bend. Hips, waist, ribs, chest, shoulders.
    const body = ref ? shirt : skin('body'), hp = q(K.hp), bk = q(K.back), nk = q(K.nk), open = clamp(-K.tw, -1, 1), wide = 1 - Math.abs(K.tw) * 0.05;
    const spine = (t) => { const c = [2 * bk[0] - (hp[0] + nk[0]) / 2, 2 * bk[1] - (hp[1] + nk[1]) / 2], i = 1 - t, p = [i * i * hp[0] + 2 * i * t * c[0] + t * t * nk[0], i * i * hp[1] + 2 * i * t * c[1] + t * t * nk[1]], d = [2 * i * (c[0] - hp[0]) + 2 * t * (nk[0] - c[0]), 2 * i * (c[1] - hp[1]) + 2 * t * (nk[1] - c[1])], l = Math.hypot(...d) || 1; return { p, n: [(-d[1] / l) * dir, (d[0] / l) * dir] }; };
    const T = (t, o) => { const { p, n } = spine(t); return [p[0] + n[0] * o * W, p[1] + n[1] * o * W]; };
    const TR = [[-0.2, 5, 5.6], [-0.04, 8.2, 8.8], [0.14, 7.6, 8.2], [0.32, 7, 7.2], [0.48, 7.6, 7.9], [0.64, 9, 9.4], [0.8, 9.7, 10.2], [0.92, 8, 9.2], [1.02, 4.6, 6]], tr = ref ? 1.04 : 1;
    const NK = frame(K.nk, K.hd); put(soft([NK.at(-0.34, 6.4 * W), NK.at(0.02, 4.4 * W), NK.at(0.5, 3.7 * W), NK.at(0.9, 3.6 * W), NK.at(0.9, -3.9 * W), NK.at(0.45, -4.4 * W), NK.at(0.02, -5.8 * W), NK.at(-0.34, -8.4 * W)]), skin('head'));
    const S1 = q(K.ls), S2 = q(K.rs), cap = (P, r) => { const c = []; for (let i = 0; i < 8; i++) c.push([P[0] + Math.cos((i / 8) * 6.283) * r * W, P[1] + Math.sin((i / 8) * 6.283) * r * W]); return soft(c); };
    put(cap(S1, 6.6), body, { cloth: ref }); put(cap(S2, 6.6), body, { cloth: ref });
    put(soft(TR.map(([t, o]) => T(t, o * wide * tr)).concat(TR.map(([t, , o]) => T(t, -o * wide * tr)).reverse())), body, { depth: 2.4, cloth: ref });
    if (ref) { line([T(0.98, 2), T(0.8, 4), T(0.55, 4.4)], 0.6, 0.4, PAPER); put(soft([[-6.8, -5], [6.8, -5], [8.6, 1], [5, 7], [-5.6, 7], [-8.8, 1]].map(([x, y]) => belt.at0(x, y))), [44, 40, 48], { cloth: true }); paint(); head(g, a, q(K.hd), nk, s, a.fc, hex(a.tone)); return; }
    /* The middle of the chest slides across the body as he turns. */
    const mid = clamp(3.4 - open * 4.2, -1.5, 8.4), show = clamp((8.2 - mid) / 2.4, 0, 1), rear = clamp((K.tw - 0.35) / 0.5, 0, 1);
    line([NK.at(0.8, -1.4 * W), NK.at(0.3, 0.6 * W), NK.at(-0.05, 2.6 * W)], 0.7, 0.3); // the cord of the neck
    if (show) {
      const m = mid, al = 0.36 * show;
      line([T(0.86, m - 7.6), T(0.7, m - 7.4), T(0.615, m - 4), T(0.65, m - 0.3)], 0.85, al); line([T(0.65, m + 0.1), T(0.625, m + 2.4), T(0.68, m + 4.6)], 0.85, al); line([T(0.9, m), T(0.65, m)], 0.6, al * 0.8); // chest
      blob([T(0.84, m - 6), T(0.84, m - 1.4), T(0.71, m - 1.2), T(0.69, m - 5)], LIGHT, 0.13 * show);
      line([T(0.62, m), T(0.4, m + 0.3), T(0.17, m)], 0.7, al); [0.52, 0.41, 0.3].forEach((t, i) => { line([T(t + 0.012, m - 3.3 + i * 0.2), T(t - 0.008, m - 1.6), T(t, m - 0.2)], 0.6, al * 0.8); line([T(t, m + 0.2), T(t - 0.008, m + 1.6), T(t + 0.01, m + 2.8)], 0.6, al * 0.7); }); // stomach
      line([T(0.58, m - 4), T(0.4, m - 4), T(0.2, m - 3)], 0.6, al * 0.7); line([T(0.27, m - 7), T(0.18, m - 4.8), T(0.12, m - 3)], 0.8, al * 0.9); // the V above the belt
      [0.6, 0.54, 0.48].forEach((t, i) => line([T(t + 0.03, m - 8.4 + i * 0.4), T(t, m - 6.6), T(t - 0.012, m - 5)], 0.6, al * 0.7)); // ribs
      after.push(() => { g.fillStyle = css(mix(body, SHADE, 0.45), show); const p = T(0.695, m - 5.2); g.beginPath(); g.ellipse(p[0], p[1], 0.75 * s, 0.6 * s, 0, 0, 7); g.fill(); });
    }
    if (rear) { line([T(0.9, -1), T(0.72, 0.6), T(0.6, -1.6)], 0.8, 0.32 * rear); line([T(0.62, 2), T(0.42, -1), T(0.24, -4.4)], 0.8, 0.28 * rear); line([T(0.86, -6), T(0.5, -5), T(0.16, -4.8)], 0.7, 0.25 * rear); } // shoulder blade and lat
    if (a.tat === 3 && show > 0.4) blob([T(0.85, mid - 6.4), T(0.86, mid - 2), T(0.76, mid - 1.4), T(0.7, mid - 4), T(0.74, mid - 6.8)], [28, 36, 58], 0.42);
    if (a.hurt.body > 35) blob([T(0.52, -4), T(0.5, 1), T(0.36, 1.6), T(0.34, -3)], [140, 24, 48], clamp((a.hurt.body - 25) / 160, 0, 0.42));
    if (tired > 0.15) [[0.78, -4], [0.6, 4], [0.44, -5], [0.7, 6], [0.34, 2], [0.86, 2]].forEach(([t, o], i) => after.push(() => { const p = T(t, o); g.fillStyle = css(LIGHT, tired * 0.75); g.beginPath(); g.ellipse(p[0], p[1], 0.38 * s, (0.7 + (i % 3) * 0.25) * s, 0, 0, 7); g.fill(); })); // sweat
    put(soft([[-6.8, -5], [6.8, -5], [8.4, 1], [5, 7], [-5.6, 7], [-8.6, 1]].map(([x, y]) => belt.at0(x, y))), shorts, { cloth: true, depth: 2.4 });
    paint(); band();
    head(g, a, q(K.hd), nk, s, a.fc, skin('head'));
  };

  // ---------------------------------------------------------------- the head, facing right, about 19 tall before scaling
  const SKULL = new Path2D('M-5.4 5.6C-7.4 3.2-8.3-.4-7.9-3.6C-7.3-8.2-3.4-10.2.4-10.1C4.2-10 6.7-7.8 7-4.8C7.1-3.8 7.5-3.4 7.3-2.6C7.1-2 7-1.6 7.3-.9L9 1.7C9.3 2.4 8.8 2.8 7.9 2.9C7.7 3.2 7.8 3.5 8.2 3.9C8.4 4.3 8.1 4.6 7.7 4.7C8.2 5 8.2 5.6 7.7 5.9C7.3 6.2 7.3 6.5 7.6 7.1C7.9 8.3 7.1 9.4 5.4 9.6C3.6 9.7 1.4 8.8-.6 7.5C-1.8 7.4-3.6 7.2-5.4 5.6Z');
  const HAIR = {
    short: new Path2D('M7-4.9C6.9-8.9 3.6-11.3-.2-11.2C-4.8-11.1-8.6-8.4-8.8-3.6C-8.8-2-8.5-.6-7.9.6C-6.9-.2-5.4-1.2-4.6-2.6C-3.8-2.4-3.2-3-3-4.4C-.6-5.8 3.8-6.4 7-4.9Z'),
    crop: new Path2D('M6.8-5.4C6-8.6 3.4-10.4.2-10.3C-4.4-10.2-8-8-8.1-3.6C-8.1-2-7.9-.8-7.4.4C-6.4-.4-5.2-1.4-4.5-2.7C-3.7-2.6-3.1-3.1-2.9-4.4C-.6-5.7 3.8-6.5 6.8-5.4Z'),
    mohawk: new Path2D('M6.8-6.2C6.6-11 2.8-13.4-1.2-13.1C-5.6-12.8-9-9.6-8.9-4.6C-7.6-7-5-9-1.4-9.2C2-9.4 4.8-8.4 6.8-6.2Z'),
    beard: new Path2D('M-3.3 2.6C-2.6 3.8-1.4 4.2-.2 3.7C1.6 3.1 3.4 4.4 4.6 3.6C5.6 2.9 6.8 2.9 7.8 3.2L7.7 4.2C7 4.1 6.2 4.4 5.9 4.9C6.4 5.5 7.2 5.7 7.8 5.9C8.8 7.6 8.6 10.4 6.4 11.1C3.8 11.8.6 10.2-1.4 8.2C-2.9 6.7-3.6 4.6-3.3 2.6Z'),
  };
  function head(g, a, hd, nk, s, f, skin) {
    const dir = f < 0 ? -1 : 1, sq = Math.max(0.3, Math.abs(f)), k = s * 0.86, up = Math.atan2(hd[1] - nk[1], hd[0] - nk[0]) + Math.PI / 2, tilt = (a.nod || 0) * dir, col = a.hairCol || '#0f0a0d', hc = hex(col), h = a.hair, H = Math.max(1.1, 0.62 * s);
    const hurt = a.hurt.head, wince = a.wince > 0.05, out = a.asleep, blow = wince || out || a.stam < 32;
    const el = (x, y, rx, ry, r) => { g.beginPath(); g.ellipse(x, y, rx, ry, r || 0, 0, 7); }, pen = (c, w, al) => { g.strokeStyle = typeof c === 'string' ? c : css(c, al); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; }, curve = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 4) g.lineTo(p[2], p[3]); else g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
    g.save(); g.translate(hd[0], hd[1]); g.rotate(up + tilt - 0.12 * dir); g.scale(k * dir * sq, k);
    if (h === 'bun') { g.fillStyle = INK; el(-7, -8.6, 3.6 + H / k, 3.3 + H / k); g.fill(); g.fillStyle = col; el(-7, -8.6, 3.6, 3.3); g.fill(); pen(mix(hc, PAPER, 0.25), 0.5, 1); curve(-8.8, -9.4, -7, -10.6, -5.4, -9.2); }
    pen(INK, (H * 2) / k); g.stroke(SKULL); if (h === 'beard') g.stroke(HAIR.beard); if (h === 'mohawk') g.stroke(HAIR.mohawk); if (h === 'short' || h === 'bun' || h === 'beard') g.stroke(HAIR.crop);
    // planes of the face
    g.save(); g.clip(SKULL); g.fillStyle = css(skin); g.fill(SKULL); g.fillStyle = css(SHADE, 0.24);
    g.beginPath(); if (dir > 0) { g.moveTo(9, 12); g.lineTo(9, 5.8); g.quadraticCurveTo(4.6, 7.4, 1.6, 5.4); g.quadraticCurveTo(-1.6, 5.6, -3.2, 3); g.lineTo(-9, 2); g.lineTo(-9, 12); } else { g.moveTo(-9, -12); g.quadraticCurveTo(-4.4, -6, -4.8, 0); g.quadraticCurveTo(-3.4, 4.6, 1.8, 6); g.quadraticCurveTo(4.6, 7.4, 9, 6.6); g.lineTo(9, 12); g.lineTo(-12, 12); } g.fill();
    g.fillStyle = css(SHADE, 0.2); g.beginPath(); g.moveTo(1.2, 2); g.quadraticCurveTo(3.6, 3, 4.4, 5.8); g.quadraticCurveTo(1.6, 5.4, -0.6, 3); g.fill(); el(5.4, -1.2, 2.5, 1.5, 0.1); g.fill(); // hollow of the cheek, eye socket
    g.fillStyle = css(LIGHT, 0.2); el(4.4, 1.3, 2, 0.95, -0.35); g.fill(); el(3.4, -6.4, 3.4, 1.8, 0.2); g.fill(); el(7.7, 0.9, 0.55, 1.2, -0.5); g.fill();
    if (h !== 'beard') { g.fillStyle = css(hc, h === 'bald' ? 0.2 : 0.13); g.fill(HAIR.beard); }
    if (h === 'bald' || h === 'mohawk') { g.fillStyle = css(hc, h === 'bald' ? 0.12 : 0.3); g.fill(HAIR.crop); }
    // damage you can see
    if (hurt > 22) { g.fillStyle = css([128, 18, 52], clamp((hurt - 14) / 110, 0, 0.6)); el(5.2, 0.5, 2.5, 1.6, -0.2); g.fill(); el(2.2, 3.4, 2.2, 1.4, 0.3); g.fill(); }
    g.restore();
    // hair
    g.fillStyle = col; if (h === 'short' || h === 'bun' || h === 'beard') { g.fill(HAIR.crop); pen(mix(hc, PAPER, 0.24), 0.55, 0.9); curve(-4.4, -8.6, -0.6, -10, 3.4, -8.4); curve(-6.2, -5.8, -4.4, -7.6, -1.6, -7.9); if (h === 'bun') curve(-6, -7.4, -1, -8.8, 4.6, -6.6); }
    if (h === 'mohawk') { g.fill(HAIR.mohawk); pen(mix(hc, PAPER, 0.24), 0.55, 0.9); curve(-5.4, -10, -1.6, -12, 2.8, -10.8); }
    if (h === 'beard') { g.fill(HAIR.beard); pen(mix(hc, PAPER, 0.22), 0.45, 0.8); curve(0, 6, 1.6, 8, 3.6, 9); curve(3, 6.2, 4, 8, 5.6, 8.8); }
    // ear
    g.fillStyle = css(mix(skin, SHADE, 0.12)); el(-3, 0.4, 1.55, 2.5, 0.18); g.fill(); pen(INKC, 0.55, 0.75); g.stroke(); pen(SHADE, 0.6, 0.55); curve(-3.4, -1, -2, 0.2, -3.2, 1.7);
    // eye and brow
    const br = wince ? [2.8, -3.1, 5, -2.6, 7.2, -1.5] : a.rocked ? [2.9, -3.3, 5, -4.1, 7.1, -3.5] : [2.8, -3.2, 5, -3.6, 7.2, -2.3]; pen(h === 'bald' ? mix(hc, INKC, 0.4) : hc, 1.05, 1); curve(...br);
    if (out || wince) { pen(INKC, 0.7, 1); curve(3.9, -0.8, 5.2, -0.1, 6.6, -0.7); pen(SHADE, 0.45, 0.6); curve(3.2, -1.4, 3, -0.6, 3.3, 0.1); }
    else { const o = a.rocked ? 0.6 : 0.95, puff = hurt > 60 ? 0.55 : 1; g.fillStyle = css([250, 244, 236]); g.beginPath(); g.moveTo(3.8, -0.7); g.quadraticCurveTo(5.2, -0.9 - o * 1.4 * puff, 6.8, -0.9); g.quadraticCurveTo(5.4, 0.5 * puff, 3.8, -0.7); g.fill(); g.fillStyle = INK; el(a.rocked ? 5.4 : 5.9, -0.85, 0.68, 0.8 * puff); g.fill(); pen(INKC, 0.62, 1); curve(3.7, -0.8, 5.2, -1.1 - o * 1.2 * puff, 6.9, -1); }
    // nose and mouth
    pen(SHADE, 0.55, 0.6); curve(6.7, 2, 7, 2.9, 8, 2.8); if (h !== 'beard') curve(5.6, 2.4, 5.4, 3.4, 5.9, 4.1);
    if (blow) { g.fillStyle = '#4a1218'; g.beginPath(); g.moveTo(4.9, 4.7); g.quadraticCurveTo(6.4, 3.8, 7.8, 4.4); g.lineTo(7.7, wince ? 6.4 : 5.7); g.quadraticCurveTo(6, wince ? 6.8 : 6, 4.9, 4.7); g.fill(); g.fillStyle = css(PAPER); g.beginPath(); g.moveTo(5.6, 4.5); g.quadraticCurveTo(6.6, 4, 7.7, 4.4); g.lineTo(7.7, 5.1); g.quadraticCurveTo(6.6, 4.8, 5.6, 5); g.fill(); }
    else { pen(h === 'beard' ? [70, 24, 26] : SHADE, 0.75, 0.85); curve(4.9, 4.9, 6.4, 4.5, 7.7, 4.7); if (h !== 'beard') { pen(mix(skin, [150, 50, 50], 0.45), 0.7, 0.8); curve(6.3, 5.5, 7, 5.7, 7.6, 5.4); } }
    if (hurt > 45) { pen('#a3121c', 0.75); curve(4.2, -3.6, 5.2, -3.2, 5.8, -3.4); if (hurt > 58) { pen('#a3121c', 0.7); curve(4.4, -3.2, 2.7, -1.4, 2.9, 0.6); pen('#a3121c', 0.95); curve(2.9, 0.6, 3.3, 2, 2.9, hurt > 78 ? 6.6 : 3.4); } if (hurt > 68) curve(7.8, 3, 7.6, 3.6, 8, 4.3); }
    g.restore();
  }
  PMC.figureColours = { hex, mix, css };
})(typeof window !== 'undefined' ? window : globalThis);
