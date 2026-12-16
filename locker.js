// The locker: the player's name, character, and the gear they've unlocked.
import { ITEMS, NEEDS, RARITY, SLOTS, character, defaultId, unlocked } from "./avatar.js";
import { join, playerName, rpc, secret } from "./board.js";

const CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const myLook = () => JSON.parse(localStorage.getItem("ffo-look") || "{}");
const storeLook = (look) => localStorage.setItem("ffo-look", JSON.stringify(look));

export async function lockerPage({ app, esc, toast, date, picks }) {
  app.innerHTML = `<div class="note">Opening your locker…</div>`;
  const hash = location.hash;

  let stats = null;
  let look = myLook();
  if (playerName()) {
    try {
      stats = await rpc("my_stats", { p_secret: secret() });
      if (stats) look = { ...look, ...stats.avatar };
    } catch (error) {
      toast(error.message);
    }
  }
  if (location.hash !== hash) return;
  storeLook(look);

  let slot = "jersey";

  function draw() {
    const name = playerName();
    app.innerHTML = `
      <div class="qhead"><h1>Locker</h1><p>${name ? "Earn new gear by making picks." : "Join with a display name to start unlocking gear."}</p></div>
      <div class="locker">
        <div class="player">
          <div class="player-name">${esc(name ?? "No name yet")}</div>
          ${character(look, "Your character")}
          <div class="tools">
            <button class="btn ${look.body === "girl" ? "btn--ghost" : ""}" data-body="boy">Boy</button>
            <button class="btn ${look.body === "girl" ? "" : "btn--ghost"}" data-body="girl">Girl</button>
          </div>
          ${name ? "" : `<form class="tools join"><input class="search" name="who" maxlength="20" required placeholder="Display name (public)" aria-label="Display name"><button class="btn">Join</button></form>`}
          ${stats ? `<p class="mystats">${stats.correct} correct · best day ${stats.best_day} · best streak ${stats.streak}</p>` : ""}
          ${saveCode(name)}
        </div>
        <div>
          <div class="tools">${SLOTS.map(([id, label]) => `<button class="btn ${id === slot ? "" : "btn--ghost"}" data-slot="${id}">${label}</button>`).join("")}</div>
          <div class="gear">${ITEMS[slot]
            .map((item) => {
              const open = unlocked(item, stats);
              const worn = (look[slot] ?? defaultId(slot, look)) === item.id;
              return `
                <button class="item rare${item.rare ?? 0}${worn ? " item--worn" : ""}" data-item="${item.id}" ${open ? "" : "disabled"}>
                  ${character({ ...look, [slot]: item.id }, item.name)}
                  <b>${esc(item.name)}</b>
                  ${item.need ? `<em>${RARITY[item.rare]}</em>` : ""}
                  <small>${worn ? "Equipped" : open ? "Tap to equip" : `🔒 ${NEEDS[item.need[0]](item.need[1])} (${Math.min(stats?.[item.need[0]] ?? 0, item.need[1])}/${item.need[1]})`}</small>
                </button>`;
            })
            .join("")}</div>
        </div>
      </div>`;

    app.querySelector(".restore").addEventListener("submit", async (e) => {
      e.preventDefault();
      // The code is the private key that proves a browser owns its name.
      const code = e.target.elements.code.value.trim().toLowerCase();
      if (!CODE.test(code)) return toast("That doesn't look like a save code.");
      try {
        const account = await rpc("restore_account", { p_secret: code });
        if (!account) return toast("No account has that code.");
        localStorage.setItem("ffo-secret", code);
        localStorage.setItem("ffo-name", account.name);
        storeLook(account.avatar);
        toast(`Welcome back, ${account.name}`);
        lockerPage({ app, esc, toast, date, picks });
      } catch (error) {
        toast(error.message);
      }
    });

    app.querySelector("[data-copy]")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(secret());
        toast("Save code copied");
      } catch {
        app.querySelector(".savecode input").select();
        toast("Select the code and copy it");
      }
    });

    app.querySelector(".join:not(.restore)")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await join(e.target.elements.who.value, date, picks);
        await rpc("set_avatar", { p_secret: secret(), p_avatar: look });
        lockerPage({ app, esc, toast, date, picks });
      } catch (error) {
        toast(error.message);
      }
    });
  }

  function saveCode(name) {
    const mine = name
      ? `<p>Paste this code on another phone or browser to get ${esc(name)} back. Anyone who has it can play as you, so keep it private.</p>
         <input class="search" readonly value="${esc(secret())}" aria-label="Your save code">
         <button type="button" class="btn" data-copy>Copy code</button>`
      : "";
    return `
      <details class="savecode">
        <summary>Save code</summary>
        ${mine}
        <form class="restore">
          <p>${name ? `Have a code for another account? It replaces ${esc(name)} on this device, so copy the code above first.` : "Played before? Enter your save code to get your account back."}</p>
          <input class="search" name="code" required autocomplete="off" spellcheck="false" placeholder="Save code" aria-label="Save code to restore">
          <button class="btn btn--ghost">Get my account</button>
        </form>
      </details>`;
  }

  async function wear(change) {
    const before = look;
    look = { ...look, ...change };
    storeLook(look);
    draw();
    if (!playerName()) return;
    try {
      await rpc("set_avatar", { p_secret: secret(), p_avatar: look });
    } catch (error) {
      look = before;
      storeLook(look);
      draw();
      toast(error.message);
    }
  }

  // One listener on a wrapper that draw() never replaces.
  app.onclick = (e) => {
    if (location.hash !== "#/locker") return;
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.body) wear({ body: button.dataset.body });
    if (button.dataset.item) wear({ [slot]: button.dataset.item });
    if (button.dataset.slot) {
      slot = button.dataset.slot;
      draw();
    }
  };

  draw();
  window.scrollTo(0, 0);
}
