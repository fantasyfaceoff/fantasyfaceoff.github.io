// Run by GitHub Actions: gathers athletes from public sources and loads them into
// the database so Ball Knowledge can judge answers. Safe to run again any time.
import { buildQuestions, position, teamRows } from "./ball-questions.mjs";

const DB = "https://jzdxiydawuzbjztufyly.supabase.co/rest/v1";
const key = process.env.SUPABASE_SECRET_KEY;
if (!key) throw new Error("The SUPABASE_SECRET_KEY secret is not set.");

const STARTED = Date.now();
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
    if (attempt === 8) throw new Error(`${res?.status ?? "network error"} for ${url}`);
    // A busy site says how long to wait; give it at least that.
    const asked = Number(res?.headers.get("retry-after")) * 1000 || 0;
    await sleep(Math.min(120000, Math.max(asked, attempt * (res?.status === 429 ? 10000 : 3000))));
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

// Which league champion each season's roster belonged to, for counting NHL rings.
const CUPS = {
  MTL: [1956, 1957, 1958, 1959, 1960, 1965, 1966, 1968, 1969, 1971, 1973, 1976, 1977, 1978, 1979, 1986, 1993],
  TOR: [1962, 1963, 1964, 1967], CHI: [1961, 2010, 2013, 2015], BOS: [1970, 1972, 2011], PHI: [1974, 1975],
  NYI: [1980, 1981, 1982, 1983], EDM: [1984, 1985, 1987, 1988, 1990], CGY: [1989], PIT: [1991, 1992, 2009, 2016, 2017],
  NYR: [1994], NJD: [1995, 2000, 2003], COL: [1996, 2001, 2022], DET: [1997, 1998, 2002, 2008], DAL: [1999],
  TBL: [2004, 2020, 2021], CAR: [2006, 2026], ANA: [2007], LAK: [2012, 2014], WSH: [2018], STL: [2019], VGK: [2023], FLA: [2024, 2025],
};

// The facts that depend on which team and season a player was on.
const stint = (sport, team, year, number) => {
  if (!team) return [];
  const n = /^\d{1,2}$/.test(String(number ?? "")) ? String(number) : null;
  return [`team:${sport}:${team}`, `ty:${sport}:${team}:${Math.floor(year / 10) * 10}`, `dec:${sport}:${Math.floor(year / 10) * 10}`, n && `tn:${sport}:${team}:${n}`];
};
const numbers = (sport, n) => (numberTag(n) ? [numberTag(n), `num:${sport}:${String(n).trim()}`] : []);

async function mlb() {
  const teams = new Map((await get("https://statsapi.mlb.com/api/v1/teams?sportId=1")).teams.map((t) => [t.id, t.name]));
  const born = { "Dominican Republic": "dr", Venezuela: "ve", Japan: "jp", Cuba: "cu", "Puerto Rico": "pr", Canada: "ca", Mexico: "mx", "South Korea": "kr", Colombia: "co", Panama: "pa", Curacao: "cw" };
  for (let year = 1920; year <= NOW; year++) {
    const data = await get(`https://statsapi.mlb.com/api/v1/sports/1/players?season=${year}`);
    for (const p of data?.people ?? []) {
      const team = teams.get(p.currentTeam?.id);
      const pitcher = p.primaryPosition?.abbreviation === "P";
      add(p.fullName, [
        ...numbers("mlb", p.primaryNumber),
        ...stint("mlb", team, year, p.primaryNumber),
        position("mlb", p.primaryPosition?.abbreviation),
        born[p.birthCountry] && `born:mlb:${born[p.birthCountry]}`,
        p.birthCountry === "USA" && p.birthStateProvince && `born:mlb:${p.birthStateProvince}`,
        pitcher && p.pitchHand?.code === "L" && "hand:mlb:lp",
        p.batSide?.code === "S" && "hand:mlb:sw",
      ]);
    }
  }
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
  const born = { SWE: "se", FIN: "fi", RUS: "ru", USA: "us", CAN: "ca", CZE: "cz", SVK: "sk", CHE: "ch", DEU: "de", LVA: "lv" };
  const cups = new Map(); // name -> Stanley Cups won
  for (const [abbr, team] of Object.entries(NHL)) {
    const seasons = (await get(`https://api-web.nhle.com/v1/roster-season/${abbr}`)) ?? [];
    for (const season of seasons) {
      const roster = await get(`https://api-web.nhle.com/v1/roster/${abbr}/${season}`);
      const year = Number(String(season).slice(4));
      for (const p of [...(roster?.forwards ?? []), ...(roster?.defensemen ?? []), ...(roster?.goalies ?? [])]) {
        const name = `${p.firstName.default} ${p.lastName.default}`;
        add(name, [
          ...numbers("nhl", p.sweaterNumber),
          ...stint("nhl", team, year, p.sweaterNumber),
          position("nhl", p.positionCode),
          born[p.birthCountry] && `born:nhl:${born[p.birthCountry]}`,
          p.positionCode === "G" && p.shootsCatches === "R" && "hand:nhl:lg",
        ]);
        if (CUPS[abbr]?.includes(year)) cups.set(name, (cups.get(name) ?? 0) + 1);
      }
      await sleep(60);
    }
  }
  for (const [name, n] of cups) add(name, [`rings:nhl:${n}`], 0);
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

async function nfl() {
  for (let year = 1920; year <= NOW; year++) {
    const text = await get(`https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_${year}.csv`, "text");
    if (!text) continue;
    for (const p of csv(text)) {
      const team = NFL[nflTeam(p.team, year)];
      const college = String(p.college ?? "").split(";")[0].trim().replace(/:/g, "");
      const jersey = p.jersey_number !== "0" ? p.jersey_number : null;
      add(p.full_name, [
        ...numbers("nfl", jersey),
        ...stint("nfl", team, year, jersey),
        position("nfl", p.position),
        college && `college:${college}`,
      ]);
    }
  }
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
      if (!seen.has(id)) seen.add(id), rows.push([p.athlete_display_name, team, p.athlete_jersey, year, p.athlete_position_abbreviation]);
    }
  }
  for (const [name, team, jersey, year, pos] of rows)
    add(name, [...numbers("nba", jersey), ...stint("nba", names.get(team), year, jersey), position("nba", pos)]);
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
    for (const r of rows) add(r.name.value, [`team:nba:${team}`], Math.ceil(Number(r.links.value) / 3));
    await sleep(1000);
  }
  const numbered = await query(
    `SELECT ?name ?num WHERE { ?p wdt:P106 wd:Q3665646; rdfs:label ?name. FILTER(LANG(?name)="en") { ?p wdt:P1618 ?num } UNION { ?p p:P54 ?s. ?s pq:P1618 ?num } }`,
  );
  for (const r of numbered) add(r.name.value, numbers("nba", r.num.value), 0);
}

// Jersey numbers from the info box of every player's Wikipedia article. This is
// what covers older NFL and NBA players, whose numbers the sources above lack.
// Championships and awards, as written in the info box's list of highlights.
function honours(sport, text) {
  const plain = text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");
  const out = [];
  const title = { nfl: "Super Bowl champion", nba: "NBA champion", mlb: "World Series champion" }[sport];
  const ring = plain.match(new RegExp(`(?:(\\d+)\\s*(?:\u00d7|x|&times;)\\s*)?${title}`, "i"));
  if (ring) out.push(`rings:${sport}:${ring[1] ?? 1}`);
  const has = (re) => re.test(plain);
  if (has({ nfl: /NFL Most Valuable Player|NFL MVP/i, nba: /(?<!Finals )NBA Most Valuable Player|NBA MVP(?! Finals)/i, mlb: /\b[AN]L MVP\b/i }[sport])) out.push(`mvp:${sport}`);
  if (has({ nfl: /Pro Bowl \(|\u00d7\s*Pro Bowl|\*\s*Pro Bowl/i, nba: /NBA All-Star(?! Game MVP)/i, mlb: /\bAll-Star\b/i }[sport])) out.push(`star:${sport}`);
  if (has(/Rookie of the Year/i) && (sport !== "nfl" || has(/NFL (Offensive |Defensive )?Rookie of the Year/i))) out.push(`roy:${sport}`);
  if (/^\s*\|\s*(?:HOF|HOF_player|hofdate|HOF_year|pfhof)\s*=\s*[^\s|}]/im.test(text)) out.push(`hof:${sport}`);
  if (sport === "nfl" && has(/Heisman Trophy \(/i)) out.push("heisman");
  return out;
}

async function wikipedia(template, sport) {
  const began = Date.now();
  let more = {};
  let found = 0;
  for (let page = 0; more && page < 1500 && Date.now() - began < 95 * 60000; page++) {
    const query = new URLSearchParams({
      action: "query", format: "json", formatversion: "2", generator: "embeddedin", geititle: template,
      geinamespace: "0", geilimit: "50", prop: "revisions", rvprop: "content", rvslots: "main", rvsection: "0", ...more,
    });
    const data = await get(`https://en.wikipedia.org/w/api.php?${query}`);
    for (const p of data?.query?.pages ?? []) {
      let text = p.revisions?.[0]?.slots?.main?.content;
      if (!text) continue;
      text = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "");
      for (let before = ""; before !== text; ) (before = text), (text = text.replace(/\{\{(?:efn|sfn|refn|cite)[^{}]*\}\}/gi, ""));
      const value = text.match(/^\s*\|\s*(?:career_number|number)\s*=([^\n|]*)/im)?.[1] ?? "";
      const worn = (value.match(/\b\d{1,2}\b/g) ?? []).flatMap((n) => numbers(sport, n));
      const won = honours(sport, text);
      const name = p.title.replace(/ \(.*\)$/, "");
      // Honours only add to players the other sources already list, or who have a number.
      if (worn.length || (won.length && athletes.has(name))) add(name, [...worn, ...won]), found++;
    }
    more = data?.continue;
    await sleep(1200);
  }
  console.log(`${template}: details for ${found} players`);
}

const LEGENDS = {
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

await mlb();
await nhl();
await nfl();
const nbaTeams = await nba();
await nbaHistory(nbaTeams).catch((error) => console.log(`Older NBA players skipped: ${error.message}`));
for (const [template, sport] of [["Template:Infobox NFL biography", "nfl"], ["Template:Infobox basketball biography", "nba"], ["Template:Infobox baseball biography", "mlb"]])
  await wikipedia(template, sport).catch((error) => console.log(`${template} skipped: ${error.message}`));
for (const [n, names] of Object.entries(LEGENDS)) for (const name of names) add(name, numbers("nba", n), 20);
const FOOTBALL = {
  7: ["John Elway"], 8: ["Steve Young", "Troy Aikman"], 12: ["Tom Brady", "Joe Namath", "Terry Bradshaw"], 13: ["Dan Marino"],
  16: ["Joe Montana"], 19: ["Johnny Unitas"], 20: ["Barry Sanders", "Ed Reed"], 21: ["Deion Sanders", "LaDainian Tomlinson"],
  22: ["Emmitt Smith"], 32: ["Jim Brown", "O. J. Simpson", "Franco Harris", "Marcus Allen"], 33: ["Tony Dorsett"],
  34: ["Walter Payton", "Earl Campbell", "Bo Jackson", "Herschel Walker", "Thurman Thomas", "Ricky Williams"],
  40: ["Gale Sayers"], 51: ["Dick Butkus"], 56: ["Lawrence Taylor"], 80: ["Jerry Rice"], 92: ["Reggie White"],
};
for (const [n, names] of Object.entries(FOOTBALL)) for (const name of names) add(name, numbers("nfl", n), 20);
const BASEBALL = {
  2: ["Derek Jeter"], 3: ["Babe Ruth"], 4: ["Lou Gehrig"], 5: ["Joe DiMaggio", "Johnny Bench", "George Brett"],
  6: ["Stan Musial"], 7: ["Mickey Mantle"], 8: ["Yogi Berra", "Cal Ripken Jr."], 9: ["Ted Williams"],
  14: ["Pete Rose", "Ernie Banks"], 19: ["Tony Gwynn"], 20: ["Frank Robinson", "Mike Schmidt"], 21: ["Roberto Clemente"],
  24: ["Willie Mays", "Ken Griffey Jr."], 25: ["Barry Bonds"], 30: ["Nolan Ryan"], 31: ["Greg Maddux", "Mike Piazza"],
  32: ["Sandy Koufax", "Steve Carlton"], 34: ["Nolan Ryan", "Fernando Valenzuela", "Kirby Puckett", "Rollie Fingers", "David Ortiz"],
  42: ["Jackie Robinson", "Mariano Rivera"], 44: ["Hank Aaron", "Reggie Jackson"], 45: ["Bob Gibson", "Pedro Martinez"],
  51: ["Randy Johnson", "Ichiro Suzuki"],
};
for (const [n, names] of Object.entries(BASEBALL)) for (const name of names) add(name, numbers("mlb", n), 20);
// Famous multiple champions, in case an article is missed. The biggest count wins.
const RINGS = {
  nba: { "Bill Russell": 11, "Robert Horry": 7, "Michael Jordan": 6, "Scottie Pippen": 6, "Kareem Abdul-Jabbar": 6, "Kobe Bryant": 5, "Magic Johnson": 5, "Tim Duncan": 5, "Shaquille O'Neal": 4, "LeBron James": 4, "Stephen Curry": 4, "Klay Thompson": 4, "Draymond Green": 4, "Larry Bird": 3 },
  nfl: { "Tom Brady": 7, "Joe Montana": 4, "Terry Bradshaw": 4, "Rob Gronkowski": 4, "Troy Aikman": 3, "Patrick Mahomes": 3, "Travis Kelce": 3, "Chris Jones": 3 },
  mlb: { "Yogi Berra": 10, "Joe DiMaggio": 9, "Mickey Mantle": 7, "Derek Jeter": 5, "Mariano Rivera": 5 },
  nhl: { "Henri Richard": 11, "Jean Beliveau": 10, "Mark Messier": 6, "Wayne Gretzky": 4, "Sidney Crosby": 3, "Evgeni Malkin": 3, "Patrick Kane": 3, "Jonathan Toews": 3, "Duncan Keith": 3 },
};
for (const [sport, players] of Object.entries(RINGS)) for (const [name, n] of Object.entries(players)) add(name, [`rings:${sport}:${n}`], 0);

const built = buildQuestions(athletes);
const rows = [...built.rows, ...teamRows()];
const prompts = built.prompts.map((p) => ({ ...p, made: STARTED }));
const tally = (level) => prompts.filter((p) => p.level === level).length;
console.log(`${rows.length} athletes, ${prompts.length} questions: ${tally("easy")} easy, ${tally("hard")} hard`);
if (rows.length < 20000 || prompts.length < 1000) throw new Error("Far too little data; a source is probably down. Nothing was changed.");
for (let i = 0; i < rows.length; i += 2000) {
  await db("bk_athletes?on_conflict=name", "POST", rows.slice(i, i + 2000), "resolution=merge-duplicates");
}
for (let i = 0; i < prompts.length; i += 1000) {
  await db("bk_prompts?on_conflict=id", "POST", prompts.slice(i, i + 1000), "resolution=merge-duplicates");
}
await db(`bk_prompts?made=lt.${STARTED}`, "DELETE"); // questions from an older load
console.log("Loaded.");
