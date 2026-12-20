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

  // Bir oyunun "bugünü": kendi sıfırlanma saat dilimindeki tarih.
  const tzOpt = (tz) => (tz && tz !== "local" ? { timeZone: tz } : {});
  const dayKey = (g, now = new Date()) =>
    new Intl.DateTimeFormat("en-CA", { ...tzOpt(g.reset), year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const msToReset = (g, now = new Date()) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", { ...tzOpt(g.reset), hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" })
        .formatToParts(now).map((x) => [x.type, +x.value])
    );
    return DAY - ((p.hour * 60 + p.minute) * 60 + p.second) * 1000;
  };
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
  const flame = '<span class="fire" aria-hidden="true">🔥</span>';
  const badge = (k, live, big) => `<span class="streak${live ? " streak--live" : ""}${big ? " streak--big" : ""}" title="${k} günlük seri">${flame}<span class="num">${k}</span></span>`;
  const fmtLeft = (ms) => {
    const m = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(m / 60), mm = m % 60;
    return h ? (mm ? `${h} sa ${mm} dk` : `${h} sa`) : `${mm} dk`;
  };

  const games = [...document.querySelectorAll("#games > li")].map((li, def) => {
    const a = li.querySelector("a");
    return { li, def, id: li.dataset.id, name: a.textContent.trim(), url: a.href, icon: li.dataset.icon, tint: li.dataset.tint || "pear", reset: li.dataset.reset || "local" };
  });

  const isDone = (g) => state.done[g.id] === dayKey(g);
  const isSkipped = (g) => state.skip[g.id] === dayKey(g);

  const icon = (g, cls) => {
    const el = document.createElement("span");
    el.className = `icon ${cls || ""}`;
    el.dataset.tint = g.tint;
    el.setAttribute("aria-hidden", "true");
    el.textContent = g.name[0];
    if (g.icon) {
      const img = new Image();
      img.alt = ""; img.decoding = "async";
      img.onload = () => el.classList.add("icon--img");
      img.onerror = () => img.remove();
      img.src = g.icon;
      el.append(img);
    }
    return el;
  };

  const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // Listeyi kartona çevir.
  for (const g of games) {
    g.li.textContent = "";
    g.li.className = "game";
    const play = document.createElement("a");
    play.className = "game__main";
    play.href = g.url; play.target = "_blank"; play.rel = "noopener";
    play.append(icon(g));
    const txt = document.createElement("span");
    txt.className = "game__text";
    txt.innerHTML = `<span class="game__row"><span class="game__name"></span><span class="streak" hidden></span></span><span class="game__meta"></span>`;
    txt.querySelector(".game__name").textContent = g.name;
    g.streak = txt.querySelector(".streak");
    play.append(txt);
    const tog = document.createElement("button");
    tog.type = "button"; tog.className = "tick";
    tog.innerHTML = check;
    tog.addEventListener("click", () => toggle(g));
    const move = document.createElement("span");
    move.className = "move";
    move.innerHTML = `<button type="button" class="move__btn" data-dir="-1" aria-label="${g.name}: yukarı taşı"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button><button type="button" class="move__btn" data-dir="1" aria-label="${g.name}: aşağı taşı"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><span class="move__grip" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg></span>`;
    move.querySelectorAll(".move__btn").forEach((b) => b.addEventListener("click", () => shift(g, +b.dataset.dir, b.dataset.dir)));
    move.querySelector(".move__grip").addEventListener("pointerdown", (e) => drag(g, e));
    const extra = [];
    if (g.li.dataset.trophy) {
      const t = document.createElement("button");
      t.type = "button"; t.className = "trophy";
      const d = g.li.dataset;
      Object.assign(t.dataset, { src: d.trophy, alt: d.trophyAlt || "", title: d.trophyTitle || "", note: `${g.name} · ${d.trophyNote || ""}`, date: d.trophyDate || "" });
      t.title = `${d.trophyTitle || ""}: ${d.trophyNote || ""}`;
      t.setAttribute("aria-label", `${g.name} ödülü: ${t.title}. Ekran görüntüsünü aç`);
      t.innerHTML = `<img src="${g.li.dataset.trophyIcon}" alt="" width="44" height="58">`;
      extra.push(t);
    }
    g.li.append(play, ...extra, tog, move);
    g.meta = txt.lastChild; g.tog = tog;
    play.addEventListener("click", () => { g.opened = true; render(); });
  }

  // Görev tamamlandı sesi. Son oyuna gelince önceden yüklenir.
  let sfx;
  const loadSfx = () => { if (!sfx) { sfx = new Audio("assets/sounds/mission-passed.mp3"); sfx.preload = "auto"; sfx.volume = 0.4; } return sfx; };
  const fanfare = () => { const a = loadSfx(); a.currentTime = 0; a.play().catch(() => {}); };

  // Hepsi bitince: görev tamamlandı, +1 REP.
  const celebrate = () => {
    fanfare();
    document.querySelector(".passed")?.remove();
    const el = document.createElement("div");
    el.className = "passed";
    el.setAttribute("role", "status");
    el.innerHTML = `<p class="passed__title">Görev tamamlandı!</p><p class="passed__rep">+1 REP</p>`;
    const close = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 400); };
    el.addEventListener("click", () => { sfx?.pause(); close(); });
    document.body.append(el);
    setTimeout(close, 5500);
  };
  const allDone = () => games.every(isDone);

  const toggle = (g, value = !isDone(g)) => {
    const was = allDone();
    const day = dayKey(g), h = (state.hist[g.id] ||= []);
    if (value) { state.done[g.id] = day; if (!h.includes(day)) h.push(day); }
    else { delete state.done[g.id]; state.hist[g.id] = h.filter((d) => d !== day); }
    state.hist[g.id] = prune(state.hist[g.id]);
    save(); render(g.id);
    if (!was && allDone()) celebrate();
  };

  const strip = $("strip-tiles");
  for (const g of games) {
    const t = document.createElement("a");
    t.className = "tile"; t.href = g.url; t.target = "_blank"; t.rel = "noopener";
    t.setAttribute("aria-label", g.name);
    t.append(icon(g, "icon--tile"));
    t.insertAdjacentHTML("beforeend", `<span class="tile__check">${check}</span>`);
    t.addEventListener("click", () => { g.opened = true; render(); });
    g.tile = t;
    strip.append(t);
  }

  // Sıralama: her ziyaretçinin kendi tarayıcısında. Listeye sonradan eklenen oyunlar sona gelir.
  const list = $("games");
  const sortOrder = () => {
    const pos = new Map((state.order || []).map((id, i) => [id, i]));
    games.sort((a, b) => (pos.get(a.id) ?? 1e3 + a.def) - (pos.get(b.id) ?? 1e3 + b.def));
  };
  const placeAll = () => { for (const g of games) { list.append(g.li); strip.append(g.tile); } };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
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

  const shift = (g, dir, focusDir) => {
    const i = games.indexOf(g), j = i + dir;
    if (j < 0 || j >= games.length) return;
    flip([...games.map((x) => x.li), ...games.map((x) => x.tile)], () => {
      [games[i], games[j]] = [games[j], games[i]];
      placeAll();
    });
    commit();
    g.li.querySelector(`.move__btn[data-dir="${focusDir}"]`).focus();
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
      flip(games.map((x) => x.tile), () => {
        games.splice(from, 1);
        games.splice(to, 0, g);
        placeAll();
      });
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
  sortBtn.addEventListener("click", () => {
    const on = !list.classList.contains("is-sorting");
    list.classList.toggle("is-sorting", on);
    sortBtn.textContent = on ? "Tamam" : "Sırala";
    sortBtn.setAttribute("aria-pressed", on);
    resetBtn.hidden = !on;
  });
  resetBtn.addEventListener("click", () => {
    delete state.order;
    flip([...games.map((x) => x.li), ...games.map((x) => x.tile)], () => {
      games.sort((a, b) => a.def - b.def);
      placeAll();
    });
    save(); render();
  });
  sortOrder();
  placeAll();

  const next = $("next");

  const renderNext = () => {
    const open = games.filter((g) => !isDone(g));
    const cur = open.find((g) => !isSkipped(g)) || open[0];
    next.textContent = "";
    next.className = "next sheet";
    if (!cur) {
      const soon = games.reduce((a, g) => Math.min(a, msToReset(g)), Infinity);
      next.classList.add("next--done");
      next.innerHTML = `<div class="next__body"><p class="next__label">Bugünlük bu kadar</p>
        <h2 class="next__name">Hepsi bitti.</h2>
        <p class="next__meta">İlk yeni bulmaca <mark>${fmtLeft(soon)}</mark> sonra.</p>
        </div>`;
      if (perfectRun() > 1) next.querySelector(".next__name").insertAdjacentHTML("beforeend", " " + badge(perfectRun(), true, true));
      return;
    }
    const big = icon(cur, "icon--big");
    const body = document.createElement("div");
    body.className = "next__body";
    body.innerHTML = `<p class="next__label">${cur.opened ? "Oynuyorsun" : "Sıradaki"}</p><h2 class="next__name"></h2>
      <p class="next__meta">Bu bulmaca <span class="num"></span> sonra yenileniyor.</p><div class="next__actions"></div>`;

    body.querySelector("h2").textContent = cur.name;
    const cs = run(state.hist[cur.id] || [], dayKey(cur));
    if (cs > 1) body.querySelector("h2").insertAdjacentHTML("beforeend", " " + badge(cs, false, true));
    body.querySelector(".next__meta .num").textContent = fmtLeft(msToReset(cur));
    const acts = body.querySelector(".next__actions");

    const play = document.createElement("a");
    play.className = "btn" + (cur.opened ? "" : " btn--primary");
    play.href = cur.url; play.target = "_blank"; play.rel = "noopener";
    play.textContent = cur.opened ? "Tekrar aç" : "Oyna";
    play.addEventListener("click", () => { cur.opened = true; render(); });

    const done = document.createElement("button");
    done.type = "button";
    done.className = "btn" + (cur.opened ? " btn--primary" : "");
    done.textContent = "Bitti";
    done.addEventListener("click", () => toggle(cur, true));
    acts.append(play, done);

    if (open.length > 1) {
      const skip = document.createElement("button");
      skip.type = "button"; skip.className = "link";
      skip.textContent = "Sonra oynarım";
      skip.addEventListener("click", () => { state.skip[cur.id] = dayKey(cur); save(); render(); });
      acts.append(skip);
    }
    next.append(big, body);
  };

  const perfectRun = () => run(state.perfect, localKey());
  const render = (poppedId) => {
    let n = 0;
    for (const g of games) {
      const d = isDone(g);
      if (d) n++;
      g.li.classList.toggle("is-done", d);
      g.tile.classList.toggle("is-done", d);
      g.tile.classList.toggle("is-pop", d && g.id === poppedId);
      g.tog.setAttribute("aria-pressed", d);
      g.tog.setAttribute("aria-label", d ? `${g.name}: bitti işaretini kaldır` : `${g.name}: bitti olarak işaretle`);
      g.meta.textContent = `Yenisi ${fmtLeft(msToReset(g))} sonra`;
      const k = run(state.hist[g.id] || [], dayKey(g));
      g.streak.hidden = k < 2;
      g.streak.classList.toggle("streak--live", d);
      g.streak.innerHTML = `${flame}<span class="num">${k}</span>`;
      g.streak.title = d ? `${k} gündür üst üste` : `${k} günlük seri, bugün bitirirsen devam eder`;
      g.streak.setAttribute("aria-label", g.streak.title);
    }
    // Hepsinin bittiği günler (yerel takvim).
    const today = localKey(), all = n === games.length, had = state.perfect.includes(today);
    if (all !== had) {
      state.perfect = all ? prune([...state.perfect, today]) : state.perfect.filter((x) => x !== today);
      save();
    }
    const pr = perfectRun(), pEl = $("perfect");
    pEl.hidden = pr < 2;
    pEl.innerHTML = `${flame}<span><span class="num">${pr}</span> gün hepsi</span>`;
    pEl.classList.toggle("is-live", all);
    $("today").textContent = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    $("count-done").textContent = n;
    $("count-all").textContent = games.length;
    renderNext();
    const open = games.filter((g) => !isDone(g));
    if (open.length === 1) loadSfx();
    const cur = open.find((g) => !isSkipped(g)) || open[0];
    for (const g of games) g.tile.classList.toggle("is-current", g === cur);
  };

  // Tema düğmesi: sistemin tersine geçer; sisteme eşit olunca seçimi siler ve sistemi izlemeye döner.
  const sys = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const current = () => root.dataset.theme || (sys.matches ? "dark" : "light");
  const themeBtn = $("theme");
  const syncTheme = () => themeBtn.setAttribute("aria-label", current() === "dark" ? "Açık temaya geç" : "Koyu temaya geç");
  themeBtn.addEventListener("click", () => {
    const want = current() === "dark" ? "light" : "dark";
    if (want === (sys.matches ? "dark" : "light")) { delete root.dataset.theme; try { localStorage.removeItem("dailygames:theme"); } catch {} }
    else { root.dataset.theme = want; try { localStorage.setItem("dailygames:theme", want); } catch {} }
    syncTheme();
  });
  sys.addEventListener("change", syncTheme);
  syncTheme();

  strip.style.setProperty("--n", games.length);
  for (const id of ["count", "strip", "next", "theme", "sort"]) $(id).hidden = false;
  document.body.classList.add("js");
  render();

  // Sıfırlanmaları yakalamak için her yarım dakikada bir ve sekmeye dönünce yeniden çiz.
  setInterval(() => render(), 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
})();

// Ödül penceresi: satırdaki karidese dokununca ekran görüntüsü büyür, her yere dokununca kapanır.
(() => {
  const zoom = document.getElementById("zoom");
  if (!zoom) return;
  const img = zoom.querySelector("img");
  zoom.addEventListener("click", () => zoom.close());
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".trophy");
    if (!t) return;
    img.src = t.dataset.src; img.alt = t.dataset.alt || "";
    zoom.querySelector(".zoom__title").textContent = t.dataset.title;
    zoom.querySelector(".zoom__note").textContent = t.dataset.note;
    const when = zoom.querySelector(".zoom__date"), iso = t.dataset.date;
    when.dateTime = iso;
    when.textContent = iso ? new Date(iso + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "";
    if (typeof zoom.showModal === "function") zoom.showModal(); else window.open(t.dataset.src, "_blank");
  });
})();
