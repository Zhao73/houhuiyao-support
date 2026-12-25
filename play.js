// The line on the hill: type a payment, a receipt comes out, Duey eats it. A small cousin of the reader in the app.
const W = JSON.parse(document.getElementById("words").textContent), $ = (s) => document.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The English page is read in London and Sydney too, the German one in Zürich.
const coins = { "en-GB": "GBP", "en-AU": "AUD", "en-NZ": "NZD", "en-CA": "CAD", "en-SG": "SGD", "en-IE": "EUR", "de-CH": "CHF", "fr-CH": "CHF", "fr-CA": "CAD" };
const reader = (navigator.languages || []).find((l) => l.startsWith(W.locale.slice(0, 3)));
if (coins[reader]) { W.locale = reader; W.currency = coins[reader]; }

// ---------- Duey. Every clip begins and ends on a shared pose, so the next one can simply take over.
const duey = $(".duey"), clips = {};
const kind = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iP(hone|ad|od)/.test(navigator.userAgent) ? "mov" : "webm";
function clip(name) {
  if (clips[name]) return clips[name];
  const v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, preload: "auto", src: `${W.root}media/${name}.${kind}` });
  v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.disablePictureInPicture = true;
  duey.append(v);
  return (clips[name] = v);
}
let now = null, turn = 0;
/** Plays a clip once and resolves when it is over; loops keep going until something else is played. */
function play(name, loop = false) {
  if (calm) return Promise.resolve();
  const v = clip(name), mine = ++turn;
  v.loop = loop; v.currentTime = 0;
  return new Promise((done) => {
    const shown = () => {
      if (mine !== turn) return done();
      if (now && now !== v) { const old = now; requestAnimationFrame(() => { old.classList.remove("on"); old.pause(); }); }
      v.classList.add("on"); now = v; $(".duey img").style.visibility = "hidden";
    };
    v.play().then(() => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(shown) : shown()), () => done());
    v.onended = () => done();
  });
}
const rest = () => play("idle", true);

// ---------- Reading a line
const zero = ["JPY", "KRW", "TWD"], day = (d) => new Intl.DateTimeFormat(W.locale, { month: "short", day: "numeric" }).format(d);
const money = (v, c) => new Intl.NumberFormat(W.locale, { style: "currency", currency: c, currencyDisplay: "narrowSymbol", ...(zero.includes(c) ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {}) }).format(v).replace("￥", "¥").replace("kr.", "kr");
const months = [...Array(12)].map((_, i) => {
  const d = new Date(2027, i, 5), of = (o) => new Intl.DateTimeFormat(W.locale, o).formatToParts(d).find((p) => p.type === "month").value.replace(".", "");
  return [...new Set([of({ month: "long", day: "numeric" }), of({ month: "short", day: "numeric" }), of({ month: "long" })])].filter((n) => /\p{L}/u.test(n));
});
function amount(t) {
  t = t.replace(/[\s'’]/g, "");
  const at = Math.max(t.lastIndexOf("."), t.lastIndexOf(",")), tail = t.length - at - 1;
  return at > 0 && tail < 3 ? parseFloat(t.slice(0, at).replace(/\D/g, "") + "." + t.slice(at + 1)) : parseFloat(t.replace(/\D/g, ""));
}
const MONEY = new RegExp(`(?:(US\\$|NT\\$|MX\\$|[$€£¥₩])\\s?)?(${/^(fr|sv|nb)/.test(W.locale) ? "\\d{1,3}(?: \\d{3})+(?:[.,]\\d\\d?)?(?!\\d)|" : ""}\\d[\\d.,'’]*\\d|\\d)\\s?(USD|EUR|GBP|JPY|CNY|TWD|KRW|MXN|SEK|DKK|NOK|美元|美金|ドル|달러|欧元|歐元|ユーロ|유로|円|元|원|块|塊|€|£|\\$|¥|kr\\b\\.?|yen\\b)?`, "gi");
function read(raw) {
  let t = " " + raw.normalize("NFKC").trim() + " ", when = null, cycle = "month", price = null, coin = W.currency;
  const cut = (re, use) => { const m = t.match(re); if (!m) return false; use?.(m); t = t.slice(0, m.index) + "  " + t.slice(m.index + m[0].length); return true; };
  const place = (m, d) => { const n = new Date(), today = new Date(n.getFullYear(), n.getMonth(), n.getDate()); when = new Date(n.getFullYear(), m ?? n.getMonth(), d); while (when < today) when = m == null ? new Date(when.getFullYear(), when.getMonth() + 1, d) : new Date(when.getFullYear() + 1, m, d); };
  if (!cut(/(\d{1,2})\s*[月월]\s*(\d{1,2})\s*[日号號일]?/, (m) => place(m[1] - 1, +m[2]))) {
    const all = months.flatMap((n, i) => n.map((w) => [w, i])).sort((a, b) => b[0].length - a[0].length), names = all.map((a) => a[0]).join("|");
    const which = (w) => all.find((a) => a[0].toLowerCase() === w.toLowerCase())[1];
    names && (cut(new RegExp(`(\\d{1,2})(?:\\.|st|nd|rd|th|er|º)?\\s+(?:de\\s+|of\\s+)?(${names})\\.?(?!\\p{L})`, "iu"), (m) => place(which(m[2]), +m[1])) || cut(new RegExp(`(?<!\\p{L})(${names})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)`, "iu"), (m) => place(which(m[1]), +m[2])))
      || cut(/(?:\bthe\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i, (m) => place(null, +m[1])) || cut(/(\d{1,2})\s*[日号號일](?![間间동])/, (m) => place(null, +m[1]));
  }
  for (const c of ["year", "week", "month"]) if (cut(new RegExp(`(?<!\\p{L})(?:${W[c]})(?!\\p{L}{2})`, "iu"))) { cycle = c; break; }
  const signs = { "€": "EUR", "£": "GBP", "₩": "KRW", "원": "KRW", "円": "JPY", "yen": "JPY", "¥": W.currency === "CNY" ? "CNY" : "JPY", "元": W.currency === "TWD" ? "TWD" : "CNY", "块": "CNY", "塊": "TWD", "kr": /SEK|DKK|NOK/.test(W.currency) ? W.currency : "SEK", "$": /USD|MXN|TWD|CAD|AUD|NZD|SGD/.test(W.currency) ? W.currency : "USD", "美元": "USD", "美金": "USD", "ドル": "USD", "달러": "USD", "欧元": "EUR", "歐元": "EUR", "ユーロ": "EUR", "유로": "EUR" };
  // "Office 365 99.99": the number with a currency is the price, or the one with cents, or the last one.
  const all = [...t.matchAll(MONEY)], m = all.findLast((m) => m[1] || m[3]) ?? all.findLast((m) => /[.,]\d\d$/.test(m[2])) ?? all.at(-1);
  if (m) {
    t = t.slice(0, m.index) + "  " + t.slice(m.index + m[0].length);
    price = amount(m[2]); const s = (m[1] || m[3] || "").toLowerCase().replace(/\.$/, "");
    if (s) coin = signs[s] || { "us$": "USD", "nt$": "TWD", "mx$": "MXN" }[s] || s.toUpperCase();
  }
  const small = new RegExp(`^(?:${W.small}|[^\\p{L}\\p{N}]+)$`, "iu"), words = t.trim().split(/\s+/).filter(Boolean);
  while (words.length && small.test(words.at(-1))) words.pop();
  while (words.length && small.test(words[0])) words.shift();
  const name = words.join(" ").slice(0, 40);
  if (!name || !(price > 0) || price > 1e8) return null;
  if (!when) { const n = new Date(); when = cycle === "week" ? new Date(n.getFullYear(), n.getMonth(), n.getDate() + 7) : new Date(n.getFullYear() + (cycle === "year"), n.getMonth() + (cycle === "month"), n.getDate()); }
  const ahead = (n) => new Date(when.getFullYear(), when.getMonth(), when.getDate() - n), before = [3, 1].map(ahead).find((d) => d >= new Date().setHours(0, 0, 0, 0)) ?? when;
  return { name: name[0].toLocaleUpperCase(W.locale) + name.slice(1), price: money(price, coin), cycle: W.every[cycle], when, before };
}
window.paydueRead = read;

// ---------- What happens when somebody presses the button
const input = $("#say"), bubble = $(".bubble"), slip = $(".slip");
/** A bubble as wide as its longest line, not as wide as it may be. */
function snug() {
  bubble.style.width = "";
  const range = document.createRange(), lines = [...(bubble.children.length ? bubble.children : [bubble])].flatMap((e) => { range.selectNodeContents(e); return [...range.getClientRects()]; }), side = parseFloat(getComputedStyle(bubble).paddingLeft) * 2;
  if (lines.length > 1) bubble.style.width = Math.ceil(Math.max(...lines.map((l) => l.right)) - Math.min(...lines.map((l) => l.left)) + side + 1) + "px";
}
addEventListener("resize", snug);
let said = null;
/** A new line begins between two sentences before it begins inside one. */
function say(text) {
  if (said === text) return;
  if (touched) bubble.setAttribute("aria-live", "polite");      // the demonstration is not read aloud, answers are
  said = text;
  bubble.replaceChildren(...text.split("\n").flatMap((t, i) => [i ? " " : "", Object.assign(document.createElement("span"), { className: "said", textContent: t })]));
  snug();
  if (touched && bubble.getBoundingClientRect().top < 0) $(".stage").scrollIntoView({ behavior: calm ? "auto" : "smooth" });      // an answer nobody can see is none
  if (!calm) bubble.animate([{ scale: .9, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 340, easing: "cubic-bezier(.3,1.5,.5,1)" });
}
const fill = (text, ...a) => a.reduce((t, v, i) => (t.includes(`%${i + 1}$@`) ? t.replace(`%${i + 1}$@`, () => v) : t.replace("%@", () => v)), text).replace(/\.\.$/, ".");      // "am 5. Jan.."
W.done = W.done.replace(/(?<=[.。])\s*(?=.)/g, "\n");      // the sentences are taken apart before "399 kr." and "5. jan." are in them
let busy = false, touched = false;
async function write(text) {
  const p = read(text);
  if (!p) { if (!busy) slip.style.visibility = "hidden"; return say(W.unclear); }
  if (busy) return;
  busy = true;
  slip.querySelector("b").textContent = p.name;
  slip.querySelector("strong").textContent = p.price;
  slip.querySelector("u").textContent = p.cycle;
  slip.querySelector("i").textContent = day(p.when);
  slip.querySelector("em").textContent = fill(W.nudge, day(p.before));
  slip.style.visibility = "visible";
  if (calm) { say(fill(W.done, p.name, p.price, day(p.when))); input.value = ""; busy = false; return; }

  // Out of the line, a little at a time, the way receipts are printed.
  const high = slip.offsetHeight + 16, steps = [0, .22, .24, .5, .52, .78, .8, 1];
  await slip.animate(steps.map((k, i) => ({ translate: `0 ${(1 - k) * high}px`, clipPath: `inset(-40px -40px ${(1 - k) * high}px -40px)`, offset: i / (steps.length - 1) })), { duration: 820, fill: "forwards" }).finished;
  const opened = play("open").then(() => busy === "open" && play("hungry", true));
  busy = "open";
  await Promise.all([wait(1500), Promise.race([opened, wait(2600)])]);

  const box = duey.getBoundingClientRect(), s = slip.getBoundingClientRect();
  const x = box.left + box.width / 2 - (s.left + s.width / 2), y = box.top + box.height * .3 - (s.top + s.height / 2), end = Math.min(.36, box.width * .27 / s.width);
  const flight = slip.animate([
    { translate: "0 0", rotate: "0deg", scale: 1, clipPath: "inset(-40px)", easing: "cubic-bezier(.3,0,.4,1)" },
    { translate: `${x * .6}px ${y - box.height * .2}px`, rotate: "-9deg", scale: end + .1, clipPath: "inset(-40px)", offset: .62, easing: "cubic-bezier(.5,0,.9,.6)" },
    { translate: `${x}px ${y + box.height * .045}px`, rotate: "2deg", scale: end, clipPath: "inset(-40px -40px 88% -40px)" },
  ], { duration: 860, fill: "forwards" });
  await wait(800);
  busy = "eat";
  const eaten = play("eat");
  await flight.finished;
  slip.style.visibility = "hidden"; slip.getAnimations().forEach((a) => a.cancel());
  say(fill(W.done, p.name, p.price, day(p.when)));
  await Promise.race([eaten, wait(5600)]);
  if (busy === "eat") rest();
  busy = false;
}
$(".line").addEventListener("submit", (e) => { e.preventDefault(); touched = true; const t = input.value.trim(); if (!t) return input.focus(); if (!busy && read(t)) { input.value = ""; input.blur(); } write(t); });
for (const b of document.querySelectorAll(".more button")) b.addEventListener("click", () => { touched = true; if (!busy) { input.value = ""; write(b.textContent); } });
for (const e of ["pointerdown", "input", "keydown"]) input.addEventListener(e, () => { if (!touched) { touched = true; if (typing) input.value = ""; } });
duey.addEventListener("click", () => { if (!busy) { say(W.hello); play("open").then(() => !busy && play("eat")).then(() => !busy && rest()); } });

// Once, by itself, so that nobody has to guess what the line is for.
let typing = false;
async function show() {
  await rest0;
  await wait(1100);
  for (let i = 1; i <= W.example.length; i++) {
    if (touched || document.hidden || scrollY > innerHeight * .6) { if (typing && !touched) input.value = ""; typing = false; return; }
    typing = true; input.value = W.example.slice(0, i);
    await wait(/\s/.test(W.example[i - 1]) ? 95 : 38 + Math.random() * 46);
  }
  await wait(520);
  if (touched) return;
  typing = false; input.value = ""; write(W.example);
}
let rest0 = Promise.resolve();
if (!calm) {
  rest0 = new Promise((ok) => { const v = clip("idle"); v.addEventListener("canplay", ok, { once: true }); v.addEventListener("error", ok, { once: true }); setTimeout(ok, 4000); }).then(() => { rest(); });
  show();
  addEventListener("load", () => setTimeout(() => ["open", "hungry", "eat"].forEach(clip), 600));
  // Nothing moves where nobody looks.
  new IntersectionObserver(([e]) => { if (now) e.isIntersecting ? now.play().catch(() => {}) : now.pause(); }).observe($(".stage"));
}

// ---------- The seven pictures: arrows where they are swiped, and the walk through the day for browsers without scroll timelines
const strip = $(".strip"), day7 = $(".day"), steps = document.querySelectorAll(".step");
for (const b of steps) b.addEventListener("click", () => strip.scrollBy({ left: b.dataset.by * strip.firstElementChild.offsetWidth * 2, behavior: calm ? "auto" : "smooth" }));
const ends = () => { steps[0].disabled = strip.scrollLeft < 4; steps[1].disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 4; };
strip.addEventListener("scroll", ends, { passive: true }); ends();
// Browsers look up and down for pictures that will be needed soon. These come in from the side, so all are fetched as soon as the first shows.
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); for (const i of strip.children) i.loading = "eager"; } }).observe(day7);
if (!CSS.supports("animation-timeline: view()")) {
  const walk = () => {
    const held = getComputedStyle($(".hold")).position === "sticky", box = day7.getBoundingClientRect();
    strip.style.transform = held ? `translate3d(${-Math.min(1, Math.max(0, -box.top / (box.height - innerHeight))) * (strip.offsetWidth - innerWidth)}px,0,0)` : "";
  };
  addEventListener("scroll", walk, { passive: true }); addEventListener("resize", walk); walk();
}

// ---------- The end of the day: a yawn, and Duey is asleep
const bed = $(".asleep");
if (!calm) {
  const still = bed.querySelector("img"), v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, preload: "none", src: `${W.root}media/doze.${kind}` });
  v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.disablePictureInPicture = true;
  bed.append(v);
  v.addEventListener("ended", () => bed.classList.add("breathing"));
  const shown = () => { v.classList.add("on"); still.style.visibility = "hidden"; };      // not before there is a picture to show
  v.requestVideoFrameCallback ? v.requestVideoFrameCallback(shown) : v.addEventListener("playing", shown, { once: true });
  new IntersectionObserver((seen, eye) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    if (!v.dataset.near) { v.dataset.near = 1; still.src = `${W.root}media/duey.webp`; v.preload = "auto"; v.load(); }
    if (seen.at(-1).intersectionRatio > .8) { eye.disconnect(); setTimeout(() => v.play().catch(() => { still.src = `${W.root}media/asleep.webp`; }), 500); }
  }, { rootMargin: "0px", threshold: [0, .82] }).observe(bed);
}

document.addEventListener("click", (e) => { const d = $(".langs"); if (d.open && !d.contains(e.target)) d.open = false; });
const date = $(".bill time"); if (date) date.textContent = new Intl.DateTimeFormat(W.locale, { dateStyle: "medium" }).format(new Date());
