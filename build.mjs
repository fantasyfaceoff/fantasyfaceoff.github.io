// Run once a day by GitHub Actions: builds today's questions and saves them as
// plain files next to the website, in _site/.
import { cp, mkdir, writeFile } from "node:fs/promises";
import { buildSlate, easternDate } from "./slate.ts";

const gameDate = easternDate();
const slate = await buildSlate(gameDate);

// Fail instead of publishing an empty day: the site then keeps what it had.
if (!slate.questions.length) throw new Error(`No questions built for ${gameDate}`);

await mkdir("_site/data", { recursive: true });
for (const file of ["index.html", "app.js", "styles.css"]) await cp(file, `_site/${file}`);

const questions = slate.questions.map(({ athletes, ...q }) => ({ ...q, count: athletes.length }));
await writeFile("_site/data/slate.json", JSON.stringify({ gameDate, events: slate.events, questions }));
for (const [i, question] of slate.questions.entries()) {
  await writeFile(`_site/data/q${i}.json`, JSON.stringify({ gameDate, question }));
}

console.log(`Built ${slate.questions.length} questions for ${gameDate}`);
