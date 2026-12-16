import { character } from "./avatar.js";

// Global leaderboard, stored in Supabase. The key below is the public one: it can
// only call the three functions in supabase.sql, never read or edit the tables.
const URL_BASE = "https://jzdxiydawuzbjztufyly.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_EsYqi7P8_FAaRuCAbshXPw_9S1O4Y_X";

export async function rpc(fn, body) {
  const res = await fetch(URL_BASE + fn, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message || "Couldn't reach the leaderboard.");
  return data;
}

// Replays the "new screen" animation on whatever was just drawn.
export function scene(el) {
  el.classList.remove("scene");
  void el.offsetWidth; // lets the same animation start again
  el.classList.add("scene");
}

export const playerName = () => localStorage.getItem("ffo-name");

// The secret is what proves this browser owns its name.
export function secret() {
  let id = localStorage.getItem("ffo-secret");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("ffo-secret", id);
  }
  return id;
}

export async function sendPick(date, index, athleteId) {
  if (!playerName()) return;
  await rpc("save_pick", { p_secret: secret(), p_date: date, p_index: index, p_athlete: athleteId });
}

export async function join(name, date, picks) {
  localStorage.setItem("ffo-name", await rpc("register", { p_secret: secret(), p_name: name }));
  // Send picks made before joining. Ones whose game has started are refused.
  const open = Object.entries(picks).filter(([, a]) => Date.parse(a.start) > Date.now());
  const sent = await Promise.allSettled(open.map(([i, a]) => sendPick(date, Number(i), a.id)));
  return sent.filter((s) => s.status === "rejected").length;
}

export function leaderboardPage({ app, esc, toast, date, picks }) {
  const month = new Date(`${date}T12:00`).toLocaleDateString([], { month: "long" });
  app.innerHTML = `
    <div class="qhead"><h1>Leaderboard</h1><p>Streak is days in a row with at least one pick. Scores update about every half hour.</p></div>
    <form class="tools join">
      <input class="search" name="name" maxlength="20" required placeholder="Your display name (public)" value="${esc(playerName() ?? "")}" aria-label="Display name">
      <button class="btn">${playerName() ? "Rename" : "Join"}</button>
    </form>
    <div class="tools">
      <button class="btn" data-month="${esc(date)}">${esc(month)}</button>
      <button class="btn btn--ghost" data-month="">All time</button>
    </div>
    <div class="board"></div>`;
  window.scrollTo(0, 0);

  const board = app.querySelector(".board");
  const tabs = [...app.querySelectorAll("[data-month]")];
  let wanted = date;

  async function show() {
    const asked = wanted;
    board.innerHTML = `<div class="note">Loading…</div>`;
    try {
      const rows = await rpc("leaderboard", { p_month: asked || null });
      if (asked !== wanted) return;
      board.innerHTML = rows.length
        ? `<table><thead><tr><th>#</th><th>Player</th><th>Correct</th><th>Best streak</th><th>Streak now</th></tr></thead><tbody>${rows
            .map(
              (r, i) =>
                `<tr class="${r.name === playerName() ? "me" : ""}"><td>${i + 1}</td><td class="who">${character(r.avatar ?? {}, "")}<span>${esc(r.name)}</span></td><td>${r.correct}</td><td>${r.best_streak}</td><td>${r.current_streak}</td></tr>`,
            )
            .join("")}</tbody></table>`
        : `<div class="note">No one is on the board yet. Join and make a pick.</div>`;
    } catch (error) {
      board.innerHTML = `<div class="note">${esc(error.message)}</div>`;
    }
  }

  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      wanted = tab.dataset.month;
      tabs.forEach((t) => t.classList.toggle("btn--ghost", t !== tab));
      show();
    }),
  );

  app.querySelector(".join").addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = e.target.querySelector("button");
    button.disabled = true;
    try {
      const failed = await join(e.target.elements.name.value, date, picks);
      toast(failed ? `Saved your name. ${failed} pick(s) couldn't be added yet.` : `You're on as ${playerName()}`);
      button.textContent = "Rename";
      show();
    } catch (error) {
      toast(error.message);
    }
    button.disabled = false;
  });

  show();
}
