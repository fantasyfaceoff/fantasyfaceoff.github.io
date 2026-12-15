// The player's character and everything it can wear, drawn as SVG.
//
// Unlock rules here must match the items table in locker.sql, which is what
// actually stops someone wearing gear they haven't earned.

export const SLOTS = [
  ["jersey", "Jersey"],
  ["pants", "Pants"],
  ["helmet", "Helmet"],
  ["shoes", "Shoes"],
  ["extra", "Extras"],
];

// need: [stat, goal]. Items without it are free.
export const ITEMS = {
  jersey: [
    { id: "shirt", name: "Shirt and tie" },
    { id: "jersey-blue", name: "Blue jersey", need: ["correct", 1], color: "#2563eb", trim: "#fff" },
    { id: "jersey-red", name: "Red jersey", need: ["days", 3], color: "#dc2626", trim: "#fff" },
    { id: "jersey-gold", name: "Gold jersey", need: ["best_day", 4], color: "#e5b350", trim: "#111827" },
    { id: "jersey-ice", name: "Black ice jersey", need: ["streak", 7], color: "#111827", trim: "#7df3ff" },
  ],
  pants: [
    { id: "slacks", name: "Dress pants", color: "#33343d" },
    { id: "jeans", name: "Jeans", need: ["correct", 3], color: "#3b6ea8" },
    { id: "track", name: "Track pants", need: ["days", 5], color: "#14161f", stripe: "#fff" },
    { id: "gold-pants", name: "Gold pants", need: ["correct", 50], color: "#d9a441", stripe: "#111827" },
  ],
  helmet: [
    { id: "none", name: "No helmet" },
    { id: "cap", name: "Ball cap", need: ["correct", 5], color: "#dc2626" },
    { id: "hockey", name: "Hockey helmet", need: ["correct", 10], color: "#1d4ed8" },
    { id: "football", name: "Football helmet", need: ["streak", 3], color: "#15803d" },
    { id: "gold-helmet", name: "Gold helmet", need: ["best_day", 5], color: "#e5b350" },
  ],
  shoes: [
    { id: "dress", name: "Dress shoes", color: "#17171c" },
    { id: "sneakers", name: "Sneakers", need: ["days", 2], color: "#f4f4f5" },
    { id: "skates", name: "Skates", need: ["correct", 25], color: "#23252f", blade: true },
  ],
  extra: [
    { id: "none", name: "Nothing" },
    { id: "eyeblack", name: "Eye black", need: ["days", 4] },
    { id: "stick", name: "Hockey stick", need: ["best_day", 3] },
    { id: "trophy", name: "Trophy", need: ["correct", 100] },
  ],
};

export const NEEDS = {
  correct: (n) => `Get ${n} pick${n > 1 ? "s" : ""} right`,
  best_day: (n) => `Get ${n} picks right in one day`,
  days: (n) => `Make picks on ${n} days`,
  streak: (n) => `Reach a ${n} day streak`,
};

export const unlocked = (item, stats) => !item.need || (stats?.[item.need[0]] ?? 0) >= item.need[1];

const find = (slot, id) => ITEMS[slot].find((i) => i.id === id) ?? ITEMS[slot][0];

const SKIN = "#f2bd95";
const SHADE = "#dd9f77";
const HAIR = "#9a6a3c";

const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

function legs(pants, shoes) {
  const stripe = pants.stripe ? line("M76 214L72 262", pants.stripe, 4) + line("M124 214L128 262", pants.stripe, 4) : "";
  const shoe = (x, flip) =>
    `<g transform="translate(${x} 0) scale(${flip} 1)">` +
    path("M-14 258h26v12q0 10-12 10h-16q-12 0-10-10t12-12z", shoes.color) +
    (shoes.blade ? line("M-23 287h34", "#dbe4ee", 4) + line("M-16 280v6M6 280v6", "#dbe4ee", 3) : line("M-22 279h32", "#00000055", 3)) +
    `</g>`;
  return (
    path("M68 200h64l4 66h-28l-8-40-8 40H64z", pants.color) +
    line("M100 204v22", "#00000040", 2) +
    stripe +
    shoe(78, 1) +
    shoe(122, -1)
  );
}

function torso(jersey) {
  const body = "M74 140q26-10 52 0l10 66q-36 10-72 0z";
  const plain = jersey.id === "shirt";
  const color = plain ? "#f7f7f9" : jersey.color;
  const arm = (d) => line(d, color, 19);
  const arms =
    arm("M78 150L48 176") +
    arm("M122 150L152 176") +
    line("M48 176L68 198", plain ? SKIN : color, 14) +
    line("M152 176L132 198", plain ? SKIN : color, 14) +
    (plain ? "" : line("M56 184L62 191", jersey.trim, 14) + line("M144 184L138 191", jersey.trim, 14));
  const front = plain
    ? path("M86 136l14 12 14-12 4 10-12 8-6-6-6 6-12-8z", "#fff", 'stroke="#c9ccd6"') +
      path("M95 147h10l-2 8 6 36-9 10-9-10 6-36z", "#1b1c24") +
      path("M66 200q34 8 68 0l1 8q-35 10-70 0z", "#22232b")
    : line("M85 139q15 14 30 0", jersey.trim, 6) +
      line("M68 192q32 9 64 0", jersey.trim, 7) +
      path("M88 160h24v12l-12 9-12-9z", jersey.trim) +
      `<text x="100" y="173" text-anchor="middle" font-family="Impact,sans-serif" font-size="13" fill="${jersey.color}">F</text>`;
  const hands = `<circle cx="70" cy="200" r="9" fill="${SKIN}"/><circle cx="130" cy="200" r="9" fill="${SKIN}"/>`;
  return arms + path(body, color) + front + hands;
}

function face(girl, extra) {
  const eye = (x) =>
    `<ellipse cx="${x}" cy="86" rx="9" ry="10" fill="#fff"/><circle cx="${x}" cy="87" r="6" fill="#4b6f8f"/><circle cx="${x}" cy="87" r="3" fill="#14202c"/><circle cx="${x + 2}" cy="84" r="1.8" fill="#fff"/>`;
  const brows = girl
    ? line("M68 72q11-7 22-1", HAIR, 3.5) + line("M132 72q-11-7-22-1", HAIR, 3.5) + line("M70 80l-5-3M130 80l5-3", "#3b2a1c", 2.5)
    : line("M66 72l24 1", HAIR, 8) + line("M134 72l-24 1", HAIR, 8);
  const lower = girl
    ? `<ellipse cx="70" cy="104" rx="8" ry="5" fill="#f08f8f" opacity=".5"/><ellipse cx="130" cy="104" rx="8" ry="5" fill="#f08f8f" opacity=".5"/>` +
      path("M88 112q12 6 24 0-4 12-12 12t-12-12z", "#c9475a")
    : path("M52 90q4 24 16 22 10-10 32-8 22-2 32 8 12 2 16-22 6 52-48 54-54-2-48-54z", HAIR) +
      line("M88 118q12-5 24 0", "#5c3b20", 4);
  const eyeblack = extra === "eyeblack" ? line("M66 100h18M116 100h18", "#111", 6) : "";
  return eye(78) + eye(122) + brows + path("M96 90q-7 14 4 15t8-4q-6 0-7-11z", SHADE) + lower + eyeblack;
}

function hairBack(girl) {
  if (!girl) return "";
  return (
    path("M50 60q-20 48-4 90 14 8 30-4h48q16 12 30 4 16-42-4-90z", "#8a5a30") +
    path("M140 48q42 6 36 56-2 24-20 40 8-30-4-48t-24-34z", HAIR)
  );
}

function hairFront(girl) {
  return girl
    ? path("M46 90q-8-70 56-68 58 2 52 68-6-26-22-36-28 22-68 14-14 6-18 22z", HAIR)
    : path("M47 82q-6-40 25-52 10-14 36-10 14-6 22 6 28 14 23 56-6-20-15-28-26 6-50-4-22 2-31 8-7 8-10 24z", HAIR);
}

function helmet(item) {
  if (item.id === "none") return "";
  const c = item.color;
  const shine = line("M70 34q12-12 28-13", "#ffffff66", 6);
  if (item.id === "cap")
    return path("M48 60q0-44 52-44t52 44q-52-14-104 0z", c) + path("M56 56q44-14 88 0l16 8q-60-16-120 0z", "#991b1b") + shine;
  if (item.id === "football")
    return (
      path("M42 108q-18-92 58-94t58 94l-16 4q4-36-6-52-36-10-72 0-10 16-6 52z", c) +
      line("M100 16v42", "#fff", 8) +
      shine +
      line("M52 108q48 22 96 0M58 126q42 16 84 0M100 119v20", "#d4d8e0", 5)
    );
  // hockey helmet, also used for the gold one
  return (
    path("M45 74q-6-58 55-58t55 58q-12-4-14-14-41-10-82 0-2 10-14 14z", c) +
    line("M82 22q18-5 36 0M76 36q24-6 48 0", "#00000055", 4) +
    shine +
    line("M50 74q6 62 50 68t50-68", "#2b2d36", 3)
  );
}

function held(extra) {
  if (extra === "stick")
    return line("M168 100L140 262", "#c8955a", 7) + path("M137 260l-34 14 3 10 37-12z", "#1b1c24");
  if (extra === "trophy")
    return (
      path("M146 170h32q0 28-16 32-16-4-16-32z", "#f5c451") +
      line("M146 176q-12 2-4 14t12 8M178 176q12 2 4 14t-12 8", "#f5c451", 4) +
      path("M158 200h8v12h10v8h-28v-8h10z", "#c99a2e")
    );
  return "";
}

/** The character as an SVG string. `look` is { body, jersey, pants, helmet, shoes, extra }. */
export function character(look = {}, label = "Character") {
  const girl = look.body === "girl";
  const extra = find("extra", look.extra).id;
  return (
    `<svg class="avatar" viewBox="0 0 200 296" role="img" aria-label="${label}">` +
    `<ellipse cx="100" cy="286" rx="62" ry="8" fill="#000" opacity=".35"/>` +
    hairBack(girl) +
    legs(find("pants", look.pants), find("shoes", look.shoes)) +
    torso(find("jersey", look.jersey)) +
    path("M88 126h24v16q-12 8-24 0z", SHADE) +
    `<circle cx="47" cy="90" r="10" fill="${SKIN}"/><circle cx="153" cy="90" r="10" fill="${SKIN}"/>` +
    path("M48 80q0-54 52-54t52 54q0 58-52 58T48 80z", SKIN) +
    face(girl, extra) +
    hairFront(girl) +
    helmet(find("helmet", look.helmet)) +
    held(extra) +
    `</svg>`
  );
}
