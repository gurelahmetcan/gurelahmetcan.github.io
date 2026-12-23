// Saat: her oyunun "bugünü" ve yenisine kalan süre. Hepsi oyuncunun kendi saatine çevrilir.
// data-reset biçimleri:
//   "local"                    oyuncunun kendi gece yarısı
//   "UTC", "America/New_York"  o dilimin gece yarısı
//   "America/New_York 20:00"   o dilimde gece yarısı yerine 20:00
//   "Etc/GMT-2|Etc/GMT+6"      oyuncuya en yakın dilim (LoLdle: Avrupa UTC+2, Amerika UTC-6)
const Saat = (() => {
  const HOUR = 3600000, DAY = 24 * HOUR, cache = new Map();
  const parts = (tz, t) => {
    let f = cache.get(tz || "");
    if (!f) cache.set(tz || "", f = new Intl.DateTimeFormat("en-GB", { ...(tz ? { timeZone: tz } : {}), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }));
    return Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]));
  };
  const clock = (p) => ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000;
  const offset = (tz, t) => { const p = parts(tz, t); return Date.UTC(p.year, p.month - 1, p.day) + clock(p) - Math.floor(t / 1000) * 1000; };
  const rule = (reset, t) => {
    if (!reset || reset === "local") return { tz: "", shift: 0 };
    const [zones, at] = reset.split(" ");
    const tz = zones.split("|").reduce((a, b) => (Math.abs(offset(a, t) - offset("", t)) < Math.abs(offset(b, t) - offset("", t)) ? a : b));
    const [h, m] = (at || "24:00").split(":").map(Number);
    return { tz, shift: DAY - (h * 60 + m) * 60000 };
  };
  const key = (tz, t) => { const p = parts(tz, t); return `${p.year}-${p.month}-${p.day}`; };
  const dayKey = (reset, now = Date.now()) => { const r = rule(reset, +now); return key(r.tz, +now + r.shift); };
  const msToReset = (reset, now = Date.now()) => {
    const { tz, shift } = rule(reset, +now), t = +now + shift, today = key(tz, t);
    let end = t - (t % 1000) + DAY - clock(parts(tz, t));
    // Yaz/kış saati günü 23 ya da 25 saattir: gerçek gün dönümüne kaydır.
    const c = clock(parts(tz, end));
    if (key(tz, end) === today) end += DAY - c;
    else if (c && key(tz, end - c) !== today) end -= c;
    return end - t;
  };
  return { dayKey, msToReset };
})();
if (typeof module !== "undefined") module.exports = Saat;
