// The class, living on the island: one wandering gnome per real learner,
// hat colored by rank. When the chain grades someone's homework, their gnome
// says so. Everything here comes from ClassJSON() and FeedJSON().

// Same sprite as the realm's art.gno, so the site and the chain match.
const GNOME = [
  ".....GG.....",
  ".....GGg....",
  "....GGGg....",
  "....GGGg....",
  "...GGGGGg...",
  "...GGGGGg...",
  "..GGGGGGGg..",
  ".gggggggggg.",
  "..SSSSSSSS..",
  "..SESSSSES..",
  "..SSSNNSSS..",
  ".WWSSNNSSWW.",
  ".WWWWWWWWWW.",
  "BBWWWWWWWWBB",
  "BBBwWWWWwBBB",
  "SBBBwWWwBBBS",
  ".LLLLYYLLLL.",
  ".BBBBBBBBBB.",
  ".bBBB..BBBb.",
  ".KKKK..KKKK.",
];
const BASE = { S: "#f2b58c", N: "#e2705a", E: "#1e1a18", W: "#f4f3ee", w: "#cfcfc6", B: "#2f55a4", b: "#213d7a", L: "#6b4423", Y: "#e3b341", K: "#3b2a1f" };
const HATS = {
  Visitor: ["#4a9e3a", "#2f7a2b"],
  Apprentice: ["#c07a3a", "#8a5424"],
  Journeyman: ["#b9c3cc", "#7d8790"],
  Master: ["#e3b341", "#a87e22"],
};

const cache = {};
export function gnomeSrc(rank) {
  const key = HATS[rank] ? rank : "Visitor";
  if (cache[key]) return cache[key];
  const pal = { ...BASE, G: HATS[key][0], g: HATS[key][1] };
  const d = {};
  GNOME.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      if (ch === ".") { x++; continue; }
      let n = 1;
      while (row[x + n] === ch) n++;
      (d[ch] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 20' shape-rendering='crispEdges'>${Object.entries(d).map(([c, p]) => `<path fill='${pal[c]}' d='${p.join("")}'/>`).join("")}</svg>`;
  return (cache[key] = "data:image/svg+xml," + encodeURIComponent(svg));
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// A small, stable pseudo-random number per learner, so each gnome keeps its
// own spot and pace between visits.
function rand(seed, i) {
  let h = 2166136261 ^ i;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const MAX = 24;

// paintClass puts up to MAX learners on the ground of the hero.
export function paintClass(hero, learners) {
  let ground = hero.querySelector(".ground-class");
  if (!ground) {
    ground = document.createElement("div");
    ground.className = "ground-class";
    ground.setAttribute("aria-label", "The class: one gnome per learner");
    hero.appendChild(ground);
  }
  const shown = learners.slice(0, MAX);
  ground.innerHTML = shown.map((l) => {
    const rank = l.rank || "Visitor";
    const start = (2 + rand(l.addr, 1) * 66).toFixed(1);
    const span = (6 + rand(l.addr, 2) * 14).toFixed(1);
    const dur = (14 + rand(l.addr, 3) * 16).toFixed(1);
    const delay = (-rand(l.addr, 4) * 30).toFixed(1);
    return `<a class="wanderer" href="#/u/${esc(l.addr)}" data-addr="${esc(l.addr)}"
        style="--x:${start}%;--span:${span}vw;--dur:${dur}s;--delay:${delay}s"
        title="${esc(l.nick)} · ${esc(rank)} · ${l.done} of 4">
        <span class="flip"><img src="${gnomeSrc(rank)}" alt="${esc(l.nick)}, ${esc(rank)}" width="24" height="40" /></span></a>`;
  }).join("");
  return ground;
}

// say shows a speech bubble over a learner's gnome, or over the course
// gnome when that learner is not on screen.
export function say(hero, addr, text) {
  const host = hero.querySelector(`.wanderer[data-addr="${CSS.escape(addr)}"]`) || hero.querySelector(".hero-gnome-wrap");
  if (!host) return;
  const b = document.createElement("span");
  b.className = "bubble";
  b.textContent = text;
  host.appendChild(b);
  setTimeout(() => b.remove(), 4200);
}

export function lessonLine(e) {
  return e.passed ? `✓ Lesson ${e.lesson}!` : `Lesson ${e.lesson}… not yet`;
}
