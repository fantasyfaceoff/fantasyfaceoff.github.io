// Ball Knowledge: a take-turns naming game for 2 to 6 players. The database runs
// the turns and the clock (ball.sql); this page shows them and sends answers.
import { character } from "./avatar.js";
import { join, playerName, rpc, secret } from "./board.js";

const TURN = 15;
let session = 0; // bumped on every visit so an old page stops checking for updates

const call = (fn, extra) => rpc(fn, { p_secret: secret(), ...extra });

export function ballPage({ app, esc, toast, date, picks }) {
  const mine = ++session;
  const code = location.hash.match(/^#\/ball\/([A-Za-z]{4})$/)?.[1].toUpperCase();
  const here = location.hash;
  const alive = () => mine === session && location.hash === here;
  window.scrollTo(0, 0);
  if (!code) return menu();
  if (!playerName()) return menu(code);
  room(code);

  function menu(invite) {
    app.innerHTML = `
      <div class="qhead"><h1>Ball Knowledge</h1><p>Take turns naming athletes. ${TURN} seconds a turn, 2 hearts, last one standing wins.</p></div>
      <div class="ball-menu">
        ${playerName() ? `<p class="mystats">Playing as <b>${esc(playerName())}</b></p>` : ""}
        <form class="ball-form">
          ${playerName() ? "" : `<input class="search" name="who" maxlength="20" required placeholder="Display name (public)" aria-label="Display name">`}
          ${invite ? `<button class="btn btn--big" value="join">Join lobby ${invite}</button>` : `
          <button class="btn btn--big" value="host">Host a game</button>
          <p class="mystats">or join a friend's</p>
          <input class="search ball-code" name="code" maxlength="4" placeholder="Code" aria-label="Lobby code" autocomplete="off">
          <button class="btn btn--ghost" value="join">Join</button>`}
        </form>
      </div>
      ${invite ? "" : `
      <div class="qhead"><h2>Most wins</h2></div>
      <div class="tools">
        <button class="btn" data-month="${esc(date)}">${esc(new Date(`${date}T12:00`).toLocaleDateString([], { month: "long" }))}</button>
        <button class="btn btn--ghost" data-month="">All time</button>
      </div>
      <div class="board"></div>`}`;
    if (!invite) leaders();
    const form = app.querySelector("form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const action = e.submitter?.value ?? (form.elements.code?.value ? "join" : "host");
      const wanted = invite ?? form.elements.code.value.trim().toUpperCase();
      if (action === "join" && wanted.length !== 4) return toast("Enter the 4 letter code.");
      const buttons = [...form.querySelectorAll("button")];
      buttons.forEach((b) => (b.disabled = true));
      try {
        if (!playerName()) await join(form.elements.who.value, date, picks);
        const got = action === "host" ? await call("bk_host") : await call("bk_join", { p_code: wanted });
        if (!alive()) return;
        if (location.hash === `#/ball/${got}`) ballPage({ app, esc, toast, date, picks });
        else location.hash = `#/ball/${got}`;
      } catch (error) {
        toast(error.message);
        buttons.forEach((b) => (b.disabled = false));
      }
    });
  }

  function leaders() {
    const board = app.querySelector(".board");
    const tabs = [...app.querySelectorAll("[data-month]")];
    let wanted = date;

    async function show() {
      const asked = wanted;
      board.innerHTML = `<div class="note">Loading…</div>`;
      try {
        const rows = await rpc("bk_leaders", { p_month: asked || null });
        if (asked !== wanted) return;
        board.innerHTML = rows.length
          ? `<table><thead><tr><th>#</th><th>Player</th><th>Wins</th></tr></thead><tbody>${rows
              .map(
                (r, i) =>
                  `<tr class="${r.name === playerName() ? "me" : ""}"><td>${i + 1}</td><td class="who">${character(r.avatar ?? {}, "")}<span>${esc(r.name)}</span></td><td>${r.wins}</td></tr>`,
              )
              .join("")}</tbody></table>`
          : `<div class="note">No wins yet. Host a game and take the top spot.</div>`;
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
    show();
  }

  async function room(code) {
    let state = null;
    let view = "";
    let drawn = "";
    let ends = 0;
    let turnNo = -1;
    app.innerHTML = `<div class="note">Joining lobby ${code}…</div>`;
    try {
      await call("bk_join", { p_code: code });
    } catch (error) {
      if (!alive()) return;
      app.innerHTML = `<div class="note">${esc(error.message)}<br><br><a class="btn" href="#/ball">Back</a></div>`;
      return;
    }

    const clock = setInterval(() => {
      if (!alive()) return clearInterval(clock);
      const bar = app.querySelector(".timer i");
      if (!bar) return;
      const left = Math.max(0, (ends - Date.now()) / 1000);
      bar.style.width = `${Math.min(100, (left / TURN) * 100)}%`;
      bar.classList.toggle("low", left <= 5);
      app.querySelector(".seconds").textContent = Math.min(TURN, Math.ceil(left));
    }, 100);

    async function refresh() {
      const next = await call("bk_state", { p_code: code });
      if (!alive()) return;
      state = next;
      render();
    }

    while (alive()) {
      try {
        await refresh();
      } catch (error) {
        if (alive()) toast(error.message);
      }
      if (alive() && !state) {
        app.innerHTML = `<div class="note">That lobby has closed.<br><br><a class="btn" href="#/ball">Back</a></div>`;
        return;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }

    function seats(circle) {
      const n = state.players.length;
      return state.players
        .map((p, i) => {
          // first player at the top, the rest clockwise
          const a = (i / n) * 2 * Math.PI - Math.PI / 2;
          const at = circle ? `style="left:${50 + 39 * Math.cos(a)}%;top:${50 + 35 * Math.sin(a)}%"` : "";
          const hearts = state.status === "lobby" ? "" : `<span class="hearts">${"❤️".repeat(p.hearts)}${"🖤".repeat(2 - p.hearts)}</span>`;
          return `<div class="seat${p.turn ? " seat--turn" : ""}${p.hearts ? "" : " seat--out"}" ${at}>
            ${character(p.avatar ?? {}, p.name)}
            <b>${esc(p.name)}${p.me ? " (you)" : ""}</b>
            ${p.leader && state.status === "lobby" ? "<small>Leader</small>" : ""}${hearts}
          </div>`;
        })
        .join("");
    }

    function build() {
      const leave = `<button class="btn btn--ghost" data-do="leave">Leave</button>`;
      if (state.status === "playing") {
        app.innerHTML = `
          <div class="qhead"><h1 class="prompt"></h1></div>
          <div class="timer"><i></i></div>
          <div class="arena"><div class="ring"><span class="seconds"></span><span class="whose"></span></div><div class="seats"></div></div>
          <form class="ball-answer">
            <input class="search" name="answer" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Your answer">
            <button class="btn">Answer</button>
          </form>
          <p class="wrong" role="alert"></p>
          <ul class="feed"></ul>
          <div class="tools">${leave}</div>`;
        app.querySelector("form").addEventListener("submit", send);
      } else if (state.status === "over") {
        app.innerHTML = `
          <div class="qhead"><h1>${state.winner ? `${esc(state.winner)} wins!` : "Game over"}</h1></div>
          <div class="seats seats--row"></div>
          <ul class="feed"></ul>
          <div class="tools"><button class="btn" data-do="again">Play again</button><p class="mystats wait">Waiting for the leader…</p>${leave}</div>`;
      } else {
        app.innerHTML = `
          <div class="qhead"><p>Lobby code</p><h1 class="code">${code}</h1><p class="count"></p></div>
          <div class="seats seats--row"></div>
          <div class="tools">
            <button class="btn" data-do="start">Start game</button>
            <button class="btn btn--ghost" data-do="addbot">Add bot</button>
            <button class="btn btn--ghost" data-do="removebot">Remove bot</button>
            <p class="mystats wait">Waiting for the leader to start…</p>
            <button class="btn btn--ghost" data-do="copy">Copy invite link</button>
            ${leave}
          </div>`;
      }
      app.querySelectorAll("[data-do]").forEach((b) => b.addEventListener("click", () => act(b.dataset.do)));
    }

    function render() {
      if (!state) return;
      if (state.status !== view) {
        view = state.status;
        drawn = "";
        turnNo = -1;
        build();
      }
      const players = JSON.stringify(state.players);
      if (players !== drawn) {
        drawn = players;
        app.querySelector(".seats").innerHTML = seats(view === "playing");
      }
      const leader = state.leader;
      app.querySelectorAll('[data-do="start"], [data-do="again"]').forEach((b) => (b.style.display = leader ? "" : "none"));
      const wait = app.querySelector(".wait");
      if (wait) wait.style.display = leader ? "none" : "";
      const start = app.querySelector('[data-do="start"]');
      if (start) start.disabled = state.players.length < 2;
      const add = app.querySelector('[data-do="addbot"]');
      if (add) {
        const bots = state.players.filter((p) => p.bot).length;
        add.style.display = leader ? "" : "none";
        add.disabled = state.players.length >= 6 || bots >= 5;
        app.querySelector('[data-do="removebot"]').style.display = leader && bots ? "" : "none";
      }
      const count = app.querySelector(".count");
      if (count) count.textContent = `${state.players.length} of 6 players${state.players.length < 2 ? " · need at least 2" : ""}${state.players.some((p) => p.bot) ? " · games with bots don't count for the leaderboard" : ""}`;
      const feed = app.querySelector(".feed");
      if (feed) feed.innerHTML = [...state.log].reverse().map((l) => `<li class="${l.kind}">${esc(l.text)}</li>`).join("");
      if (view !== "playing") return;

      app.querySelector(".prompt").textContent = state.prompt;
      const turn = state.players.find((p) => p.turn);
      const input = app.querySelector('[name="answer"]');
      const me = turn?.me ?? false;
      if (state.turnNo !== turnNo) {
        turnNo = state.turnNo;
        ends = Date.now() + state.left * 1000;
        input.value = "";
        app.querySelector(".wrong").textContent = "";
        input.disabled = !me;
        input.placeholder = me ? "First and last name" : `${turn?.name ?? "Someone"} is thinking…`;
        app.querySelector(".ball-answer button").disabled = !me;
        app.querySelector(".whose").textContent = me ? "Your turn!" : `${turn?.name ?? ""}'s turn`;
        if (me) input.focus();
      }
    }

    async function send(e) {
      e.preventDefault();
      const input = e.target.elements.answer;
      const answer = input.value.trim();
      if (!answer || input.disabled) return;
      try {
        const result = await call("bk_answer", { p_code: code, p_answer: answer });
        if (!alive()) return;
        if (!result.ok) {
          app.querySelector(".wrong").textContent = result.reason;
          input.select();
          return;
        }
        input.value = "";
        await refresh();
      } catch (error) {
        toast(error.message);
      }
    }

    async function act(what) {
      try {
        if (what === "copy") {
          await navigator.clipboard.writeText(location.href);
          return toast("Invite link copied");
        }
        if (what === "leave") {
          await call("bk_leave", { p_code: code });
          location.hash = "#/ball";
          return;
        }
        const fns = { start: "bk_start", again: "bk_again", addbot: "bk_add_bot", removebot: "bk_remove_bot" };
        await call(fns[what], { p_code: code });
        await refresh();
      } catch (error) {
        toast(error.message);
      }
    }
  }
}
