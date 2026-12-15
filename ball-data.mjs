// Run by GitHub Actions: gathers athletes from public sources and loads them into
// the database so Ball Knowledge can judge answers. Safe to run again any time.
const DB = "https://jzdxiydawuzbjztufyly.supabase.co/rest/v1";
const key = process.env.SUPABASE_SECRET_KEY;
if (!key) throw new Error("The SUPABASE_SECRET_KEY secret is not set.");

const athletes = new Map(); // name -> { tags, fame }
const NOW = new Date().getUTCFullYear();

function add(name, tags, fame = 1) {
  name = String(name ?? "").trim();
  if (!name.includes(" ") && name.length < 4) return;
  const a = athletes.get(name) ?? { tags: new Set(), fame: 0 };
  tags.filter(Boolean).forEach((t) => a.tags.add(t));
  a.fame += fame;
  athletes.set(name, a);
}

const numberTag = (n) => {
  const s = String(n ?? "").trim();
  return /^(\d{1,2})$/.test(s) ? `num:${s}` : null;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, type = "json") {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": "ball-game-data/1.0" } }).catch(() => null);
    if (res?.ok) return type === "json" ? res.json() : res.text();
    if (res?.status === 404) return null;
    if (attempt === 5) throw new Error(`${res?.status ?? "network error"} for ${url}`);
    await sleep(attempt * 3000);
  }
}

// Comma-separated text with quoted fields, one object per row.
function* csv(text) {
  let row = [], field = "", quoted = false, header = null;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[++i];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === undefined) {
      row.push(field.replace(/\r$/, ""));
      if (!header) header = row;
      else if (row.length === header.length) yield Object.fromEntries(header.map((h, k) => [h, row[k]]));
      row = [];
      field = "";
    } else field += c;
  }
}

async function mlb() {
  const teams = new Map((await get("https://statsapi.mlb.com/api/v1/teams?sportId=1")).teams.map((t) => [t.id, t.name]));
  const born = { "Dominican Republic": "dr", Venezuela: "ve", Japan: "jp", Cuba: "cu", "Puerto Rico": "pr" };
  for (let year = 1920; year <= NOW; year++) {
    const data = await get(`https://statsapi.mlb.com/api/v1/sports/1/players?season=${year}`);
    for (const p of data?.people ?? []) {
      const team = teams.get(p.currentTeam?.id);
      add(p.fullName, [numberTag(p.primaryNumber), team && `team:${team}`, born[p.birthCountry] && `born:mlb:${born[p.birthCountry]}`]);
    }
  }
  return [...teams.values()];
}

const NHL = {
  ANA: "Anaheim Ducks", BOS: "Boston Bruins", BUF: "Buffalo Sabres", CGY: "Calgary Flames", CAR: "Carolina Hurricanes",
  CHI: "Chicago Blackhawks", COL: "Colorado Avalanche", CBJ: "Columbus Blue Jackets", DAL: "Dallas Stars",
  DET: "Detroit Red Wings", EDM: "Edmonton Oilers", FLA: "Florida Panthers", LAK: "Los Angeles Kings", MIN: "Minnesota Wild",
  MTL: "Montreal Canadiens", NSH: "Nashville Predators", NJD: "New Jersey Devils", NYI: "New York Islanders",
  NYR: "New York Rangers", OTT: "Ottawa Senators", PHI: "Philadelphia Flyers", PIT: "Pittsburgh Penguins",
  SJS: "San Jose Sharks", SEA: "Seattle Kraken", STL: "St. Louis Blues", TBL: "Tampa Bay Lightning",
  TOR: "Toronto Maple Leafs", UTA: "Utah Mammoth", VAN: "Vancouver Canucks", VGK: "Vegas Golden Knights",
  WSH: "Washington Capitals", WPG: "Winnipeg Jets",
};

async function nhl() {
  const born = { SWE: "se", FIN: "fi", RUS: "ru", USA: "us", CZE: "cz" };
  for (const [abbr, team] of Object.entries(NHL)) {
    const seasons = (await get(`https://api-web.nhle.com/v1/roster-season/${abbr}`)) ?? [];
    for (const season of seasons) {
      const roster = await get(`https://api-web.nhle.com/v1/roster/${abbr}/${season}`);
      for (const p of [...(roster?.forwards ?? []), ...(roster?.defensemen ?? []), ...(roster?.goalies ?? [])]) {
        add(`${p.firstName.default} ${p.lastName.default}`, [
          numberTag(p.sweaterNumber),
          `team:${team}`,
          born[p.birthCountry] && `born:nhl:${born[p.birthCountry]}`,
        ]);
      }
      await sleep(60);
    }
  }
  return Object.values(NHL);
}

const NFL = {
  ARI: "Arizona Cardinals", ATL: "Atlanta Falcons", BAL: "Baltimore Ravens", BUF: "Buffalo Bills", CAR: "Carolina Panthers",
  CHI: "Chicago Bears", CIN: "Cincinnati Bengals", CLE: "Cleveland Browns", DAL: "Dallas Cowboys", DEN: "Denver Broncos",
  DET: "Detroit Lions", GB: "Green Bay Packers", HOU: "Houston Texans", IND: "Indianapolis Colts",
  JAX: "Jacksonville Jaguars", KC: "Kansas City Chiefs", LA: "Los Angeles Rams", LAC: "Los Angeles Chargers",
  LV: "Las Vegas Raiders", MIA: "Miami Dolphins", MIN: "Minnesota Vikings", NE: "New England Patriots",
  NO: "New Orleans Saints", NYG: "New York Giants", NYJ: "New York Jets", PHI: "Philadelphia Eagles",
  PIT: "Pittsburgh Steelers", SEA: "Seattle Seahawks", SF: "San Francisco 49ers", TB: "Tampa Bay Buccaneers",
  TEN: "Tennessee Titans", WAS: "Washington Commanders",
};

// Older seasons use other codes, and some codes have changed hands.
function nflTeam(code, year) {
  if (code === "STL") return year < 1988 ? "ARI" : "LA";
  if (code === "HOU") return year < 1997 ? "TEN" : "HOU";
  if (code === "BAL") return year < 1984 ? "IND" : "BAL";
  return (
    { PHO: "ARI", ARZ: "ARI", SL: "LA", LAR: "LA", RAM: "LA", OAK: "LV", RAI: "LV", LVR: "LV", SD: "LAC", SDG: "LAC",
      BLT: "BAL", CLV: "CLE", HST: "HOU", GNB: "GB", KAN: "KC", NWE: "NE", NOR: "NO", SFO: "SF", TAM: "TB", JAC: "JAX" }[code] ?? code
  );
}

const colleges = new Map(); // college -> set of names

async function nfl() {
  for (let year = 1920; year <= NOW; year++) {
    const text = await get(`https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_${year}.csv`, "text");
    if (!text) continue;
    for (const p of csv(text)) {
      const team = NFL[nflTeam(p.team, year)];
      const college = String(p.college ?? "").split(";")[0].trim();
      add(p.full_name, [numberTag(p.jersey_number !== "0" ? p.jersey_number : null), team && `team:${team}`, college && `college:${college}`]);
      if (college) colleges.set(college, (colleges.get(college) ?? new Set()).add(p.full_name));
    }
  }
  return Object.values(NFL);
}

async function nba() {
  const names = new Map(); // ESPN team id -> current name
  const seen = new Set();
  const rows = [];
  for (let year = 2002; year <= NOW + 1; year++) {
    const text = await get(
      `https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_nba_player_boxscores/player_box_${year}.csv`,
      "text",
    );
    if (!text) continue;
    for (const p of csv(text)) {
      const team = Number(p.team_id);
      if (!(team >= 1 && team <= 30)) continue; // all-star sides
      names.set(team, p.team_display_name);
      const id = `${year}|${team}|${p.athlete_display_name}|${p.athlete_jersey}`;
      if (!seen.has(id)) seen.add(id), rows.push([p.athlete_display_name, team, p.athlete_jersey]);
    }
  }
  for (const [name, team, jersey] of rows) add(name, [numberTag(jersey), `team:${names.get(team)}`]);
  return [...names.values()];
}

// Players from before the box scores, and their numbers.
async function nbaHistory(teams) {
  const query = async (q) =>
    (await get(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`))?.results.bindings ?? [];
  for (const team of teams) {
    const rows = await query(
      `SELECT ?name ?links WHERE { ?t rdfs:label "${team}"@en. ?p wdt:P54 ?t; wdt:P106 wd:Q3665646; wikibase:sitelinks ?links; rdfs:label ?name. FILTER(LANG(?name)="en") }`,
    );
    for (const r of rows) add(r.name.value, [`team:${team}`], Math.ceil(Number(r.links.value) / 3));
    await sleep(1000);
  }
  const numbered = await query(
    `SELECT ?name ?num WHERE { ?p wdt:P106 wd:Q3665646; rdfs:label ?name. FILTER(LANG(?name)="en") { ?p wdt:P1618 ?num } UNION { ?p p:P54 ?s. ?s pq:P1618 ?num } }`,
  );
  for (const r of numbered) add(r.name.value, [numberTag(r.num.value)], 0);
}

const NBA_LEGENDS = {
  0: ["Gilbert Arenas", "Russell Westbrook", "Damian Lillard"],
  1: ["Oscar Robertson", "Tracy McGrady", "Derrick Rose"],
  3: ["Allen Iverson", "Dwyane Wade", "Chris Paul"],
  6: ["Bill Russell", "Julius Erving", "LeBron James"],
  7: ["Pete Maravich", "Kevin Durant"],
  8: ["Kobe Bryant"],
  11: ["Isiah Thomas", "Yao Ming"],
  12: ["John Stockton"],
  13: ["Wilt Chamberlain", "Steve Nash", "James Harden", "Paul George"],
  14: ["Bob Cousy"],
  15: ["Vince Carter", "Earl Monroe", "Carmelo Anthony"],
  21: ["Tim Duncan", "Kevin Garnett", "Dominique Wilkins"],
  22: ["Elgin Baylor", "Clyde Drexler"],
  23: ["Michael Jordan", "LeBron James", "Draymond Green"],
  24: ["Kobe Bryant", "Rick Barry", "Moses Malone"],
  30: ["Stephen Curry", "Bernard King"],
  31: ["Reggie Miller"],
  32: ["Magic Johnson", "Karl Malone", "Kevin McHale", "Bill Walton", "Shaquille O'Neal"],
  33: ["Larry Bird", "Kareem Abdul-Jabbar", "Patrick Ewing", "Scottie Pippen", "Alonzo Mourning", "Grant Hill"],
  34: ["Shaquille O'Neal", "Charles Barkley", "Hakeem Olajuwon", "Paul Pierce", "Ray Allen", "Giannis Antetokounmpo"],
  35: ["Kevin Durant"],
  41: ["Dirk Nowitzki"],
  44: ["Jerry West", "George Gervin"],
  50: ["David Robinson"],
  55: ["Dikembe Mutombo"],
  91: ["Dennis Rodman"],
};

async function db(path, method, body, prefer) {
  const res = await fetch(`${DB}/${path}`, {
    method,
    headers: { apikey: key, "Content-Type": "application/json", ...(prefer && { Prefer: prefer }) },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Database ${res.status}: ${await res.text()}`);
}

const teams = [...(await mlb()), ...(await nhl()), ...(await nfl())];
const nbaTeams = await nba();
await nbaHistory(nbaTeams).catch((error) => console.log(`Older NBA players skipped: ${error.message}`));
for (const [n, names] of Object.entries(NBA_LEGENDS)) for (const name of names) add(name, [`num:${n}`], 20);
teams.push(...nbaTeams);

const count = new Map();
for (const a of athletes.values()) for (const tag of a.tags) count.set(tag, (count.get(tag) ?? 0) + 1);

const prompts = [];
const ask = (id, label) => (count.get(id) ?? 0) >= 40 && prompts.push({ id, label });
for (let n = 0; n <= 99; n++) ask(`num:${n}`, `Name an athlete who wears or wore #${n}`);
for (const team of new Set(teams)) ask(`team:${team}`, `Name a player who has played for the ${team}`);
const PLACES = { se: "Sweden", fi: "Finland", ru: "Russia", us: "the USA", cz: "Czechia", dr: "the Dominican Republic", ve: "Venezuela", jp: "Japan", cu: "Cuba", pr: "Puerto Rico" };
for (const [sport, codes] of [["nhl", ["se", "fi", "ru", "us", "cz"]], ["mlb", ["dr", "ve", "jp", "cu", "pr"]]])
  for (const c of codes) ask(`born:${sport}:${c}`, `Name an ${sport.toUpperCase()} player born in ${PLACES[c]}`);
for (const [college] of [...colleges].sort((a, b) => b[1].size - a[1].size).slice(0, 20))
  ask(`college:${college}`, `Name an NFL player who went to college at ${college}`);

const rows = [...athletes].map(([name, a]) => ({ name, tags: [...a.tags], fame: a.fame })).filter((r) => r.tags.length);
console.log(`${rows.length} athletes, ${prompts.length} questions`);
if (rows.length < 20000) throw new Error("Far too few athletes; a source is probably down. Nothing was changed.");

for (let i = 0; i < rows.length; i += 2000) {
  await db("bk_athletes?on_conflict=name", "POST", rows.slice(i, i + 2000), "resolution=merge-duplicates");
}
await db("bk_prompts?on_conflict=id", "POST", prompts, "resolution=merge-duplicates");
console.log(`Loaded. #34 has ${count.get("num:34")} athletes.`);
