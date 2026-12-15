// Run by GitHub Actions every half hour: tells the database about today's
// questions, then scores picks whose games have started.
import { scorePick } from "./score.js";

const DB = "https://jzdxiydawuzbjztufyly.supabase.co/rest/v1";
const LIVE = "https://graysonmackellar8-ops.github.io/fantasy-faceoff/data";
const key = process.env.SUPABASE_SECRET_KEY;
if (!key) throw new Error("The SUPABASE_SECRET_KEY secret is not set.");

async function db(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(`${DB}/${path}`, {
    method,
    headers: { apikey: key, "Content-Type": "application/json", ...(prefer && { Prefer: prefer }) },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Database ${res.status}: ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const published = async (file) => {
  const res = await fetch(`${LIVE}/${file}?t=${Date.now()}`);
  if (!res.ok) throw new Error(`${res.status} for ${file}`);
  return res.json();
};

// 1. Register today's questions, with each player's game and start time.
const slate = await published("slate.json");
if (!(await db(`days?game_date=eq.${slate.gameDate}&select=game_date`)).length) {
  const questions = await Promise.all(
    slate.questions.map(async (q, i) => {
      const { question } = await published(`q${i}.json`);
      return { id: q.id, athletes: Object.fromEntries(question.athletes.map((a) => [a.id, [a.eventId, a.start]])) };
    }),
  );
  await db("days", {
    method: "POST",
    prefer: "resolution=ignore-duplicates",
    body: { game_date: slate.gameDate, questions, events: slate.events },
  });
  console.log(`Registered ${slate.gameDate}`);
}

// 2. Score.
const open = await db(
  `picks?result=is.null&starts_at=lt.${new Date().toISOString()}&select=*,days(events)&order=game_date&limit=1000`,
);
let scored = 0;
let failed = 0;
for (const p of open) {
  try {
    const { result } = await scorePick({
      date: p.game_date,
      questionId: p.question_id,
      pick: { id: p.athlete_id, eventId: p.event_id },
      events: p.days.events,
    });
    if (result === "pending") continue;
    await db(`picks?player_id=eq.${p.player_id}&game_date=eq.${p.game_date}&question_index=eq.${p.question_index}`, {
      method: "PATCH",
      body: { result },
    });
    scored++;
  } catch (error) {
    failed++;
    console.error(error.message);
  }
}
console.log(`Scored ${scored} of ${open.length} open picks`);
if (failed) process.exitCode = 1;
