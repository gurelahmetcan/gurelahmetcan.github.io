// Uzayan harfler: her harf verilen kutuyu tam doldurur, çizgi kalınlığı sabit kalır. Hazır font değil, burada çiziliyor.
// Harfler.word(["WORDLE"], genişlik, yükseklik) -> { s: çizgi yolları, f: dolu yollar, t: çizgi kalınlığı }
(() => {
  const K = 0.5523, WEIGHT = 0.37, GAP = 0.13;
  const n2 = (v) => Math.round(v * 10) / 10;
  const xy = (x, y) => `${n2(x)} ${n2(y)}`;

  // Köşeleri yuvarlanan çizgi. Nokta: [x, y] yuvarlak, [x, y, 1] keskin.
  const line = (p, r, closed) => {
    const n = p.length; let d = "";
    p.forEach((c, i) => {
      const cmd = i ? "L" : "M";
      if (c[2] || (!closed && (i === 0 || i === n - 1))) { d += cmd + xy(c[0], c[1]); return; }
      const ai = (i - 1 + n) % n, bi = (i + 1) % n, a = p[ai], b = p[bi];
      const la = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, lb = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
      const free = (j) => p[j][2] || (!closed && (j === 0 || j === n - 1));
      const q = Math.min(r, free(ai) ? la : la / 2, free(bi) ? lb : lb / 2);
      const sx = c[0] + (a[0] - c[0]) / la * q, sy = c[1] + (a[1] - c[1]) / la * q;
      const ex = c[0] + (b[0] - c[0]) / lb * q, ey = c[1] + (b[1] - c[1]) / lb * q;
      d += cmd + xy(sx, sy) + "C" + xy(sx + (c[0] - sx) * K, sy + (c[1] - sy) * K) + " " + xy(ex + (c[0] - ex) * K, ey + (c[1] - ey) * K) + " " + xy(ex, ey);
    });
    return d + (closed ? "Z" : "");
  };
  const poly = (...p) => "M" + p.map((c) => xy(c[0], c[1])).join("L") + "Z";
  // yatay kesilen eğik kol: (x0,y0) üst sol köşe, (x1,y1) alt sol köşe
  const arm = (x0, y0, x1, y1, t) => poly([x0, y0], [x0 + t, y0], [x1 + t, y1], [x1, y1]);

  // Her çizim: (w, h, t) -> [çizgiler, dolular]
  const box = (w, h, t) => {
    const o = t / 2, L = o, R = w - o, T = o, B = h - o, M = h / 2, C = w / 2;
    return { L, R, T, B, M, C, r: Math.max(0, Math.min((R - L) / 2, (M - T) / 2)) };
  };
  const G = {
    A: (w, h, t) => { const { L, R, T, r } = box(w, h, t), y = h * 0.62; return [[line([[L, h], [L, T], [R, T], [R, h]], r), line([[L, y], [R, y]], 0)]]; },
    B: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t); return [[line([[L, 0], [L, h]], 0), line([[0, T], [R, T], [R, M], [L, M]], r), line([[L, M], [R, M], [R, B], [0, B]], r)]]; },
    C: (w, h, t) => { const { L, R, T, B, r } = box(w, h, t), a = Math.max(T + r, h * 0.3); return [[line([[R, a], [R, T], [L, T], [L, B], [R, B], [R, h - a]], r)]]; },
    D: (w, h, t) => { const { L, R, T, B, r } = box(w, h, t); return [[line([[L, 0], [L, h]], 0), line([[0, T], [R, T], [R, B], [0, B]], r)]]; },
    E: (w, h, t) => { const { L, T, B, M } = box(w, h, t); return [[line([[w, T], [L, T, 1], [L, B, 1], [w, B]], 0), line([[L, M], [w * 0.93, M]], 0)]]; },
    F: (w, h, t) => { const { L, T } = box(w, h, t); return [[line([[w, T], [L, T, 1], [L, h]], 0), line([[L, h * 0.52], [w * 0.92, h * 0.52]], 0)]]; },
    G: (w, h, t) => { const { L, R, T, B, M, C, r } = box(w, h, t), a = Math.max(T + r, h * 0.28); return [[line([[R, a], [R, T], [L, T], [L, B], [R, B], [R, M + t * 0.2, 1], [C - t * 0.1, M + t * 0.2]], r)]]; },
    H: (w, h, t) => { const { L, R, M } = box(w, h, t); return [[line([[L, 0], [L, h]], 0), line([[R, 0], [R, h]], 0), line([[L, M], [R, M]], 0)]]; },
    I: (w, h, t) => [[line([[w / 2, 0], [w / 2, h]], 0)]],
    "İ": (w, h, t) => [[line([[w / 2, 0], [w / 2, t]], 0), line([[w / 2, t * 1.35], [w / 2, h]], 0)]],
    J: (w, h, t) => { const { L, R, B, r } = box(w, h, t); return [[line([[R, 0], [R, B], [L, B], [L, Math.min(B - r, h * 0.7)]], r)]]; },
    K: (w, h, t) => { const { L, M } = box(w, h, t), a = t * 1.08, k = h * 0.09; return [[line([[L, 0], [L, h]], 0)], [arm(w - a, 0, t * 0.55, M + k, a), arm(t * 0.55, M - k, w - a, h, a)]]; },
    L: (w, h, t) => { const { L, B } = box(w, h, t); return [[line([[L, 0], [L, B, 1], [w, B]], 0)]]; },
    M: (w, h, t) => { const { L, R, T, C } = box(w, h, t); return [[line([[L, h], [L, T, 1], [R, T], [R, h]], (C - L) * 0.9), line([[C, T], [C, h]], 0)]]; },
    N: (w, h, t) => { const { L, R } = box(w, h, t), a = t * 1.12; return [[line([[L, 0], [L, h]], 0), line([[R, 0], [R, h]], 0)], [arm(0, 0, w - a, h, a)]]; },
    O: (w, h, t) => { const { L, R, T, B, r } = box(w, h, t); return [[line([[L, T], [R, T], [R, B], [L, B]], r, true)]]; },
    P: (w, h, t) => { const { L, R, T, r } = box(w, h, t), y = h * 0.57; return [[line([[L, 0], [L, h]], 0), line([[0, T], [R, T], [R, y], [L, y]], r)]]; },
    Q: (w, h, t) => { const { L, R, T, B, C, r } = box(w, h, t); return [[line([[L, T], [R, T], [R, B], [L, B]], r, true)], [arm(C - t * 0.2, h - t * 1.9, w - t * 0.95, h, t * 0.95)]]; },
    R: (w, h, t) => { const { L, R, T, C, r } = box(w, h, t), y = h * 0.54; return [[line([[L, 0], [L, h]], 0), line([[0, T], [R, T], [R, y], [L, y]], r), line([[C - t * 0.2, y], [R, y], [R, h]], r)]]; },
    S: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t), a = Math.max(T + r, h * 0.27); return [[line([[R, a], [R, T], [L, T], [L, M], [R, M], [R, B], [L, B], [L, h - a]], r)]]; },
    T: (w, h, t) => { const { T, C } = box(w, h, t); return [[line([[0, T], [w, T]], 0), line([[C, T], [C, h]], 0)]]; },
    U: (w, h, t) => { const { L, R, B, r } = box(w, h, t); return [[line([[L, 0], [L, B], [R, B], [R, 0]], r)]]; },
    V: (w, h, t) => { const a = t * 1.05, m = (w - a) / 2; return [[], [arm(0, 0, m, h, a), arm(w - a, 0, m, h, a)]]; },
    W: (w, h, t) => { const { L, R, B, C } = box(w, h, t); return [[line([[L, 0], [L, B, 1], [R, B], [R, 0]], (C - L) * 0.9), line([[C, B], [C, 0]], 0)]]; },
    X: (w, h, t) => { const a = t * 1.12; return [[], [arm(0, 0, w - a, h, a), arm(w - a, 0, 0, h, a)]]; },
    Y: (w, h, t) => { const { L, R, C, r } = box(w, h, t), y = h * 0.52; return [[line([[L, 0], [L, y], [R, y], [R, 0]], r), line([[C, y], [C, h]], 0)]]; },
    Z: (w, h, t) => { const { T, B } = box(w, h, t), a = t * 1.15; return [[line([[0, T], [w, T]], 0), line([[0, B], [w, B]], 0)], [arm(w - a, t * 0.5, 0, h - t * 0.5, a)]]; },
    0: (w, h, t) => G.O(w, h, t),
    1: (w, h, t) => { const x = w - t / 2; return [[line([[x, 0], [x, h]], 0), line([[0, t / 2], [x, t / 2]], 0)]]; },
    2: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t), a = Math.max(T + r, h * 0.27); return [[line([[L, a], [L, T], [R, T], [R, M], [L, M], [L, B, 1], [w, B]], r)]]; },
    3: (w, h, t) => { const { R, T, B, M, r } = box(w, h, t); return [[line([[0, T], [R, T], [R, M], [w * 0.2, M]], r), line([[w * 0.2, M], [R, M], [R, B], [0, B]], r)]]; },
    4: (w, h, t) => { const { L, R } = box(w, h, t), y = h * 0.62; return [[line([[L, 0], [L, y, 1], [w, y]], 0), line([[R, 0], [R, h]], 0)]]; },
    5: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t); return [[line([[w, T], [L, T, 1], [L, M, 1], [R, M], [R, B], [0, B]], r)]]; },
    6: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t); return [[line([[R, Math.max(T + r, h * 0.27)], [R, T], [L, T], [L, B], [R, B], [R, M], [L, M]], r)]]; },
    7: (w, h, t) => { const { R, T } = box(w, h, t); return [[line([[0, T], [R, T, 1], [R, h]], 0)]]; },
    8: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t); return [[line([[L, T], [R, T], [R, M], [L, M]], r, true), line([[L, M], [R, M], [R, B], [L, B]], r, true)]]; },
    9: (w, h, t) => { const { L, R, T, B, M, r } = box(w, h, t); return [[line([[R, M], [L, M], [L, T], [R, T], [R, B], [L, B], [L, Math.min(B - r, h * 0.73)]], r)]]; },
    "+": (w, h) => { const m = h / 2; return [[line([[0, m], [w, m]], 0), line([[w / 2, m - w / 2], [w / 2, m + w / 2]], 0)]]; },
    " ": () => [[]],
  };
  const WIDE = { M: 1.42, W: 1.42, E: 0.92, F: 0.9, L: 0.88, 1: 0.72, " ": 0.45 };
  const THIN = new Set(["I", "İ"]);
  const clean = (s) => [...s.toUpperCase()].map((c) => (G[c] ? c : c.normalize("NFD")[0])).filter((c) => G[c]);

  const word = (lines, W, H) => {
    const gapY = lines.length > 1 ? Math.max(4, H * 0.05) : 0, hh = (H - gapY * (lines.length - 1)) / lines.length;
    const rows = lines.map(clean).filter((r) => r.length);
    // Kalınlık bütün satırlarda aynı: en dar satıra göre
    const sums = rows.map((r) => ({ k: r.reduce((a, c) => a + (THIN.has(c) ? 0 : WIDE[c] || 1), 0), i: r.filter((c) => THIN.has(c)).length, g: r.length - 1 }));
    const t = Math.min(hh * 0.19, ...sums.map((m) => WEIGHT * W / (m.k + WEIGHT * m.i + GAP * m.g)));
    const gap = t * GAP / WEIGHT, s = [], f = [];
    rows.forEach((r, j) => {
      const m = sums[j], u = m.k ? (W - t * m.i - gap * m.g) / m.k : 0; let x = 0;
      for (const c of r) {
        const w = THIN.has(c) ? t : u * (WIDE[c] || 1), [st, fl = []] = G[c](w, hh, t), move = (d) => shift(d, x, j * (hh + gapY));
        s.push(...st.map(move)); f.push(...fl.map(move)); x += w + gap;
      }
    });
    return { s: s.join(""), f: f.join(""), t };
  };
  const shift = (d, dx, dy) => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, (v) => n2(+v + (i++ % 2 ? dy : dx))); };

  // Uzun ad dar kutuda ikiye bölünür: önce boşluk ya da büyük harften, yoksa ortadan.
  const split = (name) => {
    const m = name.match(/^(\S+)\s+(.+)$/) || name.match(/^(.{3,}[a-z])([A-Z].*)$/);
    const h = Math.ceil(name.length / 2);
    return m ? [m[1], m[2]] : [name.slice(0, h), name.slice(h)];
  };
  window.Harfler = { word, split };
})();
