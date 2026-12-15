// Builds the daily slate of Fantasy Face-Off questions from ESPN's public
// scoreboards and stats feeds. Each question carries the full list of eligible
// athletes for that day, ranked best to worst by the stat the question is about.

export const QUESTIONS_PER_DAY = 7;

const SITE = "https://site.api.espn.com/apis/site/v2/sports";
const STATS = "https://site.web.api.espn.com/apis/common/v3/sports";

export type LeagueKey = "nhl" | "nba" | "mlb" | "mls" | "epl" | "ufc" | "nfl";

export interface SlateEvent {
  id: string;
  league: LeagueKey;
  name: string;
  shortName: string;
  start: string; // ISO timestamp
}

export interface SlateAthlete {
  id: string;
  name: string;
  position: string;
  team: string; // abbreviation, or weight class for UFC
  teamName: string;
  teamLogo: string | null;
  headshot: string;
  stats: string[]; // 3 display values, matching question.statLabels
  eventId: string;
  start: string;
  opponent: string; // e.g. "@ BOS", "vs FLA", "vs Y. Rodriguez"
  tier: "elite" | "gold" | "silver" | "bronze";
}

export interface SlateQuestion {
  id: string;
  index: number;
  league: LeagueKey;
  leagueName: string;
  prompt: string;
  hint: string;
  statLabels: [string, string, string];
  athletes: SlateAthlete[];
}

export interface Slate {
  gameDate: string;
  events: SlateEvent[];
  questions: SlateQuestion[];
}

interface LeagueDef {
  key: LeagueKey;
  name: string;
  sport: string; // ESPN path, e.g. "hockey/nhl"
  headshotPath: string; // ESPN headshot folder
  dayWord: "tonight" | "today";
}

const LEAGUES: LeagueDef[] = [
  { key: "nfl", name: "NFL", sport: "football/nfl", headshotPath: "nfl", dayWord: "today" },
  { key: "nhl", name: "NHL", sport: "hockey/nhl", headshotPath: "nhl", dayWord: "tonight" },
  { key: "nba", name: "NBA", sport: "basketball/nba", headshotPath: "nba", dayWord: "tonight" },
  { key: "mlb", name: "MLB", sport: "baseball/mlb", headshotPath: "mlb", dayWord: "today" },
  { key: "mls", name: "MLS", sport: "soccer/usa.1", headshotPath: "soccer", dayWord: "today" },
  { key: "epl", name: "Premier League", sport: "soccer/eng.1", headshotPath: "soccer", dayWord: "today" },
  { key: "ufc", name: "UFC", sport: "mma/ufc", headshotPath: "mma", dayWord: "tonight" },
];

// ---------------------------------------------------------------------------
// Helpers

export function easternDate(d = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

async function getJSON(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "fantasy-face-off/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

function seeded(seedText: string) {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function headshotUrl(path: string, id: string, href?: string): string {
  const img = href ? href.replace(/^https?:\/\/a\.espncdn\.com/, "") : `/i/headshots/${path}/players/full/${id}.png`;
  return `https://a.espncdn.com/combiner/i?img=${encodeURIComponent(img)}&w=280&h=204`;
}

function tierFor(rank: number, total: number): SlateAthlete["tier"] {
  const pct = rank / Math.max(total, 1);
  if (rank < 3 || pct < 0.04) return "elite";
  if (pct < 0.15) return "gold";
  if (pct < 0.4) return "silver";
  return "bronze";
}

// ---------------------------------------------------------------------------
// Scoreboards

interface TeamInGame {
  eventId: string;
  start: string;
  opponent: string;
  abbr: string;
  name: string;
  logo: string | null;
}

interface LeagueDay {
  def: LeagueDef;
  events: SlateEvent[];
  teams: Map<string, TeamInGame>; // team id -> game info
  raw: any[];
}

async function loadLeagueDay(def: LeagueDef, yyyymmdd: string): Promise<LeagueDay | null> {
  const data = await getJSON(`${SITE}/${def.sport}/scoreboard?dates=${yyyymmdd}`);
  const raw: any[] = (data.events ?? []).filter((e: any) => {
    const state = e.status?.type?.state;
    return state !== "post" && e.status?.type?.name !== "STATUS_POSTPONED" && e.status?.type?.name !== "STATUS_CANCELED";
  });
  if (!raw.length) return null;

  const teams = new Map<string, TeamInGame>();
  const events: SlateEvent[] = raw.map((e) => {
    const comp = e.competitions?.[0];
    if (def.key !== "ufc" && comp) {
      const cs: any[] = comp.competitors ?? [];
      for (const c of cs) {
        const other = cs.find((o) => o !== c);
        const oppAbbr = other?.team?.abbreviation ?? "";
        teams.set(String(c.team.id), {
          eventId: String(e.id),
          start: e.date,
          opponent: c.homeAway === "home" ? `vs ${oppAbbr}` : `@ ${oppAbbr}`,
          abbr: c.team.abbreviation,
          name: c.team.shortDisplayName ?? c.team.displayName,
          logo: c.team.logo ?? null,
        });
      }
    }
    return {
      id: String(e.id),
      league: def.key,
      name: e.name,
      shortName: e.shortName ?? e.name,
      start: e.date,
    };
  });
  return { def, events, teams, raw };
}

// ---------------------------------------------------------------------------
// Stats feeds

interface StatRow {
  id: string;
  name: string;
  position: string;
  teamId: string;
  headshot: string;
  get: (cat: string, stat: string) => { v: number | null; d: string };
}

async function loadByAthlete(day: LeagueDay, category?: string): Promise<StatRow[]> {
  const url =
    `${STATS}/${day.def.sport}/statistics/byathlete?limit=1000&qualified=false` +
    (category ? `&category=${category}` : "");
  const data = await getJSON(url);
  const catIndex = new Map<string, { idx: number; names: string[] }>();
  (data.categories ?? []).forEach((c: any, idx: number) => catIndex.set(c.name, { idx, names: c.names ?? [] }));

  const rows: StatRow[] = [];
  for (const a of data.athletes ?? []) {
    const ath = a.athlete;
    if (!ath || !day.teams.has(String(ath.teamId))) continue;
    const status = ath.status?.type;
    // Football lists many healthy starters as "day-to-day"
    if (status && status !== "active" && !(day.def.key === "nfl" && status === "day-to-day")) continue;
    rows.push({
      id: String(ath.id),
      name: ath.displayName,
      position: ath.position?.abbreviation ?? "",
      teamId: String(ath.teamId),
      headshot: headshotUrl(day.def.headshotPath, String(ath.id), ath.headshot?.href),
      get: (cat, stat) => {
        const c = catIndex.get(cat);
        if (!c) return { v: null, d: "-" };
        const i = c.names.indexOf(stat);
        const entry = (a.categories ?? []).find((x: any) => x.name === cat);
        if (i < 0 || !entry) return { v: null, d: "-" };
        const v = entry.values?.[i];
        return { v: typeof v === "number" && Number.isFinite(v) ? v : null, d: entry.totals?.[i] ?? "-" };
      },
    });
  }
  return rows;
}

async function loadSoccerRosters(day: LeagueDay): Promise<StatRow[]> {
  const teamIds = [...day.teams.keys()];
  const rosters = await Promise.all(
    teamIds.map((id) => getJSON(`${SITE}/${day.def.sport}/teams/${id}/roster`).catch(() => null)),
  );
  const rows: StatRow[] = [];
  rosters.forEach((r, i) => {
    if (!r) return;
    for (const ath of r.athletes ?? []) {
      if (ath.status?.type && ath.status.type !== "active") continue;
      const cats: any[] = ath.statistics?.splits?.categories ?? [];
      rows.push({
        id: String(ath.id),
        name: ath.displayName,
        position: ath.position?.abbreviation ?? "",
        teamId: teamIds[i],
        headshot: headshotUrl("soccer", String(ath.id), ath.headshot?.href),
        get: (cat, stat) => {
          const s = cats.find((c) => c.name === cat)?.stats?.find((x: any) => x.name === stat);
          if (!s) return { v: null, d: "-" };
          return { v: typeof s.value === "number" ? s.value : null, d: s.displayValue ?? String(s.value) };
        },
      });
    }
  });
  return rows;
}

// ---------------------------------------------------------------------------
// Question templates

interface StatSpec {
  label: string;
  cat: string;
  stat: string;
  fixed?: number; // decimals to force
}

interface Template {
  id: string;
  prompt: (def: LeagueDef) => string;
  hint: string;
  filter: (r: StatRow) => boolean;
  sort: StatSpec[]; // first is primary; rest break ties
  ascending?: boolean;
  stats: [StatSpec, StatSpec, StatSpec];
}

const num = (r: StatRow, s: StatSpec) => r.get(s.cat, s.stat).v;

function rankRows(rows: StatRow[], t: Template): StatRow[] {
  return [...rows].sort((a, b) => {
    for (const s of t.sort) {
      const av = num(a, s) ?? -Infinity;
      const bv = num(b, s) ?? -Infinity;
      if (av !== bv) return t.ascending ? av - bv : bv - av;
    }
    return a.name.localeCompare(b.name);
  });
}

const played = (cat: string, stat: string) => (r: StatRow) => (r.get(cat, stat).v ?? 0) > 0;

const NHL: Template[] = [
  {
    id: "nhl-goal",
    prompt: (d) => `Who will score a goal in the NHL ${d.dayWord}?`,
    hint: "Pick any skater. If they light the lamp, you get the point.",
    filter: (r) => r.position !== "G" && played("general", "games")(r),
    sort: [
      { label: "G", cat: "offensive", stat: "goals" },
      { label: "S", cat: "offensive", stat: "shotsTotal" },
    ],
    stats: [
      { label: "G", cat: "offensive", stat: "goals" },
      { label: "A", cat: "offensive", stat: "assists" },
      { label: "PTS", cat: "offensive", stat: "points" },
    ],
  },
  {
    id: "nhl-points",
    prompt: (d) => `Who will record the most points in the NHL ${d.dayWord}?`,
    hint: "Goals and assists both count. Most points across every game wins.",
    filter: (r) => r.position !== "G" && played("general", "games")(r),
    sort: [
      { label: "PTS", cat: "offensive", stat: "points" },
      { label: "A", cat: "offensive", stat: "assists" },
    ],
    stats: [
      { label: "PTS", cat: "offensive", stat: "points" },
      { label: "+/-", cat: "general", stat: "plusMinus" },
      { label: "SOG", cat: "offensive", stat: "shotsTotal" },
    ],
  },
  {
    id: "nhl-saves",
    prompt: (d) => `Which goalie will make the most saves ${d.dayWord}?`,
    hint: "Only goalies. Whoever stops the most pucks takes it.",
    filter: (r) => r.position === "G" && played("general", "games")(r),
    sort: [
      { label: "SV", cat: "defensive", stat: "saves" },
      { label: "W", cat: "general", stat: "wins" },
    ],
    stats: [
      { label: "SV%", cat: "defensive", stat: "savePct" },
      { label: "GAA", cat: "defensive", stat: "avgGoalsAgainst" },
      { label: "W", cat: "general", stat: "wins" },
    ],
  },
];

const NBA: Template[] = [
  {
    id: "nba-points",
    prompt: (d) => `Who will score the most points in the NBA ${d.dayWord}?`,
    hint: "Top scorer across every NBA game on the slate.",
    filter: played("general", "gamesPlayed"),
    sort: [{ label: "PPG", cat: "offensive", stat: "avgPoints" }],
    stats: [
      { label: "PPG", cat: "offensive", stat: "avgPoints" },
      { label: "RPG", cat: "general", stat: "avgRebounds" },
      { label: "APG", cat: "offensive", stat: "avgAssists" },
    ],
  },
  {
    id: "nba-rebounds",
    prompt: (d) => `Who will grab the most rebounds in the NBA ${d.dayWord}?`,
    hint: "Crash the glass. Most total boards wins.",
    filter: played("general", "gamesPlayed"),
    sort: [{ label: "RPG", cat: "general", stat: "avgRebounds" }],
    stats: [
      { label: "RPG", cat: "general", stat: "avgRebounds" },
      { label: "PPG", cat: "offensive", stat: "avgPoints" },
      { label: "BPG", cat: "defensive", stat: "avgBlocks" },
    ],
  },
  {
    id: "nba-assists",
    prompt: (d) => `Who will dish out the most assists in the NBA ${d.dayWord}?`,
    hint: "Find the floor general. Most dimes wins.",
    filter: played("general", "gamesPlayed"),
    sort: [{ label: "APG", cat: "offensive", stat: "avgAssists" }],
    stats: [
      { label: "APG", cat: "offensive", stat: "avgAssists" },
      { label: "PPG", cat: "offensive", stat: "avgPoints" },
      { label: "SPG", cat: "defensive", stat: "avgSteals" },
    ],
  },
  {
    id: "nba-threes",
    prompt: (d) => `Who will hit the most threes in the NBA ${d.dayWord}?`,
    hint: "Most made 3-pointers across the slate.",
    filter: played("general", "gamesPlayed"),
    sort: [
      { label: "3PM", cat: "offensive", stat: "avgThreePointFieldGoalsMade" },
      { label: "3P%", cat: "offensive", stat: "threePointFieldGoalPct" },
    ],
    stats: [
      { label: "3PM", cat: "offensive", stat: "avgThreePointFieldGoalsMade" },
      { label: "3P%", cat: "offensive", stat: "threePointFieldGoalPct" },
      { label: "PPG", cat: "offensive", stat: "avgPoints" },
    ],
  },
];

const MLB_BATTING: Template[] = [
  {
    id: "mlb-hr",
    prompt: (d) => `Who will hit a home run in MLB ${d.dayWord}?`,
    hint: "Any batter. One swing is all it takes.",
    filter: played("batting", "gamesPlayed"),
    sort: [
      { label: "HR", cat: "batting", stat: "homeRuns" },
      { label: "SLG", cat: "batting", stat: "slugAvg" },
    ],
    stats: [
      { label: "HR", cat: "batting", stat: "homeRuns" },
      { label: "AVG", cat: "batting", stat: "avg" },
      { label: "RBI", cat: "batting", stat: "RBIs" },
    ],
  },
];

const MLB_PITCHING: Template[] = [
  {
    id: "mlb-strikeouts",
    prompt: (d) => `Which pitcher will rack up the most strikeouts ${d.dayWord}?`,
    hint: "Most Ks by a single pitcher across the slate.",
    filter: played("pitching", "gamesPlayed"),
    sort: [{ label: "K", cat: "pitching", stat: "strikeouts" }],
    stats: [
      { label: "K", cat: "pitching", stat: "strikeouts" },
      { label: "ERA", cat: "pitching", stat: "ERA" },
      { label: "W", cat: "pitching", stat: "wins" },
    ],
  },
];

const SOCCER: Template[] = [
  {
    id: "goal",
    prompt: (d) => `Who will score in the ${d.name} ${d.dayWord}?`,
    hint: "Any outfield player. Find the net and you're in.",
    filter: (r) => r.position !== "G" && played("general", "appearances")(r),
    sort: [
      { label: "G", cat: "offensive", stat: "totalGoals" },
      { label: "SOT", cat: "offensive", stat: "shotsOnTarget" },
    ],
    stats: [
      { label: "G", cat: "offensive", stat: "totalGoals" },
      { label: "A", cat: "offensive", stat: "goalAssists" },
      { label: "SOT", cat: "offensive", stat: "shotsOnTarget" },
    ],
  },
  {
    id: "assist",
    prompt: (d) => `Who will grab an assist in the ${d.name} ${d.dayWord}?`,
    hint: "Set up a goal and you get the point.",
    filter: (r) => r.position !== "G" && played("general", "appearances")(r),
    sort: [
      { label: "A", cat: "offensive", stat: "goalAssists" },
      { label: "G", cat: "offensive", stat: "totalGoals" },
    ],
    stats: [
      { label: "A", cat: "offensive", stat: "goalAssists" },
      { label: "G", cat: "offensive", stat: "totalGoals" },
      { label: "APP", cat: "general", stat: "appearances" },
    ],
  },
];

// ESPN serves football stats one group at a time, and has no single figure for
// rushing plus receiving touchdowns, so that one is added up here.
const withTouchdowns = (r: StatRow): StatRow => ({
  ...r,
  get: (cat, stat) => {
    if (cat !== "nfl") return r.get(cat, stat);
    const v = (r.get("rushing", "rushingTouchdowns").v ?? 0) + (r.get("receiving", "receivingTouchdowns").v ?? 0);
    return { v, d: String(v) };
  },
});

const spec = (label: string, cat: string, stat: string): StatSpec => ({ label, cat, stat });

const NFL: { rows: "pass" | "rush" | "catch" | "skill"; t: Template }[] = [
  {
    rows: "skill",
    t: {
      id: "nfl-td",
      prompt: (d) => `Who will score a touchdown in the NFL ${d.dayWord}?`,
      hint: "Rushing or receiving. Cross the goal line and you get the point.",
      filter: played("general", "gamesPlayed"),
      sort: [spec("TD", "nfl", "tds"), spec("YDS", "rushing", "rushingYards")],
      stats: [spec("TD", "nfl", "tds"), spec("RUSH", "rushing", "rushingYards"), spec("REC", "receiving", "receivingYards")],
    },
  },
  {
    rows: "pass",
    t: {
      id: "nfl-passing",
      prompt: (d) => `Which quarterback will throw for the most yards ${d.dayWord}?`,
      hint: "Most passing yards across every game.",
      filter: played("general", "gamesPlayed"),
      sort: [spec("YDS", "passing", "passingYards")],
      stats: [spec("YDS", "passing", "passingYards"), spec("TD", "passing", "passingTouchdowns"), spec("INT", "passing", "interceptions")],
    },
  },
  {
    rows: "rush",
    t: {
      id: "nfl-rushing",
      prompt: (d) => `Who will rush for the most yards in the NFL ${d.dayWord}?`,
      hint: "Most rushing yards across every game.",
      filter: played("general", "gamesPlayed"),
      sort: [spec("YDS", "rushing", "rushingYards")],
      stats: [spec("YDS", "rushing", "rushingYards"), spec("ATT", "rushing", "rushingAttempts"), spec("TD", "rushing", "rushingTouchdowns")],
    },
  },
  {
    rows: "catch",
    t: {
      id: "nfl-receiving",
      prompt: (d) => `Who will have the most receiving yards in the NFL ${d.dayWord}?`,
      hint: "Most receiving yards across every game.",
      filter: played("general", "gamesPlayed"),
      sort: [spec("YDS", "receiving", "receivingYards")],
      stats: [spec("YDS", "receiving", "receivingYards"), spec("REC", "receiving", "receptions"), spec("TD", "receiving", "receivingTouchdowns")],
    },
  },
  {
    rows: "catch",
    t: {
      id: "nfl-catches",
      prompt: (d) => `Who will make the most catches in the NFL ${d.dayWord}?`,
      hint: "Most receptions across every game.",
      filter: played("general", "gamesPlayed"),
      sort: [spec("REC", "receiving", "receptions"), spec("YDS", "receiving", "receivingYards")],
      stats: [spec("REC", "receiving", "receptions"), spec("TGT", "receiving", "receivingTargets"), spec("YDS", "receiving", "receivingYards")],
    },
  },
];

function buildFromRows(day: LeagueDay, rows: StatRow[], t: Template): Omit<SlateQuestion, "index"> | null {
  const ranked = rankRows(rows.filter(t.filter), t);
  if (ranked.length < 2) return null;
  const athletes: SlateAthlete[] = ranked.map((r, i) => {
    const g = day.teams.get(r.teamId)!;
    return {
      id: r.id,
      name: r.name,
      position: r.position,
      team: g.abbr,
      teamName: g.name,
      teamLogo: g.logo,
      headshot: r.headshot,
      stats: t.stats.map((s) => r.get(s.cat, s.stat).d) as string[],
      eventId: g.eventId,
      start: g.start,
      opponent: g.opponent,
      tier: tierFor(i, ranked.length),
    };
  });
  return {
    id: `${day.def.key}:${t.id}`,
    league: day.def.key,
    leagueName: day.def.name,
    prompt: t.prompt(day.def),
    hint: t.hint,
    statLabels: t.stats.map((s) => s.label) as [string, string, string],
    athletes,
  };
}

// UFC: fighters come straight off the event card.
function ufcQuestions(day: LeagueDay): Omit<SlateQuestion, "index">[] {
  interface Fighter {
    id: string;
    name: string;
    weightClass: string;
    record: [number, number, number];
    opponent: string;
    eventId: string;
    start: string;
    flag: string | null;
    main: boolean;
  }
  const fighters: Fighter[] = [];
  for (const e of day.raw) {
    const comps: any[] = e.competitions ?? [];
    comps.forEach((c, ci) => {
      if (c.status?.type?.state === "post") return;
      const cs: any[] = c.competitors ?? [];
      for (const f of cs) {
        const other = cs.find((o) => o !== f);
        const rec = (f.records?.[0]?.summary ?? "0-0-0").split("-").map((n: string) => parseInt(n, 10) || 0);
        fighters.push({
          id: String(f.id),
          name: f.athlete?.displayName ?? "Unknown",
          weightClass: c.type?.abbreviation ?? "Bout",
          record: [rec[0] ?? 0, rec[1] ?? 0, rec[2] ?? 0],
          opponent: `vs ${other?.athlete?.shortName ?? "TBA"}`,
          eventId: String(e.id),
          start: c.date ?? e.date,
          flag: f.athlete?.flag?.href ?? null,
          main: ci === comps.length - 1, // ESPN lists the main event last
        });
      }
    });
  }
  const winPct = (f: Fighter) => f.record[0] / Math.max(1, f.record[0] + f.record[1] + f.record[2]);
  const toAthletes = (list: Fighter[]): SlateAthlete[] =>
    [...list]
      .sort((a, b) => winPct(b) - winPct(a) || b.record[0] - a.record[0])
      .map((f, i, arr) => ({
        id: f.id,
        name: f.name,
        position: "",
        team: f.weightClass,
        teamName: f.weightClass,
        teamLogo: f.flag,
        headshot: headshotUrl("mma", f.id),
        stats: [String(f.record[0]), String(f.record[1]), String(f.record[2])],
        eventId: f.eventId,
        start: f.start,
        opponent: f.opponent,
        tier: tierFor(i, arr.length),
      }));

  const out: Omit<SlateQuestion, "index">[] = [];
  const mainEvent = fighters.filter((f) => f.main);
  if (mainEvent.length === 2) {
    out.push({
      id: "ufc:main-event",
      league: "ufc",
      leagueName: "UFC",
      prompt: `Who will win the UFC main event ${day.def.dayWord}?`,
      hint: `${mainEvent[0].name} vs ${mainEvent[1].name}. Pick your winner.`,
      statLabels: ["W", "L", "D"],
      athletes: toAthletes(mainEvent),
    });
  }
  if (fighters.length > 2) {
    out.push({
      id: "ufc:lock",
      league: "ufc",
      leagueName: "UFC",
      prompt: `Who is your lock to win on the UFC card ${day.def.dayWord}?`,
      hint: "Any fighter on the card. If they get their hand raised, you score.",
      statLabels: ["W", "L", "D"],
      athletes: toAthletes(fighters),
    });
  }
  return out;
}

// Lazily builds the candidate questions for one league, in priority order.
async function leagueCandidates(day: LeagueDay, gameDate: string): Promise<Omit<SlateQuestion, "index">[]> {
  const key = day.def.key;
  const rand = seeded(`${gameDate}:${key}`);
  if (key === "ufc") return ufcQuestions(day);
  if (key === "nfl") {
    const [pass, rush, caught] = await Promise.all(
      ["offense:passing", "offense:rushing", "offense:receiving"].map((c) => loadByAthlete(day, c)),
    );
    const skill = [...new Map([...caught, ...rush].map((r) => [r.id, withTouchdowns(r)])).values()];
    const lists = { pass, rush, catch: caught, skill };
    return [NFL[0], ...shuffle(NFL.slice(1), rand)]
      .map(({ rows, t }) => buildFromRows(day, lists[rows], t))
      .filter((q): q is Omit<SlateQuestion, "index"> => !!q);
  }

  let pairs: { rows: StatRow[]; t: Template }[] = [];
  if (key === "nhl" || key === "nba") {
    const rows = await loadByAthlete(day);
    const ts = key === "nhl" ? NHL : NBA;
    pairs = [ts[0], ...shuffle(ts.slice(1), rand)].map((t) => ({ rows, t }));
  } else if (key === "mlb") {
    const [bat, pit] = await Promise.all([loadByAthlete(day), loadByAthlete(day, "pitching")]);
    pairs = [...MLB_BATTING.map((t) => ({ rows: bat, t })), ...MLB_PITCHING.map((t) => ({ rows: pit, t }))];
  } else {
    const rows = await loadSoccerRosters(day);
    pairs = SOCCER.map((t) => ({ rows, t }));
  }
  return pairs.map(({ rows, t }) => buildFromRows(day, rows, t)).filter((q): q is Omit<SlateQuestion, "index"> => !!q);
}

export async function buildSlate(gameDate: string): Promise<Slate> {
  const yyyymmdd = gameDate.replaceAll("-", "");
  const rand = seeded(gameDate);

  const days = (
    await Promise.all(LEAGUES.map((def) => loadLeagueDay(def, yyyymmdd).catch(() => null)))
  ).filter((d): d is LeagueDay => !!d);

  const perLeague = await Promise.all(
    days.map(async (d) => ({
      games: d.events.length,
      tiebreak: rand(),
      list: await leagueCandidates(d, gameDate).catch(() => [] as Omit<SlateQuestion, "index">[]),
    })),
  );

  // Round-robin across leagues so the slate mixes sports. The league with the
  // most games that day leads off; ties are broken by a date-seeded coin flip.
  const order = perLeague
    .filter((l) => l.list.length)
    .sort((a, b) => b.games - a.games || a.tiebreak - b.tiebreak)
    .map((l) => l.list);
  const picked: Omit<SlateQuestion, "index">[] = [];
  for (let round = 0; picked.length < QUESTIONS_PER_DAY; round++) {
    let added = false;
    for (const list of order) {
      if (list[round] && picked.length < QUESTIONS_PER_DAY) {
        picked.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
  }

  const usedLeagues = new Set(picked.map((q) => q.league));
  return {
    gameDate,
    events: days.filter((d) => usedLeagues.has(d.def.key)).flatMap((d) => d.events),
    questions: picked.map((q, index) => ({ ...q, index })),
  };
}