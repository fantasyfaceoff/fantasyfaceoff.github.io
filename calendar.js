// "My results": a calendar of the days you played, and a page for each day.
// Picks and scores live in this browser; only the comparison asks the database.
import { scorePick } from "./score.js";
import { rpc } from "./board.js";

const LABELS = { won: "✔ Right", lost: "✖ Wrong", pending: "Waiting", void: "No result" };
const read = (key) => JSON.parse(localStorage.getItem(key) || "null");
const asDate = (date) => new Date(`${date}T12:00`);

let month = null; // "YYYY-MM" on screen, remembered while moving between pages

// Everything saved about a day, or null if you made no picks then.
function loadDay(date, { slate, picks }) {
  if (date === slate.gameDate) return { date, questions: slate.questions, events: slate.events, picks };
  const day = read(`ffo-day-${date}`);
  const made = read(`ffo-picks-${date}`);
  return day && made && Object.keys(made).length ? { date, ...day, picks: made } : null;
}

// Results for one day's picks. Decided ones are remembered so they're only checked once.
async function scoreDay(day, started, onResult = () => {}) {
  const key = `ffo-res-${day.date}`;
  const saved = read(key) ?? {};
  const results = await Promise.all(
    Object.entries(day.picks).map(async ([index, pick]) => {
      const i = Number(index);
      let r = saved[i]?.pick === pick.id ? saved[i] : null;
      if (!r) {
        try {
          r = started(pick)
            ? await scorePick({ date: day.date, questionId: day.questions[i].id, pick, events: day.events ?? [] })
            : { result: "pending", text: "Game hasn't started" };
        } catch {
          r = { result: "pending", text: "Couldn't check. Refresh to try again." };
        }
        if (r.result !== "pending") saved[i] = { ...r, pick: pick.id };
      }
      onResult(i, r);
      return r.result;
    }),
  );
  if (Object.keys(saved).length) localStorage.setItem(key, JSON.stringify(saved));
  return {
    right: results.filter((r) => r === "won").length,
    waiting: results.filter((r) => r === "pending").length,
    made: results.length,
    total: day.questions.length,
  };
}

export function calendarPage(ctx) {
  const { app, slate, picks, started } = ctx;
  const today = slate.gameDate;
  const played = Object.keys(localStorage)
    .filter((k) => k.startsWith("ffo-day-"))
    .map((k) => k.slice("ffo-day-".length))
    .filter((date) => date !== today && loadDay(date, ctx));
  if (Object.keys(picks).length) played.push(today);
  played.sort();

  const last = today.slice(0, 7);
  const first = (played[0] ?? today).slice(0, 7);
  month ??= last;
  if (month < first || month > last) month = last;

  const [y, m] = month.split("-").map(Number);
  const blanks = new Date(y, m - 1, 1).getDay();
  const length = new Date(y, m, 0).getDate();
  const cells = Array.from({ length }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    const mine = played.includes(date);
    const cls = `day${mine ? " day--played" : ""}${date === today ? " day--today" : ""}`;
    const inside = `<span>${i + 1}</span><b data-score="${date}">${mine ? "…" : date === today ? "Play" : ""}</b>`;
    return mine || (date === today && slate.questions.length)
      ? `<a class="${cls}" href="#/day/${date}">${inside}</a>`
      : `<div class="${cls}">${inside}</div>`;
  });

  app.innerHTML = `
    <div class="qhead"><h1>My results</h1><p>Tap a day to see your picks and how you stacked up.</p></div>
    <div class="cal">
      <div class="cal-head">
        <button class="btn btn--ghost" data-step="-1" aria-label="Previous month" ${month <= first ? "disabled" : ""}>‹</button>
        <h2>${new Date(y, m - 1, 1).toLocaleDateString([], { month: "long", year: "numeric" })}</h2>
        <button class="btn btn--ghost" data-step="1" aria-label="Next month" ${month >= last ? "disabled" : ""}>›</button>
      </div>
      <div class="cal-grid">
        ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => `<small>${d}</small>`).join("")}
        ${"<i></i>".repeat(blanks)}${cells.join("")}
      </div>
    </div>`;
  window.scrollTo(0, 0);

  app.querySelectorAll("[data-step]").forEach((button) =>
    button.addEventListener("click", () => {
      const next = new Date(y, m - 1 + Number(button.dataset.step), 1);
      month = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
      calendarPage(ctx);
    }),
  );

  for (const date of played.filter((d) => d.startsWith(month))) {
    scoreDay(loadDay(date, ctx), started).then(({ right, waiting, total }) => {
      const cell = app.querySelector(`.cal [data-score="${date}"]`);
      if (!cell) return;
      cell.textContent = `${right}/${total}`;
      cell.parentElement.classList.toggle("day--waiting", waiting > 0);
      cell.parentElement.title = waiting ? `${waiting} still waiting on results` : "";
    });
  }
}

export async function dayPage(ctx, date) {
  const { app, slate, esc, time, started } = ctx;
  const day = loadDay(date, ctx);
  if (!day) return location.replace("#/summary");
  const today = date === slate.gameDate;
  month = date.slice(0, 7);

  const rows = day.questions.map((q, i) => {
    const a = day.picks[i];
    if (!a && !today) return "";
    const open = today && !(a && started(a));
    const side = open
      ? `<a class="btn btn--ghost" href="#/q/${i}">${a ? "Change" : "Pick"}</a>`
      : `<span class="result" data-q="${i}">Checking…</span>`;
    return `
      <div class="row">
        ${a ? `<img src="${esc(a.headshot)}" alt="">` : ""}
        <div><small>${esc(q.prompt)}</small><strong>${a ? `${esc(a.name)} · ${esc(a.team)} · ${time(a.start)}` : "No pick yet"}</strong></div>
        ${side}
      </div>`;
  });

  const title = asDate(date).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  app.innerHTML = `
    <div class="qhead"><h1>${esc(today ? "Today" : title)}</h1>
      ${today ? "<p>You can change a pick until that player's game starts.</p>" : ""}</div>
    <div class="standing" aria-live="polite"><b class="standing-score"></b><p class="standing-rank">Checking your results…</p></div>
    <div class="picks">${rows.join("")}</div>
    <div class="tools"><a class="btn btn--ghost" href="#/summary">← Calendar</a></div>`;
  window.scrollTo(0, 0);

  const here = location.hash;
  const summary = await scoreDay(day, started, (i, r) => {
    const cell = location.hash === here && app.querySelector(`.result[data-q="${i}"]`);
    if (!cell) return;
    cell.className = `result result--${r.result}`;
    cell.innerHTML = `<b>${LABELS[r.result]}</b><small>${esc(r.text)}</small>`;
    cell.closest(".row").classList.add(`row--${r.result}`);
  });
  if (location.hash !== here) return;

  const score = app.querySelector(".standing-score");
  const rank = app.querySelector(".standing-rank");
  if (!summary.made) {
    rank.textContent = "Make a pick to get on the board.";
    return;
  }
  score.textContent = `${summary.right}/${summary.total} right`;
  if (summary.waiting === summary.made) {
    rank.textContent = "Your ranking shows once results come in.";
    return;
  }
  try {
    const { others, beaten } = await rpc("day_standing", {
      p_secret: localStorage.getItem("ffo-secret"),
      p_date: date,
      p_correct: summary.right,
    });
    if (location.hash !== here) return;
    const share = others ? Math.round((beaten / others) * 100) : 0;
    rank.textContent = !others
      ? "No one else on the leaderboard played this day."
      : summary.waiting
        ? `So far you're beating ${share}% of players.`
        : `You beat ${share}% of players!`;
  } catch {
    if (location.hash === here) rank.textContent = "Couldn't compare with other players right now.";
  }
}
