// Turns the facts ball-data.mjs gathers into thousands of Ball Knowledge questions,
// each marked easy or hard. A question's id is also the tag its answers carry.

export const SPORTS = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" };

// ---------- teams ----------

const list = (s) => s.split(", ");

const DIVISIONS = {
  nfl: {
    AFC: list("Buffalo Bills, Miami Dolphins, New England Patriots, New York Jets, Baltimore Ravens, Cincinnati Bengals, Cleveland Browns, Pittsburgh Steelers, Houston Texans, Indianapolis Colts, Jacksonville Jaguars, Tennessee Titans, Denver Broncos, Kansas City Chiefs, Las Vegas Raiders, Los Angeles Chargers"),
    NFC: list("Dallas Cowboys, New York Giants, Philadelphia Eagles, Washington Commanders, Chicago Bears, Detroit Lions, Green Bay Packers, Minnesota Vikings, Atlanta Falcons, Carolina Panthers, New Orleans Saints, Tampa Bay Buccaneers, Arizona Cardinals, Los Angeles Rams, San Francisco 49ers, Seattle Seahawks"),
  },
  nba: {
    "Eastern Conference": list("Boston Celtics, Brooklyn Nets, New York Knicks, Philadelphia 76ers, Toronto Raptors, Chicago Bulls, Cleveland Cavaliers, Detroit Pistons, Indiana Pacers, Milwaukee Bucks, Atlanta Hawks, Charlotte Hornets, Miami Heat, Orlando Magic, Washington Wizards"),
    "Western Conference": list("Denver Nuggets, Minnesota Timberwolves, Oklahoma City Thunder, Portland Trail Blazers, Utah Jazz, Golden State Warriors, LA Clippers, Los Angeles Lakers, Phoenix Suns, Sacramento Kings, Dallas Mavericks, Houston Rockets, Memphis Grizzlies, New Orleans Pelicans, San Antonio Spurs"),
  },
  mlb: {
    "American League": list("Baltimore Orioles, Boston Red Sox, New York Yankees, Tampa Bay Rays, Toronto Blue Jays, Chicago White Sox, Cleveland Guardians, Detroit Tigers, Kansas City Royals, Minnesota Twins, Houston Astros, Los Angeles Angels, Athletics, Seattle Mariners, Texas Rangers"),
    "National League": list("Atlanta Braves, Miami Marlins, New York Mets, Philadelphia Phillies, Washington Nationals, Chicago Cubs, Cincinnati Reds, Milwaukee Brewers, Pittsburgh Pirates, St. Louis Cardinals, Arizona Diamondbacks, Colorado Rockies, Los Angeles Dodgers, San Diego Padres, San Francisco Giants"),
  },
  nhl: {
    "Eastern Conference": list("Boston Bruins, Buffalo Sabres, Detroit Red Wings, Florida Panthers, Montreal Canadiens, Ottawa Senators, Tampa Bay Lightning, Toronto Maple Leafs, Carolina Hurricanes, Columbus Blue Jackets, New Jersey Devils, New York Islanders, New York Rangers, Philadelphia Flyers, Pittsburgh Penguins, Washington Capitals"),
    "Western Conference": list("Chicago Blackhawks, Colorado Avalanche, Dallas Stars, Minnesota Wild, Nashville Predators, St. Louis Blues, Utah Mammoth, Winnipeg Jets, Anaheim Ducks, Calgary Flames, Edmonton Oilers, Los Angeles Kings, San Jose Sharks, Seattle Kraken, Vancouver Canucks, Vegas Golden Knights"),
  },
};

const ALL_TEAMS = Object.values(DIVISIONS).flatMap((d) => Object.values(d).flat());

const TITLE = { nfl: "a Super Bowl", nba: "an NBA championship", mlb: "a World Series", nhl: "a Stanley Cup" };

// Champions by league, for seasons ending 2017 through 2026.
const LAST_TEN = {
  nfl: list("New England Patriots, Philadelphia Eagles, Kansas City Chiefs, Tampa Bay Buccaneers, Los Angeles Rams, Seattle Seahawks"),
  nba: list("Golden State Warriors, Toronto Raptors, Los Angeles Lakers, Milwaukee Bucks, Denver Nuggets, Boston Celtics, Oklahoma City Thunder, New York Knicks"),
  mlb: list("Houston Astros, Boston Red Sox, Washington Nationals, Los Angeles Dodgers, Atlanta Braves, Texas Rangers, Milwaukee Brewers"),
  nhl: list("Pittsburgh Penguins, Washington Capitals, St. Louis Blues, Tampa Bay Lightning, Colorado Avalanche, Vegas Golden Knights, Florida Panthers, Carolina Hurricanes"),
};

const SINCE_2000 = {
  nfl: [...LAST_TEN.nfl, ...list("Baltimore Ravens, Pittsburgh Steelers, Indianapolis Colts, New York Giants, New Orleans Saints, Green Bay Packers, Denver Broncos")],
  nba: [...LAST_TEN.nba, ...list("San Antonio Spurs, Detroit Pistons, Miami Heat, Dallas Mavericks, Cleveland Cavaliers")],
  mlb: [...LAST_TEN.mlb, ...list("New York Yankees, Arizona Diamondbacks, Los Angeles Angels, Miami Marlins, Chicago White Sox, St. Louis Cardinals, Philadelphia Phillies, San Francisco Giants, Chicago Cubs, Kansas City Royals")],
  nhl: [...LAST_TEN.nhl, ...list("New Jersey Devils, Detroit Red Wings, Anaheim Ducks, Chicago Blackhawks, Boston Bruins, Los Angeles Kings")],
};

const NEVER = list(
  "Arizona Cardinals, Atlanta Falcons, Buffalo Bills, Carolina Panthers, Cincinnati Bengals, Cleveland Browns, Detroit Lions, Houston Texans, Jacksonville Jaguars, Los Angeles Chargers, Minnesota Vikings, Tennessee Titans, " +
    "Phoenix Suns, Utah Jazz, LA Clippers, Memphis Grizzlies, Minnesota Timberwolves, New Orleans Pelicans, Charlotte Hornets, Orlando Magic, Brooklyn Nets, Indiana Pacers, " +
    "Colorado Rockies, Seattle Mariners, San Diego Padres, Tampa Bay Rays, " +
    "Buffalo Sabres, Vancouver Canucks, San Jose Sharks, Nashville Predators, Minnesota Wild, Columbus Blue Jackets, Winnipeg Jets, Ottawa Senators, Seattle Kraken, Utah Mammoth",
);

const TEAM_QUESTIONS = [
  ["champ10", "Name a team that has won its sport's championship in the last 10 years", "easy", Object.values(LAST_TEN).flat()],
  ["champ2000", "Name a team that has won its sport's championship since 2000", "easy", Object.values(SINCE_2000).flat()],
  ["never", "Name a team that has never won its sport's championship", "hard", NEVER],
  ["any", "Name any NFL, NBA, MLB or NHL team", "easy", ALL_TEAMS],
  ["animal", "Name a team named after an animal", "easy", ALL_TEAMS.filter((t) => /(Bills|Dolphins|Ravens|Bengals|Colts|Jaguars|Broncos|Rams|Eagles|Bears|Lions|Falcons|Panthers|Cardinals|Seahawks|Bulls|Bucks|Hawks|Hornets|Timberwolves|Grizzlies|Pelicans|Raptors|Orioles|Blue Jays|Tigers|Cubs|Marlins|Diamondbacks|Bruins|Penguins|Ducks|Sharks|Coyotes|Kraken|Mammoth)$/.test(t))],
  ["california", "Name a team based in California", "easy", list("Los Angeles Rams, Los Angeles Chargers, San Francisco 49ers, Golden State Warriors, LA Clippers, Los Angeles Lakers, Sacramento Kings, Los Angeles Angels, Los Angeles Dodgers, San Diego Padres, San Francisco Giants, Anaheim Ducks, Los Angeles Kings, San Jose Sharks, Athletics")],
  ["newyork", "Name a team with New York, Brooklyn or New Jersey in its name", "hard", ALL_TEAMS.filter((t) => /New York|Brooklyn|New Jersey/.test(t))],
  ["canada", "Name a team based in Canada", "hard", list("Toronto Raptors, Toronto Blue Jays, Montreal Canadiens, Ottawa Senators, Toronto Maple Leafs, Winnipeg Jets, Calgary Flames, Edmonton Oilers, Vancouver Canucks")],
  ["no-s", "Name a team whose name does not end in the letter S", "hard", ALL_TEAMS.filter((t) => !t.endsWith("s"))],
  ["color", "Name a team with a color in its name", "hard", ALL_TEAMS.filter((t) => /\b(Red|White|Blue|Golden|Browns|Reds|Blues)\b/.test(t))],
  ...Object.entries(SPORTS).flatMap(([sport, label]) => [
    [`champ10-${sport}`, `Name a team that has won ${TITLE[sport]} in the last 10 years`, "hard", LAST_TEN[sport]],
    [`champ2000-${sport}`, `Name a team that has won ${TITLE[sport]} since 2000`, "easy", SINCE_2000[sport]],
    [`league-${sport}`, `Name any ${label} team`, "easy", Object.values(DIVISIONS[sport]).flat()],
    [`never-${sport}`, `Name an ${label} team that has never won ${TITLE[sport]}`, "hard", NEVER.filter((t) => Object.values(DIVISIONS[sport]).flat().includes(t))],
    ...Object.entries(DIVISIONS[sport]).map(([side, teams]) => [`side-${sport}-${side}`, `Name a team in the ${label}'s ${side}`, "easy", teams]),
  ]),
].filter(([, , , teams]) => teams.length >= 6);

const LONG_NICKNAMES = ["Red Sox", "White Sox", "Blue Jays", "Maple Leafs", "Red Wings", "Blue Jackets", "Golden Knights", "Trail Blazers"];
const nickname = (team) => LONG_NICKNAMES.find((n) => team.endsWith(n)) ?? team.split(" ").at(-1);
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Teams are answers too. "Celtics" counts the same as "Boston Celtics", unless two
// leagues share the nickname (Rangers, Giants...), where the city is needed.
export function teamRows() {
  const tags = new Map();
  for (const [id, , , teams] of TEAM_QUESTIONS)
    for (const t of teams) tags.set(t, [...(tags.get(t) ?? []), `tm:${id}`]);
  const uses = new Map();
  for (const t of ALL_TEAMS) uses.set(nickname(t), (uses.get(nickname(t)) ?? 0) + 1);
  return [...tags].flatMap(([name, t]) => {
    const short = nickname(name);
    const row = { name, tags: t, fame: 10, same: null };
    return short !== name && uses.get(short) === 1 ? [row, { name: short, tags: t, fame: 1, same: norm(name) }] : [row];
  });
}

// ---------- athletes ----------

const POSITIONS = {
  nfl: { QB: "quarterback", RB: "running back", WR: "wide receiver", TE: "tight end", K: "kicker", P: "punter", LB: "linebacker", DB: "defensive back", OL: "offensive lineman", DL: "defensive lineman" },
  mlb: { P: "pitcher", C: "catcher", "1B": "first baseman", "2B": "second baseman", "3B": "third baseman", SS: "shortstop", OF: "outfielder" },
  nhl: { F: "forward", D: "defenseman", G: "goalie" },
  nba: { G: "guard", F: "forward", C: "center" },
};

export function position(sport, code) {
  const c = String(code ?? "").toUpperCase();
  const same = {
    nfl: { HB: "RB", FB: "RB", ILB: "LB", OLB: "LB", MLB: "LB", CB: "DB", S: "DB", SS: "DB", FS: "DB", T: "OL", G: "OL", C: "OL", OT: "OL", OG: "OL", DE: "DL", DT: "DL", NT: "DL" },
    mlb: { LF: "OF", CF: "OF", RF: "OF" },
    nhl: { C: "F", L: "F", R: "F" },
    nba: { PG: "G", SG: "G", SF: "F", PF: "F" },
  }[sport];
  const p = same[c] ?? c;
  return POSITIONS[sport][p] ? `pos:${sport}:${p}` : null;
}

export const PLACES = {
  "nhl:se": "Sweden", "nhl:fi": "Finland", "nhl:ru": "Russia", "nhl:us": "the USA", "nhl:ca": "Canada", "nhl:cz": "Czechia", "nhl:sk": "Slovakia", "nhl:ch": "Switzerland", "nhl:de": "Germany", "nhl:lv": "Latvia",
  "mlb:dr": "the Dominican Republic", "mlb:ve": "Venezuela", "mlb:jp": "Japan", "mlb:cu": "Cuba", "mlb:pr": "Puerto Rico", "mlb:ca": "Canada", "mlb:mx": "Mexico", "mlb:kr": "South Korea", "mlb:co": "Colombia", "mlb:pa": "Panama", "mlb:cw": "Curaçao",
  "mlb:CA": "California", "mlb:TX": "Texas", "mlb:FL": "Florida", "mlb:NY": "New York", "mlb:PA": "Pennsylvania", "mlb:OH": "Ohio", "mlb:IL": "Illinois", "mlb:GA": "Georgia", "mlb:NC": "North Carolina", "mlb:AL": "Alabama", "mlb:MI": "Michigan", "mlb:MA": "Massachusetts", "mlb:MO": "Missouri", "mlb:LA": "Louisiana", "mlb:TN": "Tennessee", "mlb:NJ": "New Jersey", "mlb:VA": "Virginia", "mlb:OK": "Oklahoma", "mlb:WA": "Washington",
  "mlb:AK": "Alaska", "mlb:AZ": "Arizona", "mlb:AR": "Arkansas", "mlb:CO": "Colorado", "mlb:CT": "Connecticut", "mlb:DE": "Delaware", "mlb:DC": "Washington, D.C.", "mlb:HI": "Hawaii", "mlb:ID": "Idaho", "mlb:IN": "Indiana", "mlb:IA": "Iowa", "mlb:KS": "Kansas", "mlb:KY": "Kentucky", "mlb:ME": "Maine", "mlb:MD": "Maryland", "mlb:MN": "Minnesota", "mlb:MS": "Mississippi", "mlb:MT": "Montana", "mlb:NE": "Nebraska", "mlb:NV": "Nevada", "mlb:NH": "New Hampshire", "mlb:NM": "New Mexico", "mlb:ND": "North Dakota", "mlb:OR": "Oregon", "mlb:RI": "Rhode Island", "mlb:SC": "South Carolina", "mlb:SD": "South Dakota", "mlb:UT": "Utah", "mlb:VT": "Vermont", "mlb:WV": "West Virginia", "mlb:WI": "Wisconsin", "mlb:WY": "Wyoming",
};

const AN = (label) => (/^[AEFHILMNORSX]/.test(label) ? "an" : "a");
const an = (word) => (/^[aeio]/.test(word) ? "an" : "a");

// athletes: Map name -> { tags: Set of facts, fame }. Adds the combined facts,
// writes the questions, and returns the rows with only the tags that are asked.
export function buildQuestions(athletes) {
  for (const [name, a] of athletes) {
    const parts = name.replace(/\s+(Jr|Sr|II|III|IV)\.?$/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/);
    const first = parts[0][0]?.toUpperCase();
    const last = parts.length > 1 ? parts.at(-1)[0]?.toUpperCase() : null;
    const sports = new Map(); // sport -> { teams, positions, numbers, college }
    let college = null;
    for (const t of a.tags) {
      const [kind, sport, value] = t.split(":");
      if (kind === "college") college = sport;
      if (!SPORTS[sport]) continue;
      if (!sports.has(sport)) sports.set(sport, { team: [], pos: [], num: [] });
      if (kind in sports.get(sport)) sports.get(sport)[kind].push(value);
    }
    for (const [sport, s] of sports) {
      if (/^[A-Z]$/.test(first)) a.tags.add(`first:${sport}:${first}`);
      if (/^[A-Z]$/.test(last)) a.tags.add(`last:${sport}:${last}`);
      const teams = [...new Set(s.team)].sort();
      if (teams.length >= 2) a.tags.add("multi").add(`multi:${sport}`);
      if (teams.length >= 4) a.tags.add(`journey:${sport}`);
      for (const team of teams) for (const p of s.pos) a.tags.add(`tp:${sport}:${team}:${p}`);
      for (let i = 0; i < teams.length; i++) for (let j = i + 1; j < teams.length; j++) a.tags.add(`pair:${sport}:${teams[i]}:${teams[j]}`);
      for (const p of s.pos) for (const n of s.num) a.tags.add(`pn:${sport}:${p}:${n}`);
      if (sport === "nfl" && college) for (const p of s.pos) a.tags.add(`cp:${college}:${p}`);
    }
    if (/^[A-Z]$/.test(first) && /^[A-Z]$/.test(last)) a.tags.add(`init:${first}${last}`);
    for (const t of a.tags) {
      const ring = t.match(/^rings:(\w+):(\d+)$/);
      if (!ring) continue;
      a.tags.add("won").add(`won:${ring[1]}`);
      if (Number(ring[2]) >= 2) a.tags.add("won2").add(`won2:${ring[1]}`);
      if (Number(ring[2]) >= 3) a.tags.add("won3").add(`won3:${ring[1]}`);
    }
  }

  // How many athletes, and how many well known ones, each tag has.
  const pool = new Map();
  const known = new Map();
  for (const a of athletes.values())
    for (const t of a.tags) {
      pool.set(t, (pool.get(t) ?? 0) + 1);
      if (a.fame >= 8) known.set(t, (known.get(t) ?? 0) + 1);
    }

  const prompts = [];
  // min: answers needed to ask it at all. easy: well known answers needed to be easy.
  const ask = (kind, id, label, { min = 12, easy = Infinity, level } = {}) => {
    if ((pool.get(id) ?? 0) < min) return;
    prompts.push({ id, kind, label, level: level ?? ((known.get(id) ?? 0) >= easy ? "easy" : "hard") });
  };

  for (const [id, label, level, teams] of TEAM_QUESTIONS) prompts.push({ id: `tm:${id}`, kind: "teams", label, level });

  const POPULAR = (n) => n <= 35 || n === 44;
  for (let n = 0; n <= 99; n++) {
    ask("number", `num:${n}`, `Name any athlete who wears or wore #${n}`, { level: POPULAR(n) ? "easy" : "hard" });
    for (const [sport, label] of Object.entries(SPORTS))
      ask("sport-number", `num:${sport}:${n}`, `Name ${AN(label)} ${label} player who wears or wore #${n}`, { easy: n <= 35 ? 25 : Infinity });
  }

  const tags = [...pool.keys()];
  const each = (prefix) => tags.filter((t) => t.startsWith(prefix)).map((t) => [t, t.split(":")]);
  const biggest = (entries, limit) => entries.sort((a, b) => (known.get(b[0]) ?? 0) - (known.get(a[0]) ?? 0)).slice(0, limit);

  for (const [t, [, , team]] of each("team:")) ask("team", t, `Name a player who has played for the ${team}`, { level: "easy" });
  for (const [t, [, sport, team, p]] of each("tp:"))
    ask("team-position", t, `Name ${an(POSITIONS[sport][p])} ${POSITIONS[sport][p]} who has played for the ${team}`, { min: 10, easy: 25 });
  for (const [t, [, sport, team, decade]] of each("ty:"))
    ask("team-decade", t, `Name a player who played for the ${team} in the ${decade}s`, { min: 15, easy: Number(decade) >= 1990 ? 50 : Infinity });
  for (const [t, [, , one, two]] of biggest(each("pair:").filter(([t]) => pool.get(t) >= 10), 2000))
    ask("two-teams", t, `Name a player who has played for both the ${one} and the ${two}`, { level: "hard" });
  for (const [t, [, , team, n]] of biggest(each("tn:").filter(([t]) => pool.get(t) >= 8), 2000))
    ask("team-number", t, `Name a player who wore #${n} for the ${team}`, { min: 8, level: "hard" });
  for (const [t, [, sport, p]] of each("pos:"))
    ask("position", t, `Name ${AN(SPORTS[sport])} ${SPORTS[sport]} ${POSITIONS[sport][p]}`, { level: "easy" });
  for (const [t, [, sport, p, n]] of each("pn:"))
    ask("position-number", t, `Name ${sport === "nfl" ? an(POSITIONS[sport][p]) : `${AN(SPORTS[sport])} ${SPORTS[sport]}`} ${POSITIONS[sport][p]} who wore #${n}`, { easy: 60 });
  for (const [t, [, sport, decade]] of each("dec:"))
    ask("decade", t, `Name a player who played in the ${SPORTS[sport]} in the ${decade}s`, { min: 40, easy: Number(decade) >= 1980 ? 40 : Infinity });
  for (const [t, [, sport, letter]] of each("first:"))
    ask("first-letter", t, `Name ${AN(SPORTS[sport])} ${SPORTS[sport]} player whose first name starts with ${letter}`, { min: 15, easy: 120 });
  for (const [t, [, sport, letter]] of each("last:"))
    ask("last-letter", t, `Name ${AN(SPORTS[sport])} ${SPORTS[sport]} player whose last name starts with ${letter}`, { min: 15, easy: 120 });
  for (const [t, [, two]] of biggest(each("init:"), 250))
    ask("initials", t, `Name an athlete with the initials ${two[0]}.${two[1]}.`, { min: 25, easy: 60 });
  for (const [t, [, sport, code]] of each("born:"))
    if (PLACES[`${sport}:${code}`]) ask("born", t, `Name ${AN(SPORTS[sport])} ${SPORTS[sport]} player born in ${PLACES[`${sport}:${code}`]}`, { min: 15, easy: 40 });
  for (const [t, [, college]] of each("college:")) ask("college", t, `Name an NFL player who went to college at ${college}`, { min: 40, easy: 40 });
  for (const [t, [, college, p]] of each("cp:")) ask("college-position", t, `Name ${an(POSITIONS.nfl[p])} ${POSITIONS.nfl[p]} who played college football at ${college}`, { min: 10 });
  for (const [t, [, , side]] of each("hand:")) {
    if (side === "lp") ask("handed", t, "Name a left-handed MLB pitcher", { level: "easy" });
    if (side === "sw") ask("handed", t, "Name a switch hitter in MLB", { level: "hard" });
    if (side === "lg") ask("handed", t, "Name an NHL goalie who catches with their right hand", { level: "hard" });
  }

  ask("teams-played", "multi", "Name a player who has played for multiple teams in their career", { level: "easy" });
  ask("rings", "won", "Name a player who has won a championship", { level: "easy" });
  ask("rings", "won2", "Name a player who has won 2 or more championships", { level: "easy" });
  ask("rings", "won3", "Name a player with 3 or more championships in their career", { level: "hard" });
  for (const [sport, label] of Object.entries(SPORTS)) {
    ask("teams-played", `multi:${sport}`, `Name ${AN(label)} ${label} player who has played for more than one team`, { level: "easy" });
    ask("teams-played", `journey:${sport}`, `Name ${AN(label)} ${label} player who has played for 4 or more teams`, { level: "hard" });
    ask("rings", `won:${sport}`, `Name a player who has won ${TITLE[sport]}`, { level: "easy" });
    ask("rings", `won2:${sport}`, `Name a player who has won 2 or more ${label} championships`, { level: "hard" });
    ask("rings", `won3:${sport}`, `Name a player who has won 3 or more ${label} championships`, { min: 8, level: "hard" });
    ask("awards", `mvp:${sport}`, `Name a player who has won ${AN(label)} ${label} MVP award`, { level: "hard" });
    ask("awards", `star:${sport}`, sport === "nfl" ? "Name a player who has made a Pro Bowl" : `Name a player who has been ${AN(label)} ${label} All-Star`, { level: "easy" });
    ask("awards", `hof:${sport}`, `Name ${AN(label)} ${label} Hall of Famer`, { level: sport === "nhl" ? "hard" : "easy" });
    ask("awards", `roy:${sport}`, `Name a player who won ${label} Rookie of the Year`, { level: "hard" });
  }
  ask("awards", "heisman", "Name a Heisman Trophy winner", { level: "hard" });

  const asked = new Set(prompts.map((p) => p.id));
  const rows = [...athletes]
    .map(([name, a]) => ({ name, tags: [...a.tags].filter((t) => asked.has(t)), fame: a.fame, same: null }))
    .filter((r) => r.tags.length);
  return { rows, prompts };
}
