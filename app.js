import { scorePick } from "./score.js";
import { leaderboardPage, scene, sendPick } from "./board.js";
import { lockerPage } from "./locker.js";
import { ballPage } from "./ball.js";

const app = document.getElementById("app");
const toastEl = document.getElementById("toast");

let slate = null;
let picks = {}; // questionIndex -> athlete
const questionCache = {};

// Picks are kept in this browser only, one entry per game day.
const picksKey = () => `ffo-picks-${slate.gameDate}`;

function saveDay() {
  localStorage.setItem(picksKey(), JSON.stringify(picks));
  localStorage.setItem(
    `ffo-day-${slate.gameDate}`,
    JSON.stringify({ questions: slate.questions.map(({ id, prompt }) => ({ id, prompt })), events: slate.events }),
  );
}

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const started = (a) => Date.parse(a.start) <= Date.now();

// The data files are rewritten once a day, so always check for a newer copy.
async function getData(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("Couldn't load today's picks. Try again in a moment.");
  return res.json();
}

let toastTimer;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
}

// The drop-down behind the three lines in the top bar.
const burger = document.getElementById("burger");
const navmenu = document.getElementById("navmenu");

function showMenu(open) {
  navmenu.hidden = !open;
  burger.setAttribute("aria-expanded", String(open));
  if (!open) return;
  for (const link of navmenu.querySelectorAll("a")) link.classList.toggle("here", link.getAttribute("href") === location.hash);
}

burger.addEventListener("click", () => showMenu(navmenu.hidden));
document.addEventListener("click", (e) => {
  if (!burger.contains(e.target) && (!navmenu.contains(e.target) || e.target.closest("a"))) showMenu(false);
});
document.addEventListener("keydown", (e) => e.key === "Escape" && showMenu(false));
window.addEventListener("hashchange", () => showMenu(false));

async function load() {
  slate = await getData("data/slate.json");
  picks = JSON.parse(localStorage.getItem(picksKey()) || "{}");
  if (Object.keys(picks).length) saveDay();
  document.getElementById("topbar-date").textContent = new Date(`${slate.gameDate}T12:00`).toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

// First question without a pick, searching forward from `from`; null when all are picked.
function nextOpen(from = 0) {
  const n = slate.questions.length;
  for (let i = 0; i < n; i++) {
    const q = (from + i) % n;
    if (!picks[q]) return q;
  }
  return null;
}

function home() {
  const n = slate.questions.length;
  if (!n) {
    app.innerHTML = `<div class="note">No games to pick today. Check back tomorrow.</div>`;
    return;
  }
  const made = Object.keys(picks).length;
  const open = nextOpen();
  app.innerHTML = `
    <section class="hero">
      <h1>Make your<br>daily picks</h1>
      <p>${n} questions. Real games happening today. ${made} of ${n} picked.</p>
      <a class="btn btn--big" href="${open === null ? "#/summary" : `#/q/${open}`}">Daily Picks</a>
      <div class="menu">
        <a class="btn btn--ghost" href="#/summary">My results</a>
        <a class="btn btn--ghost" href="#/leaderboard">Leaderboard</a>
        <a class="btn btn--ghost" href="#/locker">Locker</a>
        <a class="btn" href="#/ball">Ball Knowledge</a>
      </div>
    </section>`;
}

function card(a, q, i) {
  const picked = picks[i]?.id === a.id;
  const locked = started(a);
  return `
    <article class="card card--${esc(a.tier)}${picked ? " card--picked" : ""}" data-name="${esc(`${a.name} ${a.team} ${a.teamName}`.toLowerCase())}">
      <div class="card-in">
        <div class="card-top"><span>${esc(a.position)}</span><img src="${esc(a.teamLogo)}" alt="" loading="lazy"></div>
        <img class="face" src="${esc(a.headshot)}" alt="" loading="lazy">
        <div class="card-name">${esc(a.name)}</div>
        <div class="card-team">${esc(a.teamName)} ${esc(a.opponent)}</div>
        <div class="stats">${a.stats
          .map((s, k) => `<div class="stat"><b>${esc(s)}</b><span>${esc(q.statLabels[k])}</span></div>`)
          .join("")}</div>
        <div class="card-time">${locked ? "Game started" : `Today ${time(a.start)}`}</div>
        <button class="btn" data-id="${esc(a.id)}" ${locked ? "disabled" : ""}>${picked ? "Picked" : locked ? "Locked" : "Pick"}</button>
      </div>
    </article>`;
}

async function question(i) {
  const meta = slate.questions[i];
  if (!meta) return (location.hash = "#/");
  if (!questionCache[i]) app.innerHTML = `<div class="note">Loading players…</div>`;
  const hash = location.hash;
  const q = (questionCache[i] ??= (await getData(`data/q${i}.json`)).question);
  if (location.hash !== hash) return; // the player moved on while this was loading

  app.innerHTML = `
    <div class="qhead">
      <div class="dots">${slate.questions
        .map((_, k) => `<a href="#/q/${k}" class="${k === i ? "now" : picks[k] ? "done" : ""}" aria-label="Question ${k + 1}"></a>`)
        .join("")}</div>
      <h1>${esc(meta.prompt)}</h1>
      <p>Question ${i + 1} of ${slate.questions.length} · ${esc(meta.hint)}</p>
    </div>
    <div class="tools">
      <input class="search" type="search" placeholder="Search player or team" aria-label="Search player or team">
      <a class="btn btn--ghost" href="#/summary">My picks</a>
    </div>
    <div class="grid">${q.athletes.map((a) => card(a, q, i)).join("")}</div>`;
  window.scrollTo(0, 0);

  const cards = [...app.querySelectorAll(".card")];
  app.querySelector(".search").addEventListener("input", (e) => {
    const term = e.target.value.trim().toLowerCase();
    cards.forEach((c) => (c.hidden = !c.dataset.name.includes(term)));
    cards.forEach((c) => (c.style.display = c.hidden ? "none" : ""));
  });

  app.querySelector(".grid").addEventListener("click", (e) => {
    const button = e.target.closest("button[data-id]");
    if (!button) return;
    const athlete = q.athletes.find((a) => a.id === button.dataset.id);
    if (started(athlete)) return toast(`${athlete.name}'s game has already started.`);
    if (picks[i] && picks[i].id !== athlete.id && started(picks[i])) {
      return toast("Your pick for this question is already locked in.");
    }
    picks[i] = athlete;
    saveDay();
    toast(`Picked ${athlete.name}`);
    sendPick(slate.gameDate, i, athlete.id).catch((error) => toast(`Leaderboard: ${error.message}`));
    const next = nextOpen(i + 1);
    location.hash = next === null ? "#/summary" : `#/q/${next}`;
  });
}

const LABELS = { won: "Correct", lost: "Missed", pending: "Waiting", void: "No result" };
const PAST_DAYS = 14;

// Today first, then earlier days that have saved picks.
function savedDays() {
  const past = Object.keys(localStorage)
    .filter((k) => k.startsWith("ffo-day-"))
    .map((k) => k.slice("ffo-day-".length))
    .filter((date) => date !== slate.gameDate)
    .sort()
    .reverse()
    .slice(0, PAST_DAYS)
    .map((date) => ({
      date,
      ...JSON.parse(localStorage.getItem(`ffo-day-${date}`)),
      picks: JSON.parse(localStorage.getItem(`ffo-picks-${date}`) || "{}"),
    }));
  return [{ date: slate.gameDate, questions: slate.questions, events: slate.events, picks }, ...past];
}

function pickRow(day, q, i) {
  const a = day.picks[i];
  const today = day.date === slate.gameDate;
  if (!a && !today) return "";
  const locked = a && started(a);
  let side = "";
  if (locked) side = `<span class="result" data-day="${esc(day.date)}" data-q="${i}">Checking…</span>`;
  else if (today) side = `<a class="btn btn--ghost" href="#/q/${i}">${a ? "Change" : "Pick"}</a>`;
  return `
    <div class="row">
      ${a ? `<img src="${esc(a.headshot)}" alt="">` : ""}
      <div><small>${esc(q.prompt)}</small><strong>${a ? `${esc(a.name)} · ${esc(a.team)} · ${time(a.start)}` : "No pick yet"}</strong></div>
      ${side}
    </div>`;
}

function summary() {
  const days = savedDays();
  app.innerHTML = `
    <div class="qhead"><h1>Your picks</h1><p>You can change a pick until that player's game starts. Results come from the real box scores.</p></div>
    <div class="picks">${days
      .map((day) => {
        const title = day.date === slate.gameDate ? "Today" : new Date(`${day.date}T12:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
        return `<h2>${esc(title)} <span class="score" data-score="${esc(day.date)}"></span></h2>${day.questions.map((q, i) => pickRow(day, q, i)).join("")}`;
      })
      .join("")}</div>`;
  window.scrollTo(0, 0);
  days.forEach(showResults);
}

async function showResults(day) {
  const cells = [...app.querySelectorAll(`.result[data-day="${day.date}"]`)];
  const scoreEl = app.querySelector(`[data-score="${day.date}"]`);
  const results = await Promise.all(
    cells.map(async (cell) => {
      const i = Number(cell.dataset.q);
      let r;
      try {
        r = await scorePick({ date: day.date, questionId: day.questions[i].id, pick: day.picks[i], events: day.events ?? [] });
      } catch {
        r = { result: "pending", text: "Couldn't check. Refresh to try again." };
      }
      cell.className = `result result--${r.result}`;
      cell.innerHTML = `<b>${LABELS[r.result]}</b><small>${esc(r.text)}</small>`;
      return r.result;
    }),
  );
  const decided = results.filter((r) => r === "won" || r === "lost");
  if (decided.length) scoreEl.textContent = `${decided.filter((r) => r === "won").length} of ${decided.length} correct`;
}
async function route() {
  try {
    if (!slate) {
      app.innerHTML = `<div class="note">Loading today's slate…</div>`;
      await load();
    }
    if (location.hash === "#/daily") {
      const open = slate.questions.length ? nextOpen() : null;
      return location.replace(!slate.questions.length ? "#/" : open === null ? "#/summary" : `#/q/${open}`);
    }
    const match = location.hash.match(/^#\/q\/(\d+)$/);
    if (match) await question(Number(match[1]));
    else if (location.hash === "#/summary") summary();
    else if (location.hash.startsWith("#/ball")) ballPage({ app, esc, toast, date: slate.gameDate, picks });
    else if (location.hash === "#/locker") await lockerPage({ app, esc, toast, date: slate.gameDate, picks });
    else if (location.hash === "#/leaderboard") leaderboardPage({ app, esc, toast, date: slate.gameDate, picks });
    else home();
    scene(app);
  } catch (error) {
    app.innerHTML = `<div class="note">${esc(error.message)}<br><br><button class="btn" onclick="location.reload()">Try again</button></div>`;
  }
}

window.addEventListener("hashchange", route);
route();
