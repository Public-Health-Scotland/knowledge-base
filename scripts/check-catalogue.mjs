// Checks the courses and resources in a technical-docs checkout.
//
//   npm run catalogue:check
//   npm run catalogue:check -- --dir ../technical-docs
//   npm run catalogue:check -- --format github   (annotations in Actions)
//
// Exits with 1 if anything needs fixing, unless --advisory is used.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { loadCatalogue } from "../lib/catalogue/load.mjs";

const { values } = parseArgs({
  options: {
    dir: {
      type: "string",
      default: process.env.KB_DOCS_DIR || ".content-src/technical-docs",
    },
    format: { type: "string", default: "text" },
    advisory: { type: "boolean", default: false },
  },
});

if (!existsSync(values.dir)) {
  console.error(
    `${values.dir} not found. Run "npm run docs:fetch", or use --dir.`,
  );
  process.exit(1);
}
const { courses, resources, problems } = loadCatalogue(values.dir);

// The line a field is on, so annotations sit beside it.
function lineOf({ file, field }) {
  if (!field) return 1;
  const lines = readFileSync(join(values.dir, file), "utf8").split("\n");
  return lines.findIndex((line) => line.startsWith(`${field}:`)) + 1 || 1;
}

const escape = (s) =>
  s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const property = (s) => escape(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

for (const problem of problems) {
  const { code, file, message } = problem;
  const line = lineOf(problem);
  console.log(
    values.format === "github"
      ? `::${values.advisory ? "warning" : "error"} file=${property(file)},line=${line},title=${code}::${escape(message)}`
      : `${file}:${line}  ${code}  ${message.replace(/[\r\n]+/g, " ")}`,
  );
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
console.log(
  `${plural(courses.length, "course")} and ${plural(resources.length, "resource")} can be published. ${problems.length ? plural(problems.length, "problem") : "No problems"} found.`,
);
process.exit(problems.length && !values.advisory ? 1 : 0);
