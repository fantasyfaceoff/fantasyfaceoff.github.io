// Checks picks against ESPN's public box scores.
//
// "Did it" questions (score a goal, hit a home run, win a fight) are right if the
// player did it. "Most" questions are right if the player finished with the top
// total across every game in that league that day; ties count.

const SITE = "https://site.api.espn.com/apis/site/v2/sports";
const SPORTS = {
  nfl: "football/nfl",
  nhl: "hockey/nhl",
  nba: "basketball/nba",
  mlb: "baseball/mlb",
  mls: "soccer/usa.1",
  epl: "soccer/eng.1",
  ufc: "mma/ufc",
};

const num = (v) => parseFloat(v) || 0; // "3-7" reads as 3 made
const box = (group, key) => ({ group, key });

const RULES = {
  "nhl-goal": { unit: "goals", stats: [box(null, "goals")] },
  "nhl-points": { most: true, unit: "points", stats: [box(null, "goals"), box(null, "assists")] },
  "nhl-saves": { most: true, unit: "saves", stats: [box("goalies", "saves")] },
  "nba-points": { most: true, unit: "points", stats: [box(null, "points")] },
  "nba-rebounds": { most: true, unit: "rebounds", stats: [box(null, "rebounds")] },
  "nba-assists": { most: true, unit: "assists", stats: [box(null, "assists")] },
  "nba-threes": { most: true, unit: "threes", stats: [box(null, "threePointFieldGoalsMade-threePointFieldGoalsAttempted")] },
  "mlb-hr": { unit: "home runs", stats: [box("batting", "homeRuns")] },
  "mlb-strikeouts": { most: true, unit: "strikeouts", stats: [box("pitching", "strikeouts")] },
  goal: { unit: "goals", soccer: "totalGoals" },
  "nfl-td": { unit: "touchdowns", stats: [box("rushing", "rushingTouchdowns"), box("receiving", "receivingTouchdowns")] },
  "nfl-passing": { most: true, unit: "passing yards", stats: [box("passing", "passingYards")] },
  "nfl-rushing": { most: true, unit: "rushing yards", stats: [box("rushing", "rushingYards")] },
  "nfl-receiving": { most: true, unit: "receiving yards", stats: [box("receiving", "receivingYards")] },
  "nfl-catches": { most: true, unit: "catches", stats: [box("receiving", "receptions")] },
  assist: { unit: "assists", soccer: "goalAssists" },
};

const CALLED_OFF = ["STATUS_POSTPONED", "STATUS_CANCELED"];

// Finished games never change, so only they are kept between checks.
const cache = new Map();
async function getJSON(url, isFinal) {
  if (cache.has(url)) return cache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error("Couldn't check results right now.");
  const data = await res.json();
  if (isFinal(data)) cache.set(url, data);
  return data;
}

// One game as { done, calledOff, totals: Map(playerId -> number) } for a rule.
async function readGame(league, eventId, rule) {
  const data = await getJSON(
    `${SITE}/${SPORTS[league]}/summary?event=${eventId}`,
    (d) => d.header?.competitions?.[0]?.status?.type?.completed,
  );
  const status = data.header?.competitions?.[0]?.status?.type ?? {};
  const totals = new Map();

  if (rule.soccer) {
    for (const side of data.rosters ?? []) {
      for (const p of side.roster ?? []) {
        const stat = (p.stats ?? []).find((s) => s.name === rule.soccer);
        if (p.athlete && stat) totals.set(String(p.athlete.id), num(stat.value));
      }
    }
  } else {
    for (const team of data.boxscore?.players ?? []) {
      for (const want of rule.stats) {
        const counted = new Set(); // a skater can be listed in two groups
        for (const group of team.statistics ?? []) {
          if (want.group && group.name !== want.group && group.type !== want.group) continue;
          const i = (group.keys ?? []).indexOf(want.key);
          if (i < 0) continue;
          for (const line of group.athletes ?? []) {
            const id = String(line.athlete?.id);
            if (counted.has(id) || !line.stats?.length) continue;
            counted.add(id);
            totals.set(id, (totals.get(id) ?? 0) + num(line.stats[i]));
          }
        }
      }
    }
  }

  const calledOff = CALLED_OFF.includes(status.name);
  return { done: calledOff || status.state === "post", calledOff, totals };
}

async function scoreFight(date, pick) {
  const card = await getJSON(
    `${SITE}/mma/ufc/scoreboard?dates=${date.replaceAll("-", "")}`,
    (d) => d.events?.length && d.events.every((e) => e.status?.type?.completed),
  );
  for (const event of card.events ?? []) {
    for (const fight of event.competitions ?? []) {
      const me = fight.competitors?.find((c) => String(c.id) === pick.id);
      if (!me) continue;
      if (CALLED_OFF.includes(fight.status?.type?.name)) return { result: "void", text: "Fight called off" };
      if (fight.status?.type?.state !== "post") return { result: "pending", text: "Waiting for the fight" };
      if (me.winner) return { result: "won", text: "Won the fight" };
      if (!fight.competitors.some((c) => c.winner)) return { result: "void", text: "No winner" };
      return { result: "lost", text: "Lost the fight" };
    }
  }
  return { result: "void", text: "Fight not on the card" };
}

/** Result of one pick: { result: "won" | "lost" | "pending" | "void", text } */
export async function scorePick({ date, questionId, pick, events }) {
  const [league, type] = questionId.split(":");
  if (league === "ufc") return scoreFight(date, pick);
  const rule = RULES[type];
  if (!rule || !SPORTS[league]) return { result: "void", text: "This question can't be scored" };

  const ids = new Set(events.filter((e) => e.league === league).map((e) => e.id));
  ids.add(pick.eventId);
  const games = new Map(await Promise.all([...ids].map(async (id) => [id, await readGame(league, id, rule)])));

  const own = games.get(pick.eventId);
  if (own.calledOff) return { result: "void", text: "Game called off" };
  const total = (playerId) => [...games.values()].reduce((sum, g) => sum + (g.totals.get(playerId) ?? 0), 0);
  const mine = total(pick.id);
  const text = `${mine} ${rule.unit}`;

  if (!rule.most) {
    if (mine > 0) return { result: "won", text };
    return { result: own.done ? "lost" : "pending", text };
  }

  const everyone = new Set([...games.values()].flatMap((g) => [...g.totals.keys()]));
  const best = Math.max(0, ...[...everyone].map(total));
  const withBest = `${text} (top: ${best})`;
  if (![...games.values()].every((g) => g.done)) return { result: "pending", text: `${withBest} so far` };
  return { result: mine > 0 && mine === best ? "won" : "lost", text: withBest };
}
