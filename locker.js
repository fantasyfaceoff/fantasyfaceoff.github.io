// The locker: the player's name, character, and the gear they've unlocked.
import { ITEMS, NEEDS, RARITY, SLOTS, character, defaultId, unlocked } from "./avatar.js";
import { join, playerName, rpc, secret } from "./board.js";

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

    app.querySelector(".join")?.addEventListener("submit", async (e) => {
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
