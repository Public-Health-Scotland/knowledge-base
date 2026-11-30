// Reads the course and resource lists from a technical-docs checkout: one
// YAML file per entry in .courses/ and .resources/. Files starting with "_"
// (such as the templates) are ignored.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { checkEntries } from "./check.mjs";

const FOLDERS = { course: ".courses", resource: ".resources" };

// What the pages can rely on being there.
const DEFAULTS = {
  course: {
    overview: "",
    online: "",
    booking: "",
    bookings: "closed",
    timetable: "",
    materials: "",
    prereqs: [],
    related: [],
    tags: [],
  },
  resource: { technology: "General", tags: [] },
};

const byOrderThenTitle = (a, b) =>
  (a.order ?? Infinity) - (b.order ?? Infinity) ||
  a.title.localeCompare(b.title, "en");

function readFiles(root, kind) {
  const folder = FOLDERS[kind];
  const dir = join(root, folder);
  if (!existsSync(dir)) return { entries: [], problems: [] };

  const entries = [];
  const problems = [];
  // Only ordinary files, so a link can't bring in something from elsewhere.
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((item) => item.isFile() && !/^[_.]/.test(item.name))
    .map((item) => item.name)
    .sort();
  for (const name of names) {
    const file = `${folder}/${name}`;
    const problem = (message) =>
      problems.push({ code: "KB101", kind, file, message });
    if (!name.endsWith(".yml")) {
      problem(`"${name}" isn't a .yml file, so it's left out. Rename it.`);
      continue;
    }
    let data;
    try {
      data = parse(readFileSync(join(dir, name), "utf8"));
    } catch (error) {
      problem(
        `"${name}" can't be read (${error.message.split("\n")[0]}). Check the indentation, and that text with a colon is in quotes.`,
      );
      continue;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      problem(
        `"${name}" is empty or isn't a list of "field: value" lines. Copy _template.yml and edit it.`,
      );
      continue;
    }
    entries.push({ kind, file, slug: name.replace(/\.yml$/, ""), data });
  }
  return { entries, problems };
}

// Returns { courses, resources, problems }. A file with a problem is left out
// and reported, never an exception, so one mistake can't stop the site being
// built. A prerequisite that can't be found is dropped from its course.
export function loadCatalogue(root) {
  const read = Object.keys(FOLDERS).map((kind) => readFiles(root, kind));
  const { valid, problems } = checkEntries(read.flatMap((r) => r.entries));

  const list = (kind) =>
    valid
      .filter((entry) => entry.kind === kind)
      .map(({ slug, data }) => ({ ...DEFAULTS[kind], ...data, slug }))
      .sort(byOrderThenTitle);

  const courses = list("course");
  const slugs = new Set(courses.map((course) => course.slug));
  for (const course of courses) {
    course.prereqs = course.prereqs.filter((slug) => slugs.has(slug));
  }
  return {
    courses,
    resources: list("resource"),
    problems: [...read.flatMap((r) => r.problems), ...problems],
  };
}
