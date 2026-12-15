// Dry run: prints the questions that would be built for a date. Publishes nothing.
import { buildSlate } from "./slate.ts";

const date = process.argv[2];
const slate = await buildSlate(date);
console.log(`${slate.questions.length} questions for ${date}`);
for (const q of slate.questions) {
  const top = q.athletes.slice(0, 3).map((a) => `${a.name} ${a.team} [${a.stats.join("/")}]`);
  console.log(`${q.id} (${q.athletes.length}) ${q.prompt} :: ${top.join(", ")}`);
}
