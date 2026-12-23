(() => {
  const KEY = "dailygames:v1";
  const DAY = 86400000;
  const $ = (id) => document.getElementById(id);

  const load = () => {
    const blank = () => ({ done: {}, skip: {}, hist: {}, perfect: [] });
    try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY))); }
    catch { return blank(); }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
  const state = load();
  // Eski kayıtlar: bugünkü "bitti"leri geçmişe taşı.
  for (const [id, day] of Object.entries(state.done)) {
    const h = (state.hist[id] ||= []);
    if (!h.includes(day)) h.push(day);
  }

  // Bir oyunun "bugünü" ve yenisine kalan süre: time.js
  const dayKey = (g) => Saat.dayKey(g.reset), msToReset = (g) => Saat.msToReset(g.reset);
  const clockAt = (g) => new Date(Date.now() + msToReset(g) + 500).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  // Seri: bugün (ya da henüz oynanmadıysa dün) geriye doğru kesintisiz gün sayısı.
  const prevDay = (key) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) - DAY).toISOString().slice(0, 10);
  const run = (days, today) => {
    const set = new Set(days);
    let d = set.has(today) ? today : prevDay(today), n = 0;
    while (set.has(d)) { n++; d = prevDay(d); }
    return n;
  };
  const prune = (days) => { const cut = new Date(Date.now() - 400 * DAY).toISOString().slice(0, 10); return days.filter((d) => d >= cut); };
  const localKey = () => dayKey({ reset: "local" });
  const fmtLeft = (ms) => {
    const m = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(m / 60), mm = m % 60;
    return h ? (mm ? `${h} sa ${mm} dk` : `${h} sa`) : `${mm} dk`;
  };


  const FLAME = '<svg class="flame" viewBox="0 0 14 17" aria-hidden="true"><path d="M7.6 0c.6 3-3.9 4.3-5.6 7.3C-.3 11.3 2 17 7 17s7.6-5 5.9-9.2c-.4 1.1-1 1.8-2 2.2C11.3 6 10.5 2.2 7.6 0z"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12.5l6 6L21 5.5"/></svg>';
  const TINT = { pear: "#F7D23B,#2B2203", blue: "#3E8BEA,#04182F", coral: "#F4524D,#3A0608", mint: "#6DBB63,#0E2A12" };
  const light = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const games = [...document.querySelectorAll("#games > li")].map((li, def) => {
    const a = li.querySelector("a"), d = li.dataset;
    const [c, i] = (d.color || TINT[d.tint] || TINT.pear).split(",");
    return { li, def, id: d.id, name: a.textContent.trim(), url: a.href, icon: d.icon, c, i, reset: d.reset || "local",
      trophy: d.trophy && { src: d.trophy, icon: d.trophyIcon, alt: d.trophyAlt || "", title: d.trophyTitle || "", note: d.trophyNote || "", date: d.trophyDate || "" } };
  });

  const isDone = (g) => state.done[g.id] === dayKey(g);
  const isSkipped = (g) => state.skip[g.id] === dayKey(g);
  const allDone = () => games.every(isDone);
  const streakOf = (g) => run(state.hist[g.id] || [], dayKey(g));
  const perfectRun = () => run(state.perfect, localKey());

  const icon = (g) => {
    const el = document.createElement("span");
    el.className = "icon"; el.setAttribute("aria-hidden", "true"); el.textContent = g.name[0];
    if (g.icon) {
      const img = new Image();
      img.alt = ""; img.onload = () => { el.textContent = ""; el.append(img); el.classList.add("icon--img"); };
      img.src = g.icon;
    }
    return el;
  };
  const make = (tag, cls, html) => { const el = document.createElement(tag); if (tag === "button") el.type = "button"; el.className = cls; if (html) el.innerHTML = html; return el; };

  // ───────── liste: her oyun hep aynı satırda durur ─────────
  const list = $("games"), bar = document.querySelector(".bar"), desk = $("desk"), stage = $("stage");
  let sorting = false, clock = 0;
  const opened = (g) => { g.opened = ++clock; setTimeout(render, 250); };
  for (const g of games) {
    const li = g.li;
    li.textContent = ""; li.className = "row";
    const dark = light(g.c) < light(g.i);
    for (const [k, v] of Object.entries({ c: g.c, i: g.i, k: dark ? g.c : g.i })) li.style.setProperty(`--${k}`, v);
    g.link = make("a", "row__main"); g.link.href = g.url; g.link.target = "_blank"; g.link.rel = "noopener";
    g.link.addEventListener("click", () => opened(g));
    const cell = make("span", "row__cell"); cell.append(icon(g));
    g.text = make("span", "row__text", '<span class="row__name"></span><span class="streak" hidden></span>');
    g.left = make("span", "row__left");
    g.text.firstChild.textContent = g.name;
    g.link.append(cell, g.text);
    g.tick = make("button", "tick", CHECK);
    g.tick.addEventListener("click", () => setDone(g, !isDone(g)));
    g.move = make("span", "move", '<button type="button" data-dir="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l8-8 8 8"/></svg></button><button type="button" data-dir="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8 8 8-8"/></svg></button><span class="grip" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h16M4 16h16"/></svg></span>');
    for (const b of g.move.querySelectorAll("button")) { b.setAttribute("aria-label", `${g.name}: ${b.dataset.dir < 0 ? "yukarı taşı" : "aşağı taşı"}`); b.addEventListener("click", () => shift(g, +b.dataset.dir, b)); }
    li.append(g.link, g.left, g.tick, g.move);
    if (g.trophy) {
      const t = make("button", "trophy", `<img src="${g.trophy.icon}" alt="" width="44" height="58">`);
      t.title = `${g.trophy.title}: ${g.trophy.note}`;
      t.setAttribute("aria-label", `${g.name} ödülü: ${t.title}. Ekran görüntüsünü aç`);
      t.addEventListener("click", () => openTrophy(g));
      g.left.before(t);
    }
    li.addEventListener("pointerdown", (e) => { if (sorting && !e.target.closest("button")) drag(g, e); });
  }

  const sortOrder = () => {
    const pos = new Map((state.order || []).map((id, i) => [id, i]));
    games.sort((a, b) => (pos.get(a.id) ?? 1e3 + a.def) - (pos.get(b.id) ?? 1e3 + b.def));
  };
  const placeAll = () => { for (const g of games) list.append(g.li); };
  // Sahnedeki oyun: en son açılan, yoksa ertelenmemiş ilk oyun.
  const current = () => {
    const open = games.filter((g) => !isDone(g)), live = open.filter((g) => g.opened).sort((a, b) => b.opened - a.opened)[0];
    return live || open.find((g) => !isSkipped(g)) || open[0];
  };

  const setDone = (g, value) => {
    const was = allDone(), fromStage = stage.contains(document.activeElement), day = dayKey(g), h = (state.hist[g.id] ||= []);
    if (value) { state.done[g.id] = day; if (!h.includes(day)) h.push(day); g.opened = 0; }
    else { delete state.done[g.id]; state.hist[g.id] = h.filter((d) => d !== day); }
    state.hist[g.id] = prune(state.hist[g.id]);
    // "Hepsi" günü yalnızca işareti sen kaldırınca geri alınır; bir oyunun gece yenilenmesi seriyi bozmaz.
    const today = localKey(), had = state.perfect.includes(today);
    if (allDone() && !had) state.perfect = prune([...state.perfect, today]);
    else if (was && !allDone()) state.perfect = state.perfect.filter((x) => x !== today);
    save(); render();
    if (fromStage) (current() ? $("play") : g.tick).focus({ preventScroll: true });
    if (!had && allDone()) celebrate();
  };
  $("play").addEventListener("click", () => { const g = current(); if (g) opened(g); });
  $("finish").addEventListener("click", () => setDone(current(), true));
  $("later").addEventListener("click", () => { const g = current(); g.opened = 0; state.skip[g.id] = dayKey(g); save(); render(); $("play").focus({ preventScroll: true }); });

  // ───────── sahne: tek büyük ad ─────────
  // Harf boyu, okunaklı kalsın diye harf genişliğinin üç katını geçmez.
  const word = $("stage-word"), holder = $("stage-name"); let shown = "", raf = 0;
  const draw = (k = 1) => {
    const W = holder.clientWidth, H = holder.clientHeight; if (W < 10 || H < 10 || !shown) return;
    const wide = Math.min(H, W / shown.length * 3), two = shown.length > 7 && H > 190 && /\S\s+\S|.{3}[a-z][A-Z]/.test(shown);
    const lines = two ? Harfler.split(shown) : [shown];
    const full = two ? Math.min(H, W / Math.max(...lines.map((l) => l.length)) * 2.2 * 2) : wide, h = Math.max(16, full * k), p = Harfler.word(lines, W, h);
    word.setAttribute("width", W); word.setAttribute("height", h);
    word.firstChild.setAttribute("d", p.s); word.firstChild.setAttribute("stroke-width", p.t); word.lastChild.setAttribute("d", p.f);
  };
  const show = (text, animate) => {
    shown = text; cancelAnimationFrame(raf);
    if (!animate || calm.matches || document.hidden) { draw(); return; }
    const t0 = performance.now(), step = (t) => { const k = Math.min(1, Math.max(0, t - t0) / 480); draw(0.12 + 0.88 * (1 - (1 - k) ** 4)); if (k < 1) raf = requestAnimationFrame(step); };
    draw(0.12); raf = requestAnimationFrame(step);
  };

  // Görev tamamlandı sesi. Son oyuna gelince önceden yüklenir.
  let sfx;
  const loadSfx = () => { if (!sfx) { sfx = new Audio("assets/sounds/mission-passed.mp3"); sfx.preload = "auto"; sfx.volume = 0.4; } return sfx; };
  const celebrate = () => {
    const a = loadSfx(); a.currentTime = 0; a.play().catch(() => {});
    document.querySelector(".passed")?.remove();
    const el = make("div", "passed", '<p class="passed__title">Görev tamamlandı!</p><div class="passed__rep" role="img" aria-label="+1 REP"></div>');
    el.setAttribute("role", "status"); document.body.append(el);
    const rep = el.lastChild, k = Harfler.word(rep.clientHeight > rep.clientWidth * 1.1 ? ["+1", "REP"] : ["+1 REP"], rep.clientWidth, rep.clientHeight);
    rep.innerHTML = `<svg aria-hidden="true"><path d="${k.s}" fill="none" stroke="currentColor" stroke-width="${k.t}"/><path d="${k.f}" fill="currentColor"/></svg>`;
    let out = false;
    const close = () => { if (out) return; out = true; removeEventListener("keydown", close); el.classList.add("is-out"); setTimeout(() => { el.remove(); if (!$("perfect").hidden) bump($("perfect")); }, 380); };
    el.addEventListener("click", () => { sfx.pause(); close(); });
    setTimeout(() => addEventListener("keydown", close), 400);
    setTimeout(close, 5500);
  };

  const openTrophy = (g) => {
    const t = g.trophy, img = zoom.querySelector("img"), when = zoom.querySelector("time");
    img.src = t.src; img.alt = t.alt;
    zoom.querySelector(".zoom__title").textContent = t.title;
    zoom.querySelector(".zoom__note").textContent = `${g.name} · ${t.note}`;
    when.dateTime = t.date;
    when.textContent = t.date ? new Date(t.date + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "";
    zoom.showModal();
  };
  zoom.addEventListener("click", () => zoom.close());


  // ───────── sıralama ─────────
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  // FLIP: konumları ölç, DOM’u değiştir, eski yerden yeni yere kaydır.
  const flip = (els, change) => {
    const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
    change();
    if (calm.matches) return;
    for (const el of els) {
      const a = before.get(el), b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 260, easing: EASE });
    }
  };
  const commit = () => { state.order = games.map((g) => g.id); save(); render(); };
  const shift = (g, dir, btn) => {
    const i = games.indexOf(g), j = i + dir;
    if (j < 0 || j >= games.length) return;
    flip(games.map((x) => x.li), () => { [games[i], games[j]] = [games[j], games[i]]; placeAll(); });
    commit(); btn.focus({ preventScroll: true });
  };
  // Sürükle: satır parmağı izler, diğerleri yer açmak için kayar; bırakınca yerine oturur.
  const drag = (g, e) => {
    if (e.button > 0) return;
    e.preventDefault();
    const from = games.indexOf(g);
    const rows = games.map((x) => x.li);
    const boxes = rows.map((li) => { const r = li.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; });
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].top - boxes[0].h : 0;
    const step = boxes[from].h + gap;
    const startY = e.clientY + scrollY;
    let lastY = e.clientY, to = from, dy = 0, raf = 0, active = true;

    document.body.classList.add("is-dragging-list");
    g.li.classList.add("is-dragging");
    for (const li of rows) if (li !== g.li) li.style.transition = `transform 220ms ${EASE}`;

    const update = () => {
      dy = lastY + scrollY - startY;
      const min = boxes[0].top - boxes[from].top, max = boxes[boxes.length - 1].top - boxes[from].top;
      dy = Math.max(min - step * 0.6, Math.min(max + step * 0.6, dy));
      g.li.style.transform = `translateY(${dy}px)`;
      const centre = boxes[from].top + boxes[from].h / 2 + dy;
      to = 0;
      boxes.forEach((b, i) => { if (i !== from && b.top + b.h / 2 < centre) to++; });
      rows.forEach((li, i) => {
        if (i === from) return;
        let off = 0;
        if (from < to && i > from && i <= to) off = -step;
        if (to < from && i >= to && i < from) off = step;
        li.style.transform = off ? `translateY(${off}px)` : "";
      });
    };
    // Kenara yaklaşınca sayfayı kaydır.
    const tick = () => {
      if (!active) return;
      const edge = 72, v = lastY < edge ? -(edge - lastY) / 4 : lastY > innerHeight - edge ? (lastY - innerHeight + edge) / 4 : 0;
      if (v) { scrollBy(0, v); update(); }
      raf = requestAnimationFrame(tick);
    };
    const onMove = (ev) => { lastY = ev.clientY; update(); };
    const onUp = () => {
      active = false;
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      const visualTop = g.li.getBoundingClientRect().top;
      for (const li of rows) { li.style.transition = ""; li.style.transform = ""; }
      games.splice(from, 1); games.splice(to, 0, g); placeAll();
      const land = visualTop - g.li.getBoundingClientRect().top;
      if (land && !calm.matches) g.li.animate([{ transform: `translateY(${land}px)` }, { transform: "none" }], { duration: 200, easing: EASE });
      g.li.classList.remove("is-dragging");
      document.body.classList.remove("is-dragging-list");
      if (to !== from) commit();
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    raf = requestAnimationFrame(tick);
  };
  const sortBtn = $("sort"), resetBtn = $("sort-reset");
  const setSorting = (on) => {
    sorting = on; bar.classList.toggle("is-sorting", on); list.classList.toggle("is-sorting", on);
    sortBtn.textContent = on ? "Tamam" : "Sırala"; sortBtn.setAttribute("aria-pressed", on); resetBtn.hidden = !on; render();
  };
  sortBtn.addEventListener("click", () => setSorting(!sorting));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && sorting) setSorting(false); });
  resetBtn.addEventListener("click", () => { delete state.order; flip(games.map((x) => x.li), () => { games.sort((a, b) => a.def - b.def); placeAll(); }); save(); render(); });

  // Seri: yalnızca değişince yeniden yazılır (yoksa alev her çizimde baştan başlar). Artınca alev parlar, sayı alttan gelir.
  const bump = (el) => { el.classList.remove("is-up"); void el.offsetWidth; el.classList.add("is-up"); };
  // on: bugünkü tamam. Değilse alev sönük (yalnızca çizgi) durur.
  const setStreak = (el, k, on, tail = "", owner = "") => {
    const old = +el.dataset.k || 0, same = el.dataset.owner === owner;
    el.hidden = k < 2; el.classList.toggle("is-off", !on);
    if (old === k && same) return;
    el.dataset.k = k; el.dataset.owner = owner; el.classList.remove("is-up");
    el.innerHTML = `${FLAME}<span class="num">${k}${tail}</span>`;
    if (last !== undefined && same && k > old && k > 1) bump(el);
  };
  addEventListener("animationend", (e) => { if (e.animationName === "flare") e.target.closest(".is-up")?.classList.remove("is-up"); });

  // ───────── çizim ─────────
  let last;
  const render = () => {
    const cur = current(), n = games.filter(isDone).length, all = n === games.length;
    list.classList.toggle("is-all", all);
    for (const g of games) {
      const d = isDone(g), left = fmtLeft(msToReset(g)), k = streakOf(g), [, st] = g.text.children, lf = g.left;
      g.li.classList.toggle("is-done", d); g.li.classList.toggle("is-current", g === cur);
      g.li.toggleAttribute("aria-current", g === cur);
      setStreak(st, k, d); st.title = d ? `${k} gündür üst üste` : `${k} günlük seri, bugün bitirirsen devam eder`;
      lf.textContent = d ? "" : isSkipped(g) && g !== cur ? "sonraya kaldı" : left;
      g.link.title = `Yenisi saat ${clockAt(g)} (${left} sonra)`;
      g.link.setAttribute("aria-label", `${g.name}${d ? ", bitti" : ""}, aç. Yenisi ${left} sonra${k > 1 ? `. ${k} günlük seri` : ""}`);
      g.tick.setAttribute("aria-pressed", d); g.tick.setAttribute("aria-label", d ? `${g.name}: bitti işaretini kaldır` : `${g.name}: bitti olarak işaretle`);
    }
    // Hepsinin bittiği günler (yerel takvim).
    const pr = perfectRun(), pEl = $("perfect");
    setStreak(pEl, pr, state.perfect.includes(localKey()), ' gün<span class="word"> hepsi</span>'); pEl.title = `Bütün oyunları bitirdiğin ${pr} günlük seri`;
    const now = new Date();
    $("today").innerHTML = `${now.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}<span class="day"> ${now.toLocaleDateString("tr-TR", { weekday: "long" })}</span>`;
    $("count-done").textContent = n; $("count-all").textContent = games.length; $("count").setAttribute("aria-label", `${games.length} oyundan ${n} tanesi bitti`);

    // Sahne
    stage.classList.toggle("is-end", !cur); $("stage-acts").hidden = !cur; $("stage-line").hidden = !!cur;
    document.querySelector(".stage__top").hidden = !cur;
    const id = cur ? cur.id : "bitti";
    if (cur) {
      stage.style.setProperty("--c", cur.c); stage.style.setProperty("--i", cur.i); stage.style.setProperty("--k", light(cur.c) < light(cur.i) ? cur.c : cur.i);
      $("stage-text").textContent = cur.name;
      if (id !== last) $("stage-icon").replaceChildren(icon(cur));
      $("stage-state").textContent = cur.opened ? "Oynuyorsun" : "Sıradaki";
      $("stage-left").textContent = `${fmtLeft(msToReset(cur))} kaldı`;
      const k = streakOf(cur), st = $("stage-streak"); setStreak(st, k, false, "", cur.id); st.title = `${k} günlük seri`;
      const play = $("play"); play.href = cur.url; play.textContent = cur.opened ? "Tekrar aç" : "Oyna"; play.setAttribute("aria-label", `${cur.name}: ${cur.opened ? "tekrar aç" : "oyna"}`);
      play.classList.toggle("act--main", !cur.opened); $("finish").classList.toggle("act--main", !!cur.opened);
      $("finish").setAttribute("aria-label", `${cur.name}: bitti`); $("later").setAttribute("aria-label", `${cur.name}: sonra oynarım`);
      $("later").hidden = games.length - n < 2;
    } else {
      stage.style.setProperty("--c", "#F7D23B"); stage.style.setProperty("--i", "#14161A");   // +1 REP ile aynı sarı
      $("stage-text").textContent = "Bitti";
      $("stage-line").textContent = `Hepsi tamam. İlk yeni bulmaca ${fmtLeft(games.reduce((a, g) => Math.min(a, msToReset(g)), Infinity))} sonra.`;
    }
    if (id !== last) { show(cur ? cur.name : "BİTTİ", last !== undefined); last = id; }
    if (games.length - n === 1) loadSfx();
  };

  // Tema düğmesi: sistemin tersine geçer; sisteme eşit olunca seçimi siler ve sistemi izlemeye döner.
  const sys = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const themeNow = () => root.dataset.theme || (sys.matches ? "dark" : "light");
  const themeBtn = $("theme");
  const syncTheme = () => themeBtn.setAttribute("aria-label", themeNow() === "dark" ? "Açık temaya geç" : "Koyu temaya geç");
  themeBtn.addEventListener("click", () => {
    const want = themeNow() === "dark" ? "light" : "dark";
    if (want === (sys.matches ? "dark" : "light")) { delete root.dataset.theme; try { localStorage.removeItem("dailygames:theme"); } catch {} }
    else { root.dataset.theme = want; try { localStorage.setItem("dailygames:theme", want); } catch {} }
    syncTheme();
  });
  sys.addEventListener("change", syncTheme);
  syncTheme();


  desk.style.setProperty("--n", games.length);
  for (const id of ["count", "theme", "sort", "stage"]) $(id).hidden = false;
  sortOrder(); placeAll(); render();
  new ResizeObserver(() => { cancelAnimationFrame(raf); draw(); }).observe(holder);
  setInterval(render, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
})();
