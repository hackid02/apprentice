// Apprentice web app. Reads the chain over JSON-RPC and asks the Adena
// wallet to sign. No server, no build step.

import { practice } from "./practice.js";
import { paintClass, say, lessonLine } from "./island.js";

const OWNER = "g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787";
const PKG = `gno.land/r/${OWNER}/apprentice/v0`;

const NETWORKS = {
  mainnet: { name: "gno.land mainnet", rpc: "https://rpc.gno.land:443", chainId: "gnoland-1", web: "https://gno.land", gpas: "https://gpas.gno.land" },
  onyx: { name: "Onyx testnet", rpc: "https://rpc.onyx.testnets.gno.land:443", chainId: "onyx-1", web: "https://onyx.testnets.gno.land", gpas: "https://gpas.onyx.testnets.gno.land" },
  local: { name: "local gnodev", rpc: "http://127.0.0.1:26657", chainId: "dev", web: "http://127.0.0.1:8888", gpas: "" },
};
const params = new URLSearchParams(location.search);
// The network used when the URL has no ?net=. Onyx until the mainnet realm
// is approved; then flip to "mainnet".
const DEFAULT_NET = "onyx";
const NET = NETWORKS[params.get("net")] || NETWORKS[DEFAULT_NET];
const realmURL = `${NET.web}/r/${OWNER}/apprentice/v0`;

const LESSONS = [
  { title: "Sign the guestbook", skill: "how to send your first transaction", blurb: "Call a realm from your wallet and get your nickname on chain.", tag: "Transactions", mins: 2 },
  { title: "Open your stall", skill: "how to deploy your first realm", blurb: "Deploy a realm under your address. Its init hands in your homework.", tag: "Realms & init", mins: 4 },
  { title: "Pour the right measure", skill: "how to write a function the chain can test", blurb: "Write one function. The grader runs it on a dozen bills.", tag: "Cross-realm calls", mins: 6 },
  { title: "Read the recipe", skill: "how to read code that lives on chain", blurb: "Find your answer in the realm's own source code.", tag: "Reading source", mins: 3 },
];

// ---------------------------------------------------------------- chain

async function abci(path, data) {
  const res = await fetch(NET.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path, data: btoa(unescape(encodeURIComponent(data))) } }),
  });
  const body = await res.json();
  const base = body?.result?.response?.ResponseBase;
  if (!base) throw new Error("no response from the chain");
  if (base.Error) throw new Error(base.Log || "query failed");
  return base.Data ? decodeURIComponent(escape(atob(base.Data))) : "";
}

// qeval returns a Gno value such as ("text" string); unwrap the string.
function gnoString(v) {
  const m = v.match(/^\("([\s\S]*)" string\)$/);
  if (!m) throw new Error("unexpected value: " + v.slice(0, 80));
  return JSON.parse('"' + m[1] + '"');
}
const qeval = async (expr) => gnoString(await abci("vm/qeval", `${PKG}.${expr}`));
const qjson = async (expr) => JSON.parse(await qeval(expr));
const qrender = (path) => abci("vm/qrender", `${PKG}:${path}`);

async function packageState(path) {
  try {
    await abci("vm/qfile", path);
    return "live";
  } catch {
    try {
      const inert = await abci("vm/qinertpaths", "");
      return inert.split("\n").includes(path) ? "parked" : "free";
    } catch {
      return "free";
    }
  }
}

// ---------------------------------------------------------------- wallet

const wallet = { address: "", learner: null };

async function connect() {
  if (!window.adena) {
    toast("Install the Adena wallet to take the lessons.");
    window.open("https://adena.app", "_blank", "noopener");
    return false;
  }
  const est = await window.adena.AddEstablish("Apprentice");
  if (est.status !== "success" && est.type !== "ALREADY_CONNECTED") {
    toast("The wallet did not connect.");
    return false;
  }
  const acc = await window.adena.GetAccount();
  if (acc.status !== "success") return false;
  if (acc.data.chainId !== NET.chainId && window.adena.SwitchNetwork) {
    await window.adena.SwitchNetwork(NET.chainId);
  }
  wallet.address = acc.data.address;
  await refreshLearner();
  renderBar();
  return true;
}

async function refreshLearner() {
  if (!wallet.address) return null;
  try {
    wallet.learner = await qjson(`LearnerJSON("${wallet.address}")`);
  } catch {
    wallet.learner = null;
  }
  return wallet.learner;
}

async function send(message, gasWanted) {
  const res = await window.adena.DoContract({ messages: [message], gasFee: 1000000, gasWanted, memo: "apprentice" });
  if (res.status !== "success") throw new Error(res.message || res.data?.message || "the transaction was not sent");
  return res.data;
}

function callTx(func, args) {
  return send({ type: "/vm.m_call", value: { caller: wallet.address, send: "", pkg_path: PKG, func, args } }, 10000000);
}

function deployTx(path, name, files) {
  return send({
    type: "/vm.m_addpkg",
    value: { creator: wallet.address, deposit: "", max_deposit: "5000000ugnot", package: { name, path, files } },
  }, 60000000);
}

// ---------------------------------------------------------------- helpers

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const short = (a) => (a && a.length > 14 ? `${a.slice(0, 8)}…${a.slice(-4)}` : a);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 4200);
}
function bar4(done) {
  return `<span class="bar4" aria-label="${done} of 4 lessons">${[0, 1, 2, 3].map((i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</span>`;
}
const passedCount = (l) => (l?.passed || []).filter((h) => h > 0).length;
const skelRows = (n) => Array.from({ length: n }, () => `<span class="skel row"></span>`).join("");

// The realm draws its own lesson art; reuse it so the site and the chain match.
let artCache = null;
async function lessonArt() {
  if (artCache) return artCache;
  const page = await qrender("");
  // Match by alt text, not position: the page also holds a banner and strips.
  const imgs = [...page.matchAll(/!\[([^\]]*)\]\((data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+)\)/g)];
  const realm = ["Sign the guestbook", "Open your stall", "Pour the right measure", "Read the recipe"];
  artCache = realm.map((t) => (imgs.find((m) => m[1] === t) || [])[2]);
  return artCache;
}
async function paintArt() {
  const art = await lessonArt().catch(() => []);
  document.querySelectorAll("[data-art]").forEach((el) => {
    const src = art[Number(el.dataset.art) - 1];
    if (src && !el.firstChild) el.innerHTML = `<img src="${src}" alt="" loading="lazy" />`;
  });
}

function codebox(text, label = "Copy") {
  return `<div class="codebox"><pre>${esc(text)}</pre><button class="copy" type="button" data-copy="${esc(text)}">${label}</button></div>`;
}
function copyButton(text) {
  return `<button class="copy" type="button" data-copy="${esc(text)}">Copy</button>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  const src = b.dataset.copyFrom ? $(b.dataset.copyFrom)?.value : b.dataset.copy;
  try {
    await navigator.clipboard.writeText(src);
    b.textContent = "Copied";
    b.classList.add("done");
    setTimeout(() => { b.textContent = "Copy"; b.classList.remove("done"); }, 1600);
  } catch {
    toast("Copy failed. Select the text instead.");
  }
});

async function busy(btn, label, fn) {
  const old = btn.textContent;
  btn.classList.add("busy");
  btn.textContent = label;
  try { return await fn(); } finally { btn.classList.remove("busy"); btn.textContent = old; }
}

// Live block height in the header: proof the page is reading the chain right now.
let height = 0;
async function pollHeight() {
  const net = $("#net");
  try {
    const r = await fetch(`${NET.rpc}/status`).then((x) => x.json());
    height = Number(r.result.sync_info.latest_block_height);
    net.classList.remove("down");
    net.textContent = `${NET.name} · block ${height.toLocaleString("en")}`;
    net.title = "Live: read from the chain just now";
  } catch {
    net.classList.add("down");
    net.textContent = `${NET.name} · offline`;
  }
}

function setupTheme() {
  const btn = $("#theme");
  const cur = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const label = () => btn.setAttribute("aria-label", cur() === "dark" ? "Switch to light theme" : "Switch to dark theme");
  label();
  btn.onclick = () => {
    const next = cur() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    label();
  };
}

function renderBar() {
  if (!height) $("#net").textContent = NET.name;
  $("#foot-net").textContent = NET.name;
  const b = $("#connect");
  b.textContent = wallet.address ? (wallet.learner?.nick && wallet.learner.enrolled ? wallet.learner.nick : short(wallet.address)) : "Connect Adena";
  b.onclick = () => (wallet.address ? (location.hash = `#/u/${wallet.address}`) : connect().then(route));
  $("#realm-link").href = realmURL;
  const hash = location.hash || "#/";
  document.querySelectorAll(".nav a").forEach((a) => a.setAttribute("aria-current", hash.startsWith(a.getAttribute("href")) ? "page" : "false"));
}

// ---------------------------------------------------------------- views

const app = $("#app");
let stopLoops = [];
let routeSeq = 0;

async function route() {
  const seq = ++routeSeq;
  stopLoops.forEach((f) => f());
  stopLoops = [];
  renderBar();
  const h = (location.hash || "#/").slice(1);
  const parts = h.split("/").filter(Boolean);
  window.scrollTo(0, 0);
  app.classList.remove("page-in");
  void app.offsetWidth;
  app.classList.add("page-in");
  try {
    if (parts[0] === "lesson") await lessonView(Number(parts[1]));
    else if (parts[0] === "learn") await learnView();
    else if (parts[0] === "class") await classView();
    else if (parts[0] === "judges") await judgesView();
    else if (parts[0] === "u") await learnerView(parts[1]);
    else await homeView();
  } catch (e) {
    if (seq !== routeSeq) return; // the learner already moved on; this page's failure no longer matters
    const missing = /package not found|is not available/.test(e.message);
    const detail = (e.message.match(/ - ([^\n]*?)(?:\s+Stack Trace|\n|$)/) || [, e.message])[1].slice(0, 200);
    app.innerHTML = `<div class="empty"><h2>${missing ? "The course isn't open here yet" : "The chain did not answer"}</h2>
      <p>${missing ? `The Apprentice realm is not live on ${esc(NET.name)} yet. It may still be waiting for the package approver.` : esc(detail)}</p>
      <button class="btn" onclick="location.reload()">Try again</button></div>`;
  }
}

function lessonCards(l) {
  return LESSONS.map((ls, i) => {
    const done = l?.passed?.[i] > 0;
    return `<a class="card" href="#/lesson/${i + 1}">
      <div class="art" data-art="${i + 1}"></div>
      <span class="n">Lesson ${i + 1} · ${ls.mins} min</span>
      <h3>${ls.title}</h3>
      <p>${ls.blurb}</p>
      <div class="meta"><span class="tag">${ls.tag}</span><span class="state ${done ? "done" : ""}">${done ? "✓ Passed" : "Start →"}</span></div>
    </a>`;
  }).join("");
}

const CASES = [[101, 4], [0, 3], [7, 7], [1, 3], [873, 5], [42, 9]];

const FAQ = [
  ["Do I need to know Go?", "No. Each lesson gives you working code and points at the one line you change. If you know any C-like language, you'll be fine."],
  ["What does it cost?", "Signing the guestbook and the recipe costs a fraction of a GNOT in gas. Deploying a realm also pays a small storage deposit, usually under 1 GNOT. Reading anything is free."],
  ["Why does my homework take a while to be graded?", "gno.land checks every new package before it goes live. Your realm hands in its homework the moment it is activated, so the grade appears as soon as the check passes. The lesson page shows where it is in the queue."],
  ["Can someone hand in homework for me?", "No. The grader only accepts a realm deployed under your own address, and only your key can deploy there. That is the whole point of lesson 2."],
  ["Is this site safe to connect?", "It has no server and holds no keys. It reads the public chain and asks Adena to sign; every transaction shows in your wallet before it is sent."],
  ["Can I take the course without this site?", "Yes. The realm renders every lesson itself on gno.land, with gnokey commands for each step. This site is just a friendlier front door."],
];

function countUp(el, to, animate = true) {
  if (!el) return;
  const label = el.nextElementSibling;
  if (label && label.dataset.one) {
    label.dataset.many ??= label.textContent;
    label.textContent = to === 1 ? label.dataset.one : label.dataset.many;
  }
  if (!animate || !(to > 0) || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to; return; }
  const start = performance.now();
  const dur = Math.min(900, 300 + to * 40);
  const step = (now) => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString("en");
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function homeView() {
  app.innerHTML = `
  <section class="hero">
    <span class="hero-gnome-wrap"><img class="hero-gnome" src="gnome.svg" alt="" width="48" height="80" /></span>
    <div>
      <p class="eyebrow" data-enter>A hands-on Gno course</p>
      <h1 data-enter="2">Learn Gno.<br/>The chain <em>grades</em> your homework.</h1>
      <p class="lede" data-enter="3">Four short lessons. Your homework is real code you deploy under your own address, and a realm on gno.land checks it.</p>
      <div class="actions" data-enter="4">
        <a class="btn" href="#/lesson/1">Start lesson 1</a>
        <a class="btn btn-ghost" href="#/judges">See how it works</a>
      </div>
      <div data-enter="4">
        <div class="stats">
          <div class="stat"><b id="s-learners" class="num"><span class="skel inline"></span></b><span data-one="learner">learners</span></div>
          <div class="stat"><b id="s-graded" class="num"><span class="skel inline"></span></b><span data-one="hand-in graded">hand-ins graded</span></div>
          <div class="stat"><b id="s-masters" class="num"><span class="skel inline"></span></b><span data-one="Master">Masters</span></div>
        </div>
        <p class="stats-foot" id="s-foot">Reading the chain…</p>
      </div>
    </div>
    <div class="grader" data-enter="3" role="img" aria-label="A learner's split function being graded by the Apprentice realm">
      <div class="grader-head"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="mono">measure.gno</span></div>
<pre><span class="kw">func</span> <span class="fn">split</span>(total, guests <span class="kw">int</span>) <span class="kw">int</span> {
    <span class="kw">return</span> (total + guests - 1) / guests
}

<span class="kw">func</span> init(cur <span class="kw">realm</span>) {
    apprentice.Pour(cross(cur), split)
}</pre>
      <div class="lane">
        <div class="chip">your realm<small class="mono">r/g1you…/measure</small></div>
        <div class="pulse" aria-hidden="true"></div>
        <div class="chip">the grader<small class="mono">r/…/apprentice</small></div>
      </div>
      <div class="cases" id="cases">${CASES.map(([t, g]) => `<span class="case">${t}÷${g}</span>`).join("")}</div>
      <div class="verdict" id="verdict"><span id="v-left">Waiting for a hand-in</span><span id="v-right" class="num"></span></div>
    </div>
  </section>

  <section class="section">
    <header><span class="kicker">The course</span><h2>Four lessons, one skill each</h2><p>Every lesson ends with homework the chain can check. About 15 minutes in all.</p></header>
    <div class="grid" id="lessons">${lessonCards(wallet.learner)}</div>
  </section>

  <section class="section">
    <header><span class="kicker">Under the hood</span><h2>How the grading works</h2><p>No teacher, no server, no answer key on a website. Just a realm.</p></header>
    <ol class="steps3">
      <li><h3>You deploy</h3><p>A realm under <code>gno.land/r/&lt;your address&gt;/</code>. Only your key can deploy there.</p></li>
      <li><h3>It hands itself in</h3><p>When the chain activates your realm, its <code>init</code> calls the grader.</p></li>
      <li><h3>The chain checks it</h3><p>The grader sees which realm called, runs your code on fresh test cases, and records the result for anyone to see.</p></li>
    </ol>
  </section>

  <section class="section">
    <header><span class="kicker">Live</span><h2>Just graded</h2><p>The latest hand-ins, read from the chain as this page loaded.</p></header>
    <div id="feed">${skelRows(4)}</div>
  </section>

  <section class="section">
    <header><span class="kicker">Questions</span><h2>Before you start</h2></header>
    <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
  </section>`;
  animateGrader();
  paintArt();
  const [stats, feed, klass] = await Promise.all([qjson("StatsJSON()"), qjson("FeedJSON()"), qjson("ClassJSON()").catch(() => [])]);
  countUp($("#s-learners"), stats.learners);
  countUp($("#s-graded"), stats.graded);
  countUp($("#s-masters"), stats.masters);
  $("#s-foot").textContent = `Live from ${NET.name}, block ${Number(stats.height).toLocaleString("en")}.`;
  $("#feed").innerHTML = feedTable(feed.slice(0, 8));
  const hero = $(".hero");
  paintClass(hero, klass);
  liveIsland(hero, stats, feed);
}

// Keep the home page live: every 12 s, read the chain again. A new learner
// walks onto the island; a new grade makes that learner's gnome speak.
function liveIsland(hero, stats, feed) {
  let alive = true;
  stopLoops.push(() => (alive = false));
  let last = feed.length ? feed[0].height : 0;
  let learners = stats.learners;
  (async () => {
    while (alive) {
      await new Promise((r) => setTimeout(r, 12000));
      if (!alive || document.hidden) continue;
      try {
        const [s, f] = await Promise.all([qjson("StatsJSON()"), qjson("FeedJSON()")]);
        if (!alive) return;
        if (s.learners !== learners) {
          learners = s.learners;
          paintClass(hero, await qjson("ClassJSON()"));
        }
        const fresh = f.filter((e) => e.height > last).reverse();
        if (fresh.length) {
          last = f[0].height;
          fresh.forEach((e, i) => setTimeout(() => say(hero, e.addr, lessonLine(e)), i * 1200));
          $("#feed").innerHTML = feedTable(f.slice(0, 8));
        }
        countUp($("#s-learners"), s.learners, false);
        countUp($("#s-graded"), s.graded, false);
        countUp($("#s-masters"), s.masters, false);
        $("#s-foot").textContent = `Live from ${NET.name}, block ${Number(s.height).toLocaleString("en")}.`;
      } catch {}
    }
  })();
}

function animateGrader() {
  const cases = [...document.querySelectorAll("#cases .case")];
  const left = $("#v-left");
  const right = $("#v-right");
  const pass = () => { left.innerHTML = "<b>✓ Lesson 3 passed</b>"; right.textContent = "12 of 12 bills"; };
  if (!cases.length) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cases.forEach((c) => c.classList.add("ok"));
    return pass();
  }
  let alive = true;
  stopLoops.push(() => (alive = false));
  (async () => {
    while (alive) {
      cases.forEach((c) => c.classList.remove("ok"));
      left.textContent = "Grading split…";
      right.textContent = "";
      await sleep(900);
      for (let i = 0; i < cases.length; i++) {
        if (!alive) return;
        cases[i].classList.add("ok");
        const [t, g] = CASES[i];
        right.textContent = `${t}÷${g} → ${Math.ceil(t / g)}`;
        await sleep(300);
      }
      pass();
      await sleep(3400);
    }
  })();
}

function feedTable(feed) {
  if (!feed.length) return `<div class="empty"><p>Nothing graded yet. Be the first.</p><a class="btn" href="#/lesson/1">Sign the guestbook</a></div>`;
  return `<table><thead><tr><th>Block</th><th>Learner</th><th>Lesson</th><th>Result</th><th>Realm</th></tr></thead><tbody>${feed
    .map((e) => `<tr>
      <td class="num">${e.height}</td>
      <td><a href="#/u/${esc(e.addr)}">${esc(e.nick || short(e.addr))}</a></td>
      <td>${e.lesson}. ${LESSONS[e.lesson - 1].title}</td>
      <td><span class="pill ${e.passed ? "ok" : "bad"}">${e.passed ? "✓ Passed" : "✗ Not yet"}</span></td>
      <td>${e.realm ? `<a class="mono" href="${NET.web}${esc(e.realm.replace(/^gno\.land/, ""))}$source" rel="noopener">${esc(e.realm.replace(/^gno\.land\/r\/[^/]+/, "…"))}</a>` : "–"}</td>
    </tr>`)
    .join("")}</tbody></table>`;
}

async function learnView() {
  app.innerHTML = `<section class="section page-top"><header><span class="kicker">The course</span><h1>The lessons</h1><p>Connect your Adena wallet and take them in order. About 15 minutes in all.</p></header>
    <div class="grid">${lessonCards(wallet.learner)}</div></section>`;
  paintArt();
}

// ---------------------------------------------------------------- lessons

const STALL = (pkg) => `package stall

import apprentice "${pkg}"

func init(cur realm) {
	apprentice.OpenStall(cross(cur))
}

func Render(_ string) string {
	return "# My stall is open\\n\\nGraded by Apprentice.\\n"
}
`;
const MEASURE = (pkg) => `package measure

import apprentice "${pkg}"

// split returns what each guest owes, rounded up.
func split(total, guests int) int {
	return 0 // your code here
}

func init(cur realm) {
	apprentice.Pour(cross(cur), split)
}

func Render(_ string) string {
	return "# My measure\\n\\nGraded by Apprentice.\\n"
}
`;

async function lessonView(n) {
  if (!(n >= 1 && n <= 4)) return homeView();
  const ls = LESSONS[n - 1];
  app.innerHTML = `
  <div class="lesson">
    <article>
      <p class="crumbs"><a href="#/learn">Lessons</a> / Lesson ${n} of 4 · ${ls.mins} min</p>
      <h1>${ls.title}</h1>
      <p class="lede">You will learn ${ls.skill}.</p>
      <div data-art="${n}" class="lesson-art-slot"></div>
      <div id="body"></div>
      <nav class="pager" aria-label="Lessons">
        ${n > 1 ? `<a class="btn btn-ghost" href="#/lesson/${n - 1}">← Lesson ${n - 1}</a>` : "<span></span>"}
        ${n < 4 ? `<a class="btn btn-ghost" href="#/lesson/${n + 1}">Lesson ${n + 1} →</a>` : `<a class="btn btn-ghost" href="#/class">Meet the class →</a>`}
      </nav>
    </article>
    <aside class="side">
      <div class="panel" id="status"></div>
      <div class="panel"><h3>Prefer the command line?</h3><p class="hint">Every lesson also works with <code>gnokey</code>. The steps are on the <a href="${realmURL}:lesson/${n}" rel="noopener">realm's own page</a>.</p></div>
    </aside>
  </div>`;
  paintArt().then(() => {
    const slot = $(".lesson-art-slot img");
    if (slot) slot.className = "lesson-art";
  });
  renderStatus(n);
  const body = $("#body");
  if (n === 1) lesson1(body);
  if (n === 2) lessonDeploy(body, 2, "stall", STALL(PKG), false);
  if (n === 3) lessonDeploy(body, 3, "measure", MEASURE(PKG), true);
  if (n === 4) await lesson4(body);
}

function renderStatus(n) {
  const s = $("#status");
  if (!s) return;
  const l = wallet.learner;
  const list = `<ol class="progress-list">${LESSONS.map((ls, i) => {
    const done = l?.passed?.[i] > 0;
    return `<li class="${done ? "done" : ""} ${i + 1 === n ? "here" : ""}"><span class="dot" aria-hidden="true">${done ? "✓" : i + 1}</span><a href="#/lesson/${i + 1}">${ls.title}</a>${done ? '<span class="sr">, passed</span>' : ""}</li>`;
  }).join("")}</ol>`;
  if (!wallet.address) {
    s.innerHTML = `<h3>Your progress</h3>${list}<p class="hint">Connect your wallet to take the lessons. Nothing is sent without your approval.</p><button class="btn" id="c2">Connect Adena</button>`;
    $("#c2").onclick = () => connect().then(route);
    return;
  }
  const done = l?.passed?.[n - 1] > 0;
  s.innerHTML = `<h3>${done ? "✓ Lesson passed" : "Your progress"}</h3>${list}
    ${n < 4 ? `<a class="btn ${done ? "" : "btn-ghost"} btn-small" href="#/lesson/${n + 1}">Next lesson</a>` : `<a class="btn btn-small" href="#/u/${wallet.address}">See your medal</a>`}`;
}

function after(n) {
  refreshLearner().then(() => { renderBar(); renderStatus(n); });
}

function lesson1(body) {
  const current = wallet.learner?.enrolled ? wallet.learner.nick : "";
  body.innerHTML = `
    <p>Everything on gno.land happens through transactions: messages you sign with your wallet. Sign the tavern guestbook with a nickname. It calls <code>Enroll</code> on the grader.</p>
    <div class="panel">
      <div class="field">
        <div class="field-row"><label for="nick">Nickname</label><span class="counter" id="count">${current.length}/20</span></div>
        <input id="nick" type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="e.g. ada_lovelace" value="${esc(current)}" aria-describedby="nick-hint" />
        <p class="hint" id="nick-hint">2 to 20 letters, digits, _ or -.</p>
      </div>
      <button class="btn" id="go">Sign the guestbook</button>
      <div id="out" aria-live="polite"></div>
    </div>
    <p class="learned">The grader reads your address from <code>cur.Previous()</code>. Nobody else can sign for you.</p>`;
  const input = $("#nick");
  const hint = $("#nick-hint");
  const valid = () => /^[A-Za-z0-9_-]{2,20}$/.test(input.value.trim());
  input.addEventListener("input", () => {
    $("#count").textContent = `${input.value.length}/20`;
    if (input.getAttribute("aria-invalid") === "true" && valid()) {
      input.removeAttribute("aria-invalid");
      hint.classList.remove("err");
      hint.textContent = "2 to 20 letters, digits, _ or -.";
    }
  });
  input.addEventListener("keydown", (e) => e.key === "Enter" && $("#go").click());
  $("#go").onclick = async (e) => {
    const btn = e.currentTarget;
    if (!wallet.address && !(await connect())) return;
    const nick = input.value.trim();
    if (!valid()) {
      input.setAttribute("aria-invalid", "true");
      hint.classList.add("err");
      hint.textContent = nick.length < 2 ? "A nickname needs at least 2 characters." : "Only letters, digits, _ and - are allowed.";
      input.focus();
      return;
    }
    $("#out").innerHTML = "";
    try {
      const tx = await busy(btn, "Check your wallet…", () => callTx("Enroll", [nick]));
      after(1);
      show("#out", "ok", `<span>Welcome to the tavern, <b>${esc(nick)}</b>. Lesson 1 passed at block ${esc(tx.height || "")}. <a href="#/lesson/2">On to lesson 2 →</a></span>`);
    } catch (err) {
      show("#out", "bad", `<span>${esc(friendly(err.message))}</span>`);
    }
  };
}

// Turn raw chain and wallet errors into something a learner can act on.
function friendly(msg) {
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled the transaction in your wallet. Nothing was sent.";
  if (/insufficient/i.test(msg)) return "Your wallet doesn't have enough GNOT for the gas.";
  if (/not quite/i.test(msg)) return "Not quite. Read recipe.gno again, and use your own ticket.";
  if (/enroll|guestbook/i.test(msg)) return "Sign the guestbook (lesson 1) first.";
  return msg;
}

function show(sel, kind, html) {
  const el = $(sel);
  if (el) el.innerHTML = `<div class="result ${kind}">${html}</div>`;
}

function lessonDeploy(body, n, name, template, editable) {
  const intro = n === 2
    ? `<p>A realm is a Gno package with its own state. You will deploy one under your own address. When the chain activates it, its <code>init</code> hands in your homework.</p>
       <p>There is nothing to change in this one: read it, then deploy it.</p>`
    : `<p>The tavern splits every bill between its guests. Your realm hands the grader a function, <code>split</code>, and the grader tests it on a dozen bills, half of them picked at random, so memorised answers fail.</p>
       <div class="task">
         <h3>Your task</h3>
         <ol>
           <li>In the code below, find the line <code>return 0 // your code here</code>.</li>
           <li>Replace it so <code>split</code> returns what each guest owes: <code>total</code> divided by <code>guests</code>, <strong>rounded up</strong>. A bill of 101 for 4 guests is 26 each, not 25.</li>
           <li>Click <b>Practice run</b> to check it in your browser, free.</li>
           <li>When all 12 bills are green, click <b>Deploy and hand it in</b>.</li>
         </ol>
         <details><summary>Hint 1</summary><p>In Gno, as in Go, <code>101 / 4</code> is <code>25</code>: integer division rounds down. You need to round up.</p></details>
         <details><summary>Hint 2</summary><p>Adding <code>guests - 1</code> to the total before dividing tips any remainder over to the next whole number. Watch the bill of 0.</p></details>
         <details><summary>Show the answer</summary><p><code>return (total + guests - 1) / guests</code> <button class="btn btn-ghost btn-small" type="button" id="fill">Put it in the code</button></p></details>
       </div>`;
  body.innerHTML = `${intro}
    <div class="panel">
      <div class="field"><div class="field-row"><label for="code">${name}.gno</label><button class="copy" type="button" data-copy data-copy-from="#code" style="position:static">Copy</button></div>
        <textarea id="code" spellcheck="false" ${editable ? "" : "readonly"} aria-describedby="code-hint">${esc(template)}</textarea>
        <p class="hint" id="code-hint">${editable ? "Edit the line marked <code>// your code here</code>. Tab inserts a tab." : "Read-only. This realm is your homework as written."}</p></div>
      <div class="field"><label>Deploys to</label><div class="pathline"><span class="mono" id="path">Connect your wallet to see your path.</span><span id="path-copy"></span></div></div>
      <div class="actions-row">${editable ? '<button class="btn btn-ghost" id="try" type="button">Practice run</button>' : ""}<button class="btn" id="go">Deploy and hand it in</button></div>
      ${editable ? '<div id="practice" aria-live="polite"></div>' : ""}
      <div id="out" aria-live="polite"></div>
    </div>
    <p class="learned">${n === 2 ? "<code>cross(cur)</code> steps into another realm. There, <code>cur.Previous().PkgPath()</code> is your stall's path, which proves who wrote it." : "Your <code>split</code> ran as your realm's code: it cannot touch the grader's state, and the grader cannot touch yours."}</p>`;
  const code = $("#code");
  code.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && editable) { e.preventDefault(); code.setRangeText("\t", code.selectionStart, code.selectionEnd, "end"); }
  });
  let target = "";
  const pick = async () => {
    if (!wallet.address) return;
    $("#path").innerHTML = `<span class="skel inline" style="width:24ch"></span>`;
    for (let v = 0; v < 30; v++) {
      const p = `gno.land/r/${wallet.address}/${name}/v${v}`;
      if ((await packageState(p)) === "free") { target = p; break; }
    }
    $("#path").textContent = target || "No free version path found.";
    $("#path-copy").innerHTML = target ? copyButton(target) : "";
  };
  pick();
  if (wallet.learner?.passed?.[n - 1] > 0) show("#out", "ok", `<span>Already passed with <span class="mono">${esc(n === 2 ? wallet.learner.stall : wallet.learner.measure)}</span>.</span>`);
  else if (n === 3 && wallet.learner?.feedback?.includes("not yet")) show("#out", "bad", `<span>Last try: ${esc(wallet.learner.feedback)}</span>`);
  const fill = $("#fill");
  if (fill) fill.onclick = () => {
    code.value = code.value.replace(/return 0 \/\/ your code here/, "return (total + guests - 1) / guests");
    code.focus();
    showPractice(practice(code.value));
  };
  const tryBtn = $("#try");
  if (tryBtn) tryBtn.onclick = () => showPractice(practice(code.value));
  $("#go").onclick = async (e) => {
    const btn = e.currentTarget;
    if (!wallet.address && !(await connect())) return;
    if (n === 3 && /return 0 \/\/ your code here/.test(code.value)) {
      return show("#out", "bad", "<span>Finish <code>split</code> first: it still returns 0.</span>");
    }
    if (!target) await pick();
    if (!target) return show("#out", "bad", "<span>Could not find a free path.</span>");
    const gnomod = `module = "${target}"\ngno = "0.9"\n`;
    try {
      const tx = await busy(btn, "Check your wallet…", () =>
        deployTx(target, name, [{ name: "gnomod.toml", body: gnomod }, { name: `${name}.gno`, body: code.value }]));
      const submitted = target;
      target = "";
      pick();
      waitForGrade(n, submitted, tx);
    } catch (err) {
      show("#out", "bad", `<span>${esc(friendly(err.message))}</span>`);
    }
  };
}

function showPractice(r) {
  const el = $("#practice");
  if (r.error) {
    el.innerHTML = `<div class="result bad"><span><b>Can't run this yet.</b> ${esc(r.error)}</span></div>`;
    return;
  }
  const bad = r.results.find((x) => !x.ok);
  el.innerHTML = `<div class="practice">
    <div class="practice-head"><b>${r.ok ? "✓ All 12 bills right" : "✗ Not yet"}</b><span class="hint">Practice run in your browser. The chain gives the real grade.</span></div>
    <div class="bills">${r.results.map((x) => `<span class="bill ${x.ok ? "ok" : "bad"}" title="split(${x.t}, ${x.g}) = ${x.got ?? "panic"}, want ${x.want}"><span class="num">${x.t}÷${x.g}</span><b class="num">${x.ok ? x.got : "✗"}</b>${x.random ? '<i>random</i>' : ""}</span>`).join("")}</div>
    ${bad ? `<p class="practice-why">split(${bad.t}, ${bad.g}) ${bad.panic ? `panicked: ${esc(bad.panic)}` : `returned <b>${bad.got}</b>, but each guest owes <b>${bad.want}</b>`}.${bad.got != null && bad.got === Math.floor(bad.t / bad.g) && bad.got !== bad.want ? " That's rounded down; the tavern rounds up." : ""}</p>` : "<p class=\"practice-why\">Looks right. Deploy it and the chain will grade it for real.</p>"}
  </div>`;
}

async function waitForGrade(n, path, tx) {
  let alive = true;
  stopLoops.push(() => (alive = false));
  const started = Date.now();
  const status = (extra) => show("#out", "wait",
    `<span><b>Submitted at block ${esc(tx.height || "?")}.</b> gno.land's package approver checks every new package before it goes live, which usually takes a few minutes. Your grade appears the moment it does. <b>No need to deploy again</b>: you can leave this page and come back.
     ${NET.gpas ? `<a href="${NET.gpas}/?path=${encodeURIComponent(path)}" target="_blank" rel="noopener">Watch it in the queue</a>.` : ""} ${extra || ""}</span>`);
  status();
  while (alive) {
    await sleep(20000);
    const l = await refreshLearner().catch(() => null);
    const state = await packageState(path).catch(() => "");
    if (l?.passed?.[n - 1] > 0) {
      renderStatus(n);
      renderBar();
      return show("#out", "ok", `<span>Passed. ${esc(l.feedback)} ${n < 4 ? `<a href="#/lesson/${n + 1}">Next lesson →</a>` : ""}</span>`);
    }
    if (state === "live") {
      if (n === 3 && l?.feedback?.includes(path)) return show("#out", "bad", `<span>${esc(l.feedback)} Fix <code>split</code> and deploy again: it goes to the next version path.</span>`);
      return show("#out", "bad", "<span>Your realm is live but nothing was handed in. Check that its init calls the grader.</span>");
    }
    const mins = Math.round((Date.now() - started) / 60000);
    status(`<br/><span class="hint">${state === "parked" ? "In the queue" : "Waiting"} · ${mins < 1 ? "under a minute" : plural(mins, "minute", "minutes")} so far.</span>`);
  }
}

async function lesson4(body) {
  const l = wallet.learner;
  const ticket = l?.ticket;
  body.innerHTML = `
    <p>Gno code lives on chain as readable source. Anyone can check a realm before trusting it with their coins.</p>
    <p>The barkeep keeps a recipe for every ticket number. Open <a href="${realmURL}$source&file=recipe.gno" target="_blank" rel="noopener">recipe.gno</a> on gno.land and work out <code>Recipe(your ticket)</code>. Or ask the chain: read-only queries are free and need no wallet.</p>
    <div class="panel">
      <p class="hint" style="margin:0">Your ticket</p>
      <p class="ticket num">${ticket ?? "–"}</p>
      ${ticket == null ? `<p class="hint">Connect your wallet to see your ticket.</p>` : `<button class="btn btn-ghost btn-small" id="ask">Ask the chain: Recipe(${ticket})</button>`}
      <div id="q" style="margin-top:12px"></div>
      <div class="field" style="margin-top:16px"><label for="ans">Your answer</label>
        <input id="ans" type="text" autocomplete="off" spellcheck="false" placeholder="ingredient-ingredient-ingredient" /></div>
      <button class="btn" id="go">Hand it in</button>
      <div id="out" aria-live="polite"></div>
    </div>
    <p class="learned">Reading state is free: <code>vm/qeval</code> runs read-only code on any realm.</p>`;
  const ask = $("#ask");
  if (ask) ask.onclick = async () => {
    const cmd = `gnokey query vm/qeval -remote ${NET.rpc} -data '${PKG}.Recipe(${ticket})'`;
    const answer = await busy(ask, "Asking…", () => qeval(`Recipe(${ticket})`));
    $("#q").innerHTML = codebox(`${cmd}\n→ ${answer}`);
  };
  $("#ans").addEventListener("keydown", (e) => e.key === "Enter" && $("#go").click());
  $("#go").onclick = async (e) => {
    const btn = e.currentTarget;
    if (!wallet.address && !(await connect())) return;
    if (!wallet.learner?.enrolled) return show("#out", "bad", `<span>Sign the guestbook first. <a href="#/lesson/1">Lesson 1</a></span>`);
    const ans = $("#ans").value.trim();
    if (!ans) return show("#out", "bad", "<span>Type the recipe first.</span>");
    try {
      await busy(btn, "Check your wallet…", () => callTx("Taste", [ans]));
      after(4);
      show("#out", "ok", `<span>Passed. You read the recipe straight from the chain. <a href="#/u/${wallet.address}">See your medal →</a></span>`);
    } catch (err) {
      show("#out", "bad", `<span>${esc(friendly(err.message))}</span>`);
    }
  };
}

// ---------------------------------------------------------------- class, learner, judges

async function classView() {
  app.innerHTML = `<section class="section page-top"><header><span class="kicker">Live</span><h1>The class</h1><p>Everyone who signed the guestbook, newest first.</p></header><div id="t">${skelRows(5)}</div></section>`;
  const rows = await qjson("ClassJSON()");
  $("#t").innerHTML = rows.length
    ? `<table><thead><tr><th>#</th><th>Learner</th><th>Rank</th><th>Progress</th></tr></thead><tbody>${rows
        .map((r) => `<tr><td class="num">${r.n}</td><td><a href="#/u/${esc(r.addr)}">${esc(r.nick)}</a></td><td>${esc(r.rank || "–")}</td><td>${bar4(r.done)} <span class="num hint">${r.done}/4</span></td></tr>`)
        .join("")}</tbody></table>`
    : `<div class="empty"><p>The tavern is empty tonight.</p><a class="btn" href="#/lesson/1">Be the first</a></div>`;
}

async function learnerView(addr) {
  if (!/^g1[0-9a-z]{38}$/.test(addr || "")) return homeView();
  app.innerHTML = `<section class="page-top"><div class="profile"><span class="skel" style="width:160px;height:160px;border-radius:50%"></span><div style="flex:1">${skelRows(2)}</div></div></section>`;
  const seq = routeSeq;
  const [l, page] = await Promise.all([qjson(`LearnerJSON("${addr}")`), qrender(`u/${addr}`)]);
  if (seq !== routeSeq) return; // a newer page is showing; don't paint over it
  const medalSrc = (page.match(/!\[Medal:[^\]]*\]\((data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+)\)/) || [])[1];
  const medal = medalSrc ? `<img class="medal" src="${medalSrc}" alt="Medal: ${esc(l.rank || "visitor")}" />` : "";
  const mine = wallet.address === addr;
  if (!l.enrolled) {
    app.innerHTML = `<section class="page-top"><div class="profile">${medal}<div><h1>Not enrolled yet</h1><p class="mono">${esc(addr)}</p><a class="btn" href="#/lesson/1">Start lesson 1</a></div></div></section>`;
    return;
  }
  app.innerHTML = `<section class="page-top">
    <div class="profile">${medal}
      <div><span class="kicker">${mine ? "Your transcript" : "Transcript"}</span><h1>${esc(l.nick)}</h1>
        <div class="sub"><span class="tag">${esc(l.rank)}</span>${bar4(passedCount(l))}<span class="num">${passedCount(l)} of 4</span><span>· ticket <span class="num">${l.ticket}</span></span></div>
        <div class="pathline" style="margin-top:12px"><span class="mono">${esc(addr)}</span>${copyButton(addr)}</div></div></div>
    <div class="share-row"><p class="hint">The medal was drawn by the realm itself, on chain, from this learner's record.</p><div id="share" class="share"></div></div>
    <div class="grid" style="margin-top:24px">${LESSONS.map((ls, i) => `<div class="card"><span class="n">Lesson ${i + 1}</span><h3>${ls.title}</h3>
      <div class="meta"><span class="tag">${ls.tag}</span><span class="state ${l.passed[i] ? "done" : ""}">${l.passed[i] ? `✓ Block <span class="num">${l.passed[i].toLocaleString("en")}</span>` : "Not yet"}</span></div></div>`).join("")}</div>
    ${l.feedback ? `<div class="result ${/not yet/.test(l.feedback) ? "bad" : "ok"}" style="margin-top:24px"><span><strong>Grader:</strong> ${esc(l.feedback)}</span></div>` : ""}
    <p style="margin-top:24px">${l.stall ? `Stall: <a class="mono" href="${NET.web}${esc(l.stall.replace(/^gno\.land/, ""))}" rel="noopener">${esc(l.stall)}</a><br/>` : ""}
    ${l.measure ? `Measure: <a class="mono" href="${NET.web}${esc(l.measure.replace(/^gno\.land/, ""))}$source" rel="noopener">${esc(l.measure)}</a>` : ""}</p>
    <p><a href="${realmURL}:u/${esc(addr)}" rel="noopener">The same transcript, rendered by the realm on gno.land →</a></p></section>`;
  const share = $("#share");
  if (share && medalSrc) {
    const url = `${location.origin}${location.pathname}#/u/${addr}`;
    const text = mine
      ? `I'm a${/^[AEIOU]/.test(l.rank) ? "n" : ""} ${l.rank} on Apprentice: ${passedCount(l)} of 4 Gno lessons passed, graded by the chain itself. @_gnoland`
      : `${l.nick} is a${/^[AEIOU]/.test(l.rank) ? "n" : ""} ${l.rank} on Apprentice, the Gno course graded on chain. @_gnoland`;
    share.innerHTML = `<a class="btn btn-small" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}">Share on X</a>
      <button class="btn btn-ghost btn-small" type="button" id="dl">Download medal</button>`;
    $("#dl").onclick = () => downloadMedal(medalSrc, `apprentice-${l.nick}.png`);
  }
}

function downloadMedal(src, name) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 800;
    c.getContext("2d").drawImage(img, 0, 0, 800, 800);
    c.toBlob((b) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
  };
  img.onerror = () => toast("Could not draw the medal.");
  img.src = src;
}

async function judgesView() {
  app.innerHTML = `
  <section class="section page-top">
    <header><span class="kicker">For judges · 60 seconds · no wallet needed</span><h1>The chain grades the homework. Here is the proof.</h1>
      <p class="lede">Apprentice is a Gno course whose grader is a realm. Learners deploy real code under their own address, and the grader checks it on chain.</p></header>
    <ol class="steps3">
      <li><h3>Look at the grader</h3><p>One realm, rendered by gnoweb, with on-chain SVG art and a JSON API.</p><a href="${realmURL}" rel="noopener">Open the realm →</a></li>
      <li><h3>Read how it decides</h3><p><code>realmCaller</code> trusts only <code>cur.Previous().PkgPath()</code>: the namespace proves who deployed it.</p><a href="${realmURL}$source&file=apprentice.gno" rel="noopener">Read apprentice.gno →</a></li>
      <li><h3>Watch real grading</h3><p>Every row below is a hand-in recorded on chain, pass or fail, with the learner's realm.</p><a href="#" data-scroll="#feed">See the feed ↓</a></li>
    </ol>
  </section>
  <section class="section">
    <header><span class="kicker">Design</span><h2>What makes it Gno-native</h2></header>
    <div class="grid">
      <div class="card"><h3>Caller identity</h3><p>Homework counts only if it comes from a realm under the learner's own namespace. A wallet call, a foreign realm, or someone else's namespace is refused.</p></div>
      <div class="card"><h3>Functions across realms</h3><p>Lesson 3 hands the grader a closure. It runs as the learner's code, with the learner's storage authority, on cases derived from the block height.</p></div>
      <div class="card"><h3>Grading at activation</h3><p>Homework is handed in from <code>init</code>, so it is graded the moment the package approver activates it. Wrong answers are recorded, never panicked, so the package always activates.</p></div>
      <div class="card"><h3>Readable source as a lesson</h3><p>Lesson 4's answer is in the realm's own source, so learners practise reading code before trusting it.</p></div>
    </div>
  </section>
  <section class="section" id="feed">
    <header><span class="kicker">Live</span><h2>Live feed</h2><p>The last graded hand-ins, read from <code>FeedJSON()</code> just now.</p></header>
    <div id="f">${skelRows(4)}</div>
  </section>
  <section class="section">
    <header><span class="kicker">Trust nothing</span><h2>Verify it yourself</h2><p>Everything on this site comes from these read-only calls. Run them with gnokey.</p></header>
    ${codebox(`gnokey query vm/qeval -remote ${NET.rpc} -data '${PKG}.StatsJSON()'\ngnokey query vm/qeval -remote ${NET.rpc} -data '${PKG}.FeedJSON()'`)}
  </section>`;
  $("#f").innerHTML = feedTable(await qjson("FeedJSON()"));
}

// ---------------------------------------------------------------- boot

// In-page anchors (skip link, "see the feed") must not trigger the router.
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-scroll], a.skip");
  if (!a) return;
  e.preventDefault();
  const el = $(a.dataset.scroll || "#app");
  el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (el === app) app.focus();
});
window.addEventListener("hashchange", route);
(async () => {
  setupTheme();
  renderBar();
  pollHeight();
  setInterval(pollHeight, 15000);
  route();
  // Reconnect silently if the site is already trusted by Adena.
  if (window.adena) {
    try {
      const acc = await window.adena.GetAccount();
      if (acc.status === "success") {
        wallet.address = acc.data.address;
        await refreshLearner();
        renderBar();
        route();
      }
    } catch {}
  }
})();
