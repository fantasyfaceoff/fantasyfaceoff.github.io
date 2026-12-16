// Ball Knowledge: a take-turns naming game for 2 to 6 players. The database runs
// the turns and the clock (ball.sql); this page shows them and sends answers.
import { character } from "./avatar.js";
import { join, playerName, rpc, scene, secret } from "./board.js";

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
      <div class="qhead" id="wins"><h2>Most wins</h2></div>
      <div class="tools">
        <button class="btn" data-month="${esc(date)}">${esc(new Date(`${date}T12:00`).toLocaleDateString([], { month: "long" }))}</button>
        <button class="btn btn--ghost" data-month="">All time</button>
      </div>
      <div class="board"></div>`}`;
    if (!invite) leaders();
    if (location.hash === "#/ball-wins") app.querySelector("#wins")?.scrollIntoView({ behavior: "smooth" });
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
    let logged = "";
    let holdUntil = 0; // keeps the last hit on screen before the winner screen
    const seen = new Map(); // name -> { el, saidN, hearts }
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

    // Seats are updated in place so their animations are not restarted every second.
    function drawSeats() {
      const box = app.querySelector(".seats");
      const circle = view === "playing";
      const n = state.players.length;
      box.querySelectorAll(".open").forEach((e) => e.remove());
      for (const [name, old] of seen) {
        if (!state.players.some((p) => p.name === name)) {
          old.el.remove();
          seen.delete(name);
        }
      }
      state.players.forEach((p, i) => {
        let s = seen.get(p.name);
        if (!s || s.el.parentNode !== box) {
          const el = document.createElement("div");
          el.className = "seat seat--new";
          el.innerHTML = `<div class="body" style="animation-delay:${-i * 0.45}s"></div><b></b><small></small><span class="hearts"></span><div class="said"></div>`;
          el.addEventListener("animationend", (e) => e.animationName === "seat-in" && el.classList.remove("seat--new"));
          box.append(el);
          s = { el, saidN: p.saidN, hearts: p.hearts, look: "" };
          seen.set(p.name, s);
        }
        const el = s.el;
        const look = JSON.stringify(p.avatar ?? {});
        if (look !== s.look) {
          s.look = look;
          el.querySelector(".body").innerHTML = character(p.avatar ?? {}, p.name);
        }
        if (circle) {
          // first player at the top, the rest clockwise
          const a = (i / n) * 2 * Math.PI - Math.PI / 2;
          el.style.left = `${50 + 39 * Math.cos(a)}%`;
          el.style.top = `${50 + 35 * Math.sin(a)}%`;
        }
        el.classList.toggle("seat--turn", p.turn);
        el.classList.toggle("seat--out", !p.hearts);
        el.classList.toggle("seat--winner", view === "over" && p.name === state.winner);
        el.querySelector("b").textContent = `${p.name}${p.me ? " (you)" : ""}`;
        el.querySelector("small").textContent = p.leader && view === "lobby" ? "Leader" : "";
        el.querySelector(".hearts").textContent = view === "lobby" ? "" : "❤️".repeat(p.hearts) + "🖤".repeat(2 - p.hearts);
        const said = el.querySelector(".said");
        said.textContent = view === "lobby" || !p.said ? "" : p.said;
        said.className = `said ${p.saidOk ? "said--ok" : "said--no"}`;

        if (p.hearts < s.hearts) hit(el, "hurt", "💔");
        else if (p.saidN !== s.saidN && p.said) hit(el, p.saidOk ? "right" : "wrongly", p.saidOk ? "✔" : "✖");
        s.saidN = p.saidN;
        s.hearts = p.hearts;
      });
      if (view === "lobby") {
        for (let i = n; i < 6; i++) box.insertAdjacentHTML("beforeend", `<div class="seat open"><div class="hole">+</div><b>Open</b></div>`);
      }
    }

    // The show when someone is right or wrong: stamp, shockwave, sparks and a flash.
    function hit(el, kind, mark) {
      el.classList.remove("hit--right", "hit--wrongly", "hit--hurt");
      void el.offsetWidth;
      el.classList.add(`hit--${kind}`);
      const fx = document.createElement("div");
      fx.className = `burst burst--${kind}`;
      const sparks = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * 2 * Math.PI;
        const d = 55 + Math.random() * 45;
        return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px"></i>`;
      }).join("");
      fx.innerHTML = `<span class="wave"></span><span class="stamp">${mark}</span>${sparks}`;
      el.append(fx);
      const flash = document.createElement("div");
      flash.className = `flash flash--${kind}`;
      app.append(flash);
      setTimeout(() => {
        fx.remove();
        flash.remove();
        el.classList.remove(`hit--${kind}`);
      }, 1200);
    }

    function confetti() {
      return `<div class="confetti">${Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${(-Math.random() * 4).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2).toFixed(2)}s;background:hsl(${(i * 47) % 360} 90% 62%)"></i>`).join("")}</div>`;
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
          ${state.winner ? confetti() : ""}
          <div class="qhead"><h1 class="winner">${state.winner ? `${esc(state.winner)} wins!` : "Game over"}</h1></div>
          <div class="seats seats--row"></div>
          <ul class="feed"></ul>
          <div class="tools"><button class="btn" data-do="again">Play again</button><p class="mystats wait">Waiting for the leader…</p>${leave}</div>`;
      } else {
        app.innerHTML = `
          <div class="floaters">${["🏀", "🏈", "⚾", "🏒", "🏀", "⚾", "🏈", "🏒"].map((b, i) => `<i style="left:${4 + i * 12.5}%;animation-delay:${-i * 1.7}s;animation-duration:${9 + (i % 3) * 3}s">${b}</i>`).join("")}</div>
          <div class="qhead"><p>Lobby code</p><h1 class="code">${[...code].map((c, i) => `<span style="animation-delay:${i * 0.15}s">${c}</span>`).join("")}</h1><p class="count"></p></div>
          <div class="seats seats--row"></div>
          <div class="levels" role="group" aria-label="Question difficulty">
            <button class="btn" data-do="easy">Easy</button>
            <button class="btn" data-do="hard">Hard</button>
          </div>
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
      seen.clear();
      logged = "";
      window.scrollTo(0, 0);
      scene(app);
    }

    function render() {
      if (!state) return;
      if (view === "playing" && state.status === "over") {
        if (!holdUntil) {
          holdUntil = Date.now() + 1500;
          drawSeats();
          app.querySelector('[name="answer"]').disabled = true;
        }
        if (Date.now() < holdUntil) return;
      }
      if (state.status !== view) {
        view = state.status;
        holdUntil = 0;
        drawn = "";
        turnNo = -1;
        build();
      }
      const players = JSON.stringify(state.players);
      if (players !== drawn) {
        drawn = players;
        drawSeats();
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
      app.querySelectorAll('[data-do="easy"], [data-do="hard"]').forEach((b) => {
        const picked = (state.level ?? "easy") === b.dataset.do;
        b.classList.toggle("btn--ghost", !picked);
        b.setAttribute("aria-pressed", String(picked));
        b.disabled = !leader;
      });
      const count = app.querySelector(".count");
      if (count) count.textContent = `${state.players.length} of 6 players${state.players.length < 2 ? " · need at least 2" : ""}${state.players.some((p) => p.bot) ? " · games with bots don't count for the leaderboard" : ""}`;
      const feed = app.querySelector(".feed");
      const log = JSON.stringify(state.log);
      if (feed && log !== logged) {
        logged = log;
        feed.innerHTML = [...state.log].reverse().map((l) => `<li class="${l.kind}">${esc(l.text)}</li>`).join("");
      }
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
          input.animate([{ translate: "0" }, { translate: "-10px" }, { translate: "10px" }, { translate: "-6px" }, { translate: "0" }], 350);
          await refresh();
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
        if (what === "easy" || what === "hard") await call("bk_set_level", { p_code: code, p_level: what });
        else await call(fns[what], { p_code: code });
        await refresh();
      } catch (error) {
        toast(error.message);
      }
    }
  }
}
