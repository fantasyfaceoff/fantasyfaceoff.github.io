// The player's character and everything it can wear, drawn as SVG.
//
// Unlock rules here must match the items table in the database (locker.sql and
// locker2.sql), which is what actually stops unearned gear being worn.

export const SLOTS = [
  ["skin", "Skin"],
  ["hair", "Hair"],
  ["haircolor", "Hair color"],
  ["jersey", "Jersey"],
  ["pants", "Pants"],
  ["helmet", "Headgear"],
  ["shoes", "Shoes"],
  ["extra", "Extras"],
  ["aura", "Effects"],
  ["backdrop", "Backdrops"],
];

// need: [stat, goal]. Items without it are free. rare: 1 rare, 2 epic, 3 legendary.
export const ITEMS = {
  skin: [
    { id: "tone2", name: "Light", color: "#f2bd95", shade: "#dd9f77" },
    { id: "tone1", name: "Fair", color: "#fbdcc4", shade: "#eabb9c" },
    { id: "tone3", name: "Tan", color: "#d39a6a", shade: "#b87f52" },
    { id: "tone4", name: "Brown", color: "#9c6239", shade: "#7f4c2a" },
    { id: "tone5", name: "Deep", color: "#5f3a24", shade: "#472a18" },
  ],
  hair: [
    { id: "swoop", name: "Swoop" },
    { id: "ponytail", name: "Ponytail" },
    { id: "buzz", name: "Buzz cut" },
    { id: "curly", name: "Curls" },
    { id: "long", name: "Long flow" },
  ],
  haircolor: [
    { id: "brown", name: "Brown", color: "#9a6a3c", dark: "#6f4724" },
    { id: "black", name: "Black", color: "#2b2523", dark: "#17120f" },
    { id: "blonde", name: "Blonde", color: "#e9c46a", dark: "#c29a3f" },
    { id: "ginger", name: "Ginger", color: "#c8551f", dark: "#9a3c10" },
    { id: "platinum", name: "Platinum", color: "#e8e6df", dark: "#b9b6ab" },
  ],
  jersey: [
    { id: "shirt", name: "Shirt and tie" },
    { id: "jersey-blue", name: "Blue Bolt", need: ["correct", 1], a: "#3b82f6", b: "#1e3a8a", trim: "#fde047", art: "bolt", rare: 1 },
    { id: "jersey-red", name: "Inferno", need: ["days", 3], a: "#ef4444", b: "#7f1d1d", trim: "#fbbf24", art: "flame", rare: 1 },
    { id: "jersey-gold", name: "Champion Gold", need: ["best_day", 4], a: "#fff0a8", b: "#b7791f", trim: "#111827", art: "crown", rare: 2 },
    { id: "jersey-ice", name: "Neon Ice", need: ["streak", 7], a: "#1f2a44", b: "#05070f", trim: "#67e8f9", art: "snow", rare: 2, glow: true },
    { id: "jersey-galaxy", name: "Galaxy", need: ["correct", 75], a: "#7c3aed", b: "#0b1026", trim: "#f0abfc", art: "stars", rare: 3, glow: true },
    { id: "jersey-dragon", name: "Dragon Scale", need: ["best_day", 7], a: "#10b981", b: "#022c22", trim: "#fbbf24", art: "scales", rare: 3, glow: true },
  ],
  pants: [
    { id: "slacks", name: "Dress pants", color: "#33343d" },
    { id: "jeans", name: "Ripped jeans", need: ["correct", 3], color: "#3b6ea8", art: "rips", rare: 1 },
    { id: "track", name: "Racer stripes", need: ["days", 5], color: "#14161f", art: "stripes", rare: 1 },
    { id: "flame-pants", name: "Flame pants", need: ["best_day", 4], color: "#18181b", art: "flames", rare: 2 },
    { id: "gold-pants", name: "Solid gold", need: ["correct", 50], color: "#e5b350", art: "shine", rare: 3 },
  ],
  helmet: [
    { id: "none", name: "No headgear" },
    { id: "cap", name: "Snapback", need: ["correct", 5], color: "#dc2626", rare: 1 },
    { id: "hockey", name: "Visor bucket", need: ["correct", 10], color: "#1d4ed8", rare: 1 },
    { id: "football", name: "Gridiron", need: ["streak", 3], color: "#15803d", rare: 1 },
    { id: "headphones", name: "Headphones", need: ["days", 10], color: "#a855f7", rare: 2 },
    { id: "gold-helmet", name: "Gold bucket", need: ["best_day", 5], color: "#e5b350", rare: 2 },
    { id: "viking", name: "Viking horns", need: ["streak", 10], color: "#94a3b8", rare: 3 },
    { id: "crown", name: "Royal crown", need: ["correct", 75], color: "#facc15", rare: 3 },
  ],
  shoes: [
    { id: "dress", name: "Dress shoes", color: "#17171c" },
    { id: "sneakers", name: "High tops", need: ["days", 2], color: "#f4f4f5", accent: "#ef4444", rare: 1 },
    { id: "skates", name: "Skates", need: ["correct", 25], color: "#23252f", accent: "#e5e7eb", rare: 2 },
    { id: "gold-kicks", name: "Gold kicks", need: ["correct", 40], color: "#facc15", accent: "#fff7cc", rare: 2 },
    { id: "rocket", name: "Rocket boots", need: ["streak", 14], color: "#cbd5e1", accent: "#ef4444", rare: 3 },
  ],
  extra: [
    { id: "none", name: "Nothing" },
    { id: "eyeblack", name: "Eye black", need: ["days", 4], rare: 1 },
    { id: "stick", name: "Neon stick", need: ["best_day", 3], rare: 1 },
    { id: "football-ball", name: "Game ball", need: ["days", 6], rare: 1 },
    { id: "shades", name: "Shades", need: ["days", 7], rare: 2 },
    { id: "foam", name: "Foam finger", need: ["correct", 8], rare: 1 },
    { id: "trophy", name: "The Cup", need: ["correct", 100], rare: 3 },
  ],
  aura: [
    { id: "none", name: "No effect" },
    { id: "sparkle", name: "Sparkles", need: ["correct", 15], rare: 1 },
    { id: "lightning", name: "Lightning", need: ["streak", 5], rare: 2 },
    { id: "flames", name: "On fire", need: ["best_day", 5], rare: 2 },
    { id: "orbit", name: "Orbit rings", need: ["correct", 60], rare: 3 },
    { id: "confetti", name: "Confetti storm", need: ["best_day", 6], rare: 3 },
  ],
  backdrop: [
    { id: "none", name: "No backdrop" },
    { id: "rink", name: "Home ice", need: ["correct", 2], rare: 1 },
    { id: "stadium", name: "Stadium lights", need: ["days", 7], rare: 1 },
    { id: "fireworks", name: "Fireworks", need: ["correct", 30], rare: 2 },
    { id: "space", name: "Deep space", need: ["streak", 14], rare: 3 },
    { id: "vault", name: "Gold vault", need: ["correct", 150], rare: 3 },
  ],
};

export const RARITY = ["Common", "Rare", "Epic", "Legendary"];

export const NEEDS = {
  correct: (n) => `Get ${n} pick${n > 1 ? "s" : ""} right`,
  best_day: (n) => `Get ${n} picks right in one day`,
  days: (n) => `Make picks on ${n} days`,
  streak: (n) => `Reach a ${n} day streak`,
};

export const unlocked = (item, stats) => !item.need || (stats?.[item.need[0]] ?? 0) >= item.need[1];

/** What a slot shows when nothing has been chosen. */
export const defaultId = (slot, look) =>
  slot === "hair" ? (look.body === "girl" ? "ponytail" : "swoop") : ITEMS[slot][0].id;

const find = (slot, look) =>
  ITEMS[slot].find((i) => i.id === look[slot]) ?? ITEMS[slot].find((i) => i.id === defaultId(slot, look));

const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, width, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const dot = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const star = (x, y, r, fill, extra = "") =>
  path(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z`, fill, extra);
// A part that animates; delay keeps neighbours out of step.
const fx = (kind, delay, inner) => `<g class="fx-${kind}" style="animation-delay:${delay}s">${inner}</g>`;

let serial = 0; // keeps gradient ids unique when many characters share a page

function backdrop(item, id) {
  if (item.id === "none") return "";
  const frame = (top, bottom, inner) =>
    `<linearGradient id="${id}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` +
    `<clipPath id="${id}clip"><rect x="2" y="2" width="196" height="292" rx="16"/></clipPath>` +
    `<g clip-path="url(#${id}clip)"><rect width="200" height="296" fill="url(#${id}bg)"/>${inner}</g>`;
  const scatter = (n, draw) => Array.from({ length: n }, (_, i) => draw((i * 73 + 19) % 196, (i * 47 + 11) % 220, i)).join("");
  if (item.id === "rink")
    return frame("#0f2a4d", "#dbeafe", path("M0 232h200v64H0z", "#e8f4ff") + line("M0 232h200", "#dc2626", 6) + line("M40 232v64M160 232v64", "#2563eb", 6) + `<ellipse cx="100" cy="286" rx="70" ry="16" fill="none" stroke="#2563eb" stroke-width="3"/>`);
  if (item.id === "stadium") {
    const lamp = (x) => [0, 1, 2].map((i) => dot(x + i * 12, 26, 5, "#fffbe0")).join("");
    return frame("#0b1530", "#14532d", path("M24 30L0 240h90zM176 30L200 240h-90z", "#fff", 'opacity=".12"') + fx("glow", 0, lamp(12) + lamp(164)) + path("M0 236h200v60H0z", "#166534") + line("M20 250h160M10 272h180", "#ffffff55", 3));
  }
  if (item.id === "fireworks") {
    const burst = (x, y, c, delay) =>
      fx("burst", delay, Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5;
        return line(`M${x + 8 * Math.cos(a)} ${y + 8 * Math.sin(a)}L${x + 24 * Math.cos(a)} ${y + 24 * Math.sin(a)}`, c, 3);
      }).join(""));
    return frame("#020617", "#312e81", burst(38, 46, "#f472b6", 0) + burst(164, 70, "#facc15", 0.6) + burst(160, 186, "#34d399", 1.1) + burst(32, 160, "#60a5fa", 1.6));
  }
  if (item.id === "space")
    return frame("#020617", "#3b0764", scatter(34, (x, y, i) => fx("twinkle", (i % 7) * 0.3, dot(x, y, 1 + (i % 3) * 0.6, "#fff"))) + dot(164, 48, 20, "#f59e0b") + `<ellipse cx="164" cy="48" rx="34" ry="8" fill="none" stroke="#fde68a" stroke-width="3" transform="rotate(-18 164 48)"/>`);
  // gold vault
  return frame("#713f12", "#facc15", `<g fill="none" stroke="#fde68a" stroke-width="5" opacity=".55">${dot(100, 120, 90, "none")}${dot(100, 120, 66, "none")}</g>` + line("M100 30v180M10 120h180M36 56l128 128M164 56L36 184", "#fde68a55", 5) + scatter(12, (x, y, i) => fx("twinkle", i * 0.25, star(x, y, 7, "#fff"))));
}

function auraBack(item) {
  if (item.id === "flames") {
    const tongue = (x, h, c, delay) => fx("flicker", delay, path(`M${x - 16} 286q-6-${h / 2} 16-${h} -2 ${h / 3} 14 ${h / 2} 10 ${h / 3} -2 ${h / 2}z`, c));
    return tongue(30, 120, "#ea580c", 0) + tongue(170, 130, "#ea580c", 0.2) + tongue(56, 90, "#facc15", 0.35) + tongue(146, 96, "#facc15", 0.1) + tongue(100, 70, "#f97316", 0.25);
  }
  if (item.id === "orbit")
    return fx("glow", 0, `<g fill="none" stroke-width="5"><ellipse cx="100" cy="170" rx="92" ry="30" stroke="#22d3ee" transform="rotate(-16 100 170)"/><ellipse cx="100" cy="170" rx="92" ry="30" stroke="#e879f9" transform="rotate(16 100 170)"/></g>`);
  return "";
}

function auraFront(item) {
  if (item.id === "sparkle")
    return [[24, 60], [176, 44], [30, 190], [178, 168], [52, 250], [154, 252]]
      .map(([x, y], i) => fx("twinkle", i * 0.3, star(x, y, 11, i % 2 ? "#fde047" : "#fff")))
      .join("");
  if (item.id === "lightning") {
    const bolt = (x, y, delay) => fx("flash", delay, path(`M${x} ${y}l-16 34h11l-7 30 26-40h-12l10-24z`, "#fde047", 'stroke="#f59e0b" stroke-width="2"'));
    return bolt(30, 40, 0) + bolt(182, 90, 0.5) + bolt(28, 180, 0.9);
  }
  if (item.id === "confetti") {
    const colors = ["#f472b6", "#facc15", "#34d399", "#60a5fa", "#c084fc"];
    return Array.from({ length: 24 }, (_, i) =>
      fx("fall", (i % 8) * 0.35, `<rect x="${(i * 41 + 9) % 188}" y="${(i * 29) % 150}" width="6" height="10" rx="2" fill="${colors[i % 5]}" transform="rotate(${(i * 37) % 90} ${(i * 41 + 12) % 188} ${(i * 29) % 150})"/>`),
    ).join("");
  }
  return "";
}

function legs(pants, shoes) {
  const art = {
    rips: line("M74 232h14M78 238h12M114 246h12", "#cfe3f7", 3),
    stripes: line("M74 212L71 262", "#fff", 4) + line("M81 212L78 262", "#ef4444", 3) + line("M126 212L129 262", "#fff", 4) + line("M119 212L122 262", "#ef4444", 3),
    flames: path("M66 266l2-30 6 12 4-22 6 20 6-8-4 28zM134 266l-2-30-6 12-4-22-6 20-6-8 4 28z", "#f97316") + path("M70 266l3-16 5 8 4-12 3 20zM130 266l-3-16-5 8-4-12-3 20z", "#fde047"),
    shine: line("M78 212l-4 46M122 212l4 46", "#fff6c9", 5) + fx("twinkle", 0, star(82, 232, 9, "#fff")) + fx("twinkle", 0.8, star(120, 250, 7, "#fff")),
  }[pants.art] ?? "";
  const shoe = (x, flip) => {
    let s = path("M-14 256h26v14q0 10-12 10h-16q-12 0-10-10t12-14z", shoes.color);
    if (shoes.id === "skates") s += line("M-23 287h34", shoes.accent, 4) + line("M-16 281v5M6 281v5", shoes.accent, 3) + line("M-8 262l10 4M-10 268l12 4", shoes.accent, 2);
    else if (shoes.id === "rocket") s += path("M-14 256h26v8h-26z", shoes.accent) + fx("flicker", 0, path("M-16 280h24l-12 16z", "#f97316") + path("M-10 280h12l-6 9z", "#fde047"));
    else if (shoes.accent) s += line("M-22 278h32", "#ffffff", 5) + line("M-14 270q10-2 20-10", shoes.accent, 4) + line("M-6 260h10", shoes.accent, 3);
    else s += line("M-22 279h32", "#00000055", 3);
    return `<g transform="translate(${x} 0) scale(${flip} 1)">${s}</g>`;
  };
  return path("M68 200h64l4 66h-28l-8-40-8 40H64z", pants.color) + line("M100 204v22", "#00000040", 2) + art + shoe(78, 1) + shoe(122, -1);
}

const EMBLEMS = {
  bolt: (c) => path("M104 152l-18 24h11l-5 20 22-28h-12l8-16z", c),
  flame: (c) => path("M100 152q16 16 14 28-2 14-14 14t-14-14q0-10 8-16 0 8 4 10 6-8 2-22z", c),
  crown: (c) => path("M84 190l-3-28 11 10 8-18 8 18 11-10-3 28z", c),
  snow: (c) => line("M100 156v36M84 165l32 18M116 165l-32 18", c, 4),
  stars: (c) => star(100, 172, 18, "#fff") + star(82, 190, 7, c) + star(118, 156, 8, c) + dot(84, 158, 2, "#fff") + dot(120, 188, 2, "#fff"),
  scales: (c) => [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((i) => line(`M${74 + i * 11 + (r % 2) * 5} ${154 + r * 10}q5 8 10 0`, c, 2)).join("")).join(""),
};

function torso(jersey, skin, id) {
  const body = "M74 140q26-10 52 0l10 66q-36 10-72 0z";
  const plain = jersey.id === "shirt";
  const fill = plain ? "#f7f7f9" : `url(#${id}jersey)`;
  const sleeve = plain ? "#f7f7f9" : jersey.a;
  const defs = plain
    ? ""
    : `<linearGradient id="${id}jersey" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${jersey.a}"/><stop offset="1" stop-color="${jersey.b}"/></linearGradient>`;
  const arms =
    line("M78 150L48 176", sleeve, 19) +
    line("M122 150L152 176", sleeve, 19) +
    line("M48 176L68 198", plain ? skin.color : jersey.b, 14) +
    line("M152 176L132 198", plain ? skin.color : jersey.b, 14) +
    (plain ? "" : line("M56 184L62 191", jersey.trim, 14) + line("M144 184L138 191", jersey.trim, 14) + line("M62 164l8 8M138 164l-8 8", jersey.trim, 5));
  const front = plain
    ? path("M86 136l14 12 14-12 4 10-12 8-6-6-6 6-12-8z", "#fff", 'stroke="#c9ccd6"') +
      path("M95 147h10l-2 8 6 36-9 10-9-10 6-36z", "#1b1c24") +
      path("M66 200q34 8 68 0l1 8q-35 10-70 0z", "#22232b")
    : (jersey.glow ? line(body, jersey.trim, 4, 'class="fx-glow"') : "") +
      line("M85 139q15 14 30 0", jersey.trim, 6) +
      line("M67 198q33 9 66 0", jersey.trim, 6) +
      EMBLEMS[jersey.art](jersey.trim);
  const hands = dot(70, 200, 9, skin.color) + dot(130, 200, 9, skin.color);
  return defs + arms + path(body, fill) + front + hands;
}

function face(girl, skin, hair, extra) {
  const eye = (x) =>
    `<ellipse cx="${x}" cy="86" rx="9" ry="10" fill="#fff"/>` + dot(x, 87, 6, "#4b6f8f") + dot(x, 87, 3, "#14202c") + dot(x + 2, 84, 1.8, "#fff");
  const brows = girl
    ? line("M68 72q11-7 22-1", hair.dark, 3.5) + line("M132 72q-11-7-22-1", hair.dark, 3.5) + line("M70 80l-5-3M130 80l5-3", "#2a1c12", 2.5)
    : line("M66 72l24 1", hair.dark, 8) + line("M134 72l-24 1", hair.dark, 8);
  const lower = girl
    ? `<ellipse cx="70" cy="104" rx="8" ry="5" fill="#f08f8f" opacity=".45"/><ellipse cx="130" cy="104" rx="8" ry="5" fill="#f08f8f" opacity=".45"/>` +
      path("M88 112q12 6 24 0-4 12-12 12t-12-12z", "#c9475a")
    : path("M52 90q4 24 16 22 10-10 32-8 22-2 32 8 12 2 16-22 6 52-48 54-54-2-48-54z", hair.color) +
      line("M88 118q12-5 24 0", hair.dark, 4);
  let gear = "";
  if (extra === "eyeblack") gear = line("M66 100h18M116 100h18", "#111", 6);
  if (extra === "shades")
    gear = path("M60 76h34v10q-4 14-18 14t-16-14zM106 76h34v10q-2 14-16 14t-18-14z", "#0b0f19") + line("M94 80h12M60 78L48 84M140 78l12 6", "#0b0f19", 4) + line("M68 82l10-2M114 82l10-2", "#7dd3fc", 3);
  return eye(78) + eye(122) + brows + path("M96 90q-7 14 4 15t8-4q-6 0-7-11z", skin.shade) + lower + gear;
}

function hairBack(style, hair) {
  if (style === "ponytail")
    return path("M50 60q-20 48-4 90 14 8 30-4h48q16 12 30 4 16-42-4-90z", hair.dark) + path("M140 48q42 6 36 56-2 24-20 40 8-30-4-48t-24-34z", hair.color);
  if (style === "long")
    return path("M48 56q-28 62-18 120 20 14 40-6h60q20 20 40 6 10-58-18-120z", hair.dark) + line("M44 90q-10 44 2 78M156 90q10 44-2 78", hair.color, 7);
  if (style === "curly")
    return [[48, 66], [40, 92], [46, 118], [152, 66], [160, 92], [154, 118]].map(([x, y]) => dot(x, y, 17, hair.dark)).join("");
  return "";
}

function hairFront(style, hair) {
  if (style === "buzz")
    return path("M48 76q0-48 52-48t52 48q-10-22-24-24-28 6-56 0-14 2-24 24z", hair.color, 'opacity=".85"');
  if (style === "curly")
    return [[52, 62], [62, 42], [80, 30], [100, 26], [120, 30], [138, 42], [148, 62], [74, 46], [100, 44], [126, 46]]
      .map(([x, y], i) => dot(x, y, 16, i % 2 ? hair.color : hair.dark))
      .join("");
  if (style === "ponytail")
    return path("M46 90q-8-70 56-68 58 2 52 68-6-26-22-36-28 22-68 14-14 6-18 22z", hair.color);
  if (style === "long")
    return path("M46 100q-10-80 54-78 64-2 54 78-8-36-30-48-14-6-24-18-10 16-28 24-22 8-26 42z", hair.color);
  return path("M47 82q-6-40 25-52 10-14 36-10 14-6 22 6 28 14 23 56-6-20-15-28-26 6-50-4-22 2-31 8-7 8-10 24z", hair.color);
}

function headgear(item) {
  const c = item.color;
  const shine = line("M70 34q12-12 28-13", "#ffffff77", 6);
  const bucket = "M45 74q-6-58 55-58t55 58q-12-4-14-14-41-10-82 0-2 10-14 14z";
  if (item.id === "none") return "";
  if (item.id === "cap")
    return path("M48 60q0-44 52-44t52 44q-52-14-104 0z", c) + path("M56 56q44-14 88 0l18 9q-62-18-124 0z", "#7f1d1d") + star(100, 36, 11, "#fff") + shine;
  if (item.id === "football")
    return (
      path("M42 108q-18-92 58-94t58 94l-16 4q4-36-6-52-36-10-72 0-10 16-6 52z", c) +
      line("M100 16v42", "#fff", 8) + line("M84 19v38M116 19v38", "#facc15", 3) + shine +
      line("M52 108q48 22 96 0M58 126q42 16 84 0M100 119v20", "#d4d8e0", 5)
    );
  if (item.id === "headphones")
    return line("M46 92q-4-76 54-76t54 76", "#1f2937", 9) + `<rect x="34" y="74" width="22" height="38" rx="10" fill="${c}"/><rect x="144" y="74" width="22" height="38" rx="10" fill="${c}"/>` + fx("glow", 0, dot(45, 93, 5, "#f0abfc") + dot(155, 93, 5, "#f0abfc"));
  if (item.id === "crown")
    return path("M56 46l-8-40 26 20 26-28 26 28 26-20-8 40q-44-12-88 0z", c, 'stroke="#a16207" stroke-width="3"') + dot(100, 32, 6, "#ef4444") + dot(74, 37, 5, "#3b82f6") + dot(126, 37, 5, "#22c55e") + fx("twinkle", 0, star(150, 12, 9, "#fff"));
  if (item.id === "viking")
    return path("M50 56q-40-4-36-46 14 26 44 24zM150 56q40-4 36-46-14 26-44 24z", "#f5ecd7", 'stroke="#b9a878" stroke-width="2"') + path("M46 68q0-50 54-50t54 50q-54-18-108 0z", c) + line("M46 66q54-18 108 0", "#b45309", 8) + line("M100 20v34", "#b45309", 8) + shine;
  // the two hockey buckets; blue has a tinted visor
  return (
    path(bucket, c) +
    line("M82 22q18-5 36 0M76 36q24-6 48 0", "#00000055", 4) +
    shine +
    (item.id === "hockey" ? path("M52 68q48-16 96 0l-3 24q-45 12-90 0z", "#7dd3fc", 'opacity=".35"') : line("M58 50q42-12 84 0", "#fff7cc", 4)) +
    line("M50 74q6 62 50 68t50-68", "#2b2d36", 3)
  );
}

function held(extra) {
  if (extra === "stick")
    return line("M170 92L140 262", "#22d3ee", 8) + line("M170 92l-3 18", "#f472b6", 10) + path("M137 258l-36 15 3 11 40-13z", "#f472b6") + fx("glow", 0, line("M162 138l-14 80", "#fff", 2));
  if (extra === "trophy")
    return (
      path("M138 140h48q0 42-24 48-24-6-24-48z", "#e5e9f0") +
      line("M139 148q-18 4-6 22t20 10M185 148q18 4 6 22t-20 10", "#cbd2de", 5) +
      path("M156 188h12v18h14v12h-40v-12h14z", "#b8c0ce") + line("M150 150q2 22 12 30", "#fff", 5) +
      fx("twinkle", 0, star(186, 132, 11, "#fde047"))
    );
  if (extra === "football-ball")
    return `<g transform="rotate(-28 154 196)"><ellipse cx="154" cy="196" rx="28" ry="17" fill="#8b4513"/>${line("M142 196h24M148 191v10M154 191v10M160 191v10", "#fff", 2.5)}</g>`;
  if (extra === "foam")
    return path("M122 190h44v34q0 10-12 10h-20q-12 0-12-10z", "#facc15") + path("M146 190V118q0-12 11-12t11 12v72z", "#facc15") + `<text x="144" y="220" text-anchor="middle" font-family="Impact,sans-serif" font-size="22" fill="#1e3a8a">#1</text>`;
  return "";
}

/** The character as an SVG string. `look` holds one item id per slot, plus body. */
export function character(look = {}, label = "Character") {
  const girl = look.body === "girl";
  const id = `av${serial++}`;
  const skin = find("skin", look);
  const hair = find("haircolor", look);
  const style = find("hair", look).id;
  const gear = find("helmet", look);
  const extra = find("extra", look).id;
  const aura = find("aura", look);
  // Headgear hides the hair on top; hair behind the head still shows.
  const covered = ["hockey", "gold-helmet", "football"].includes(gear.id);
  return (
    `<svg class="avatar" viewBox="0 0 200 296" role="img" aria-label="${label}">` +
    backdrop(find("backdrop", look), id) +
    auraBack(aura) +
    `<ellipse cx="100" cy="286" rx="62" ry="8" fill="#000" opacity=".35"/>` +
    hairBack(style, hair) +
    legs(find("pants", look), find("shoes", look)) +
    torso(find("jersey", look), skin, id) +
    path("M88 126h24v16q-12 8-24 0z", skin.shade) +
    dot(47, 90, 10, skin.color) +
    dot(153, 90, 10, skin.color) +
    path("M48 80q0-54 52-54t52 54q0 58-52 58T48 80z", skin.color) +
    face(girl, skin, hair, extra) +
    (covered ? "" : hairFront(style, hair)) +
    headgear(gear) +
    held(extra) +
    auraFront(aura) +
    `</svg>`
  );
}
