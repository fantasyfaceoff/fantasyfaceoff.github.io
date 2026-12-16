// Run by GitHub Actions: builds today's questions and saves them as plain files
// next to the website, in _site/.
import { cp, mkdir, writeFile } from "node:fs/promises";
import { buildSlate, easternDate } from "./slate.ts";

const LIVE = "https://fantasyfaceoff.github.io/data";
const gameDate = easternDate();

const published = async (file) => {
  const res = await fetch(`${LIVE}/${file}?t=${Date.now()}`);
  if (!res.ok) throw new Error(`${res.status} for ${file}`);
  return res.json();
};

// A day's questions must not change once published, or picks would no longer
// match them. So a second run on the same day keeps what is already live.
async function alreadyPublished() {
  try {
    const summary = await published("slate.json");
    if (summary.gameDate !== gameDate) return null;
    const questions = await Promise.all(summary.questions.map(async (_, i) => (await published(`q${i}.json`)).question));
    return { events: summary.events, questions };
  } catch {
    return null;
  }
}

const slate = (await alreadyPublished()) ?? (await buildSlate(gameDate));

// Fail instead of publishing an empty day: the site then keeps what it had.
if (!slate.questions.length) throw new Error(`No questions built for ${gameDate}`);

await mkdir("_site/data", { recursive: true });
for (const file of ["index.html", "app.js", "score.js", "board.js", "avatar.js", "locker.js", "ball.js", "calendar.js", "styles.css", "logo.png", "robots.txt", "sitemap.xml"]) await cp(file, `_site/${file}`);

const questions = slate.questions.map(({ athletes, ...q }) => ({ ...q, count: athletes.length }));
await writeFile("_site/data/slate.json", JSON.stringify({ gameDate, events: slate.events, questions }));
for (const [i, question] of slate.questions.entries()) {
  await writeFile(`_site/data/q${i}.json`, JSON.stringify({ gameDate, question }));
}

console.log(`Published ${slate.questions.length} questions for ${gameDate}`);
