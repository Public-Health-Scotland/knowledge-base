// Checks course and resource entries against their schemas (schemas/) and
// against each other, with messages a non-developer can act on.
import { readFileSync } from "node:fs";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const schema = (name) =>
  JSON.parse(
    readFileSync(new URL(`../../schemas/${name}.schema.json`, import.meta.url)),
  );
const SCHEMAS = { course: schema("course"), resource: schema("resource") };

const ajv = addFormats(new Ajv({ allErrors: true, strict: true }));
const validators = {
  course: ajv.compile(SCHEMAS.course),
  resource: ajv.compile(SCHEMAS.resource),
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Addresses under /develop/ that aren't courses.
const RESERVED = new Set(["r-pathway"]);

// The field a schema error is about, e.g. "/type/0" -> "type".
const fieldOf = (error) =>
  error.instancePath.split("/")[1] ||
  error.params.missingProperty ||
  error.params.additionalProperty;

// The tags that put a course on a pathway.
const PATHWAYS = SCHEMAS.course.properties.related.items.enum;

const shown = (value) => JSON.stringify(value ?? "");

function explain(error, field, kind, value) {
  const about = Object.hasOwn(SCHEMAS[kind].properties, field)
    ? SCHEMAS[kind].properties[field].description
    : "";
  switch (error.keyword) {
    case "required":
      return `is missing "${field}". ${about}`;
    case "additionalProperties":
      return `has "${field}", which isn't a ${kind} field. Check its spelling.`;
    case "type":
      if (value === null) {
        return `has nothing after "${field}:". Fill it in or delete the line.`;
      }
      if (error.params.type === "array") {
        return `has "${field}" as ${shown(value)}, which should be a list, with each item on its own line after "- ".`;
      }
      return `has "${field}" set to ${shown(value)}, which isn't valid. ${about}`;
    case "uniqueItems":
      return `lists the same value twice in "${field}".`;
    default:
      return `has "${field}" set to ${shown(value)}, which isn't valid. ${about}`;
  }
}

function schemaProblems({ kind, file, data }) {
  if (validators[kind](data)) return [];
  const problems = new Map();
  for (const error of validators[kind].errors) {
    // One message per field is enough.
    const field = fieldOf(error);
    if (problems.has(field)) continue;
    const message = explain(error, field, kind, data[field]).trim();
    problems.set(field, {
      code: "KB101",
      kind,
      file,
      field,
      message: `"${file.split("/").pop()}" ${message}`,
    });
  }
  return [...problems.values()];
}

function addressProblem({ kind, file, slug }) {
  const name = file.split("/").pop();
  if (!SLUG.test(slug)) {
    return `"${name}" can't be used as a web address. Rename it using lower case letters, numbers and hyphens, e.g. introduction-to-r.yml.`;
  }
  if (kind === "course" && RESERVED.has(slug)) {
    return `"${name}" has the same web address as a page on the site. Rename it.`;
  }
  return null;
}

// Returns { valid, problems }. valid are the entries that can be published.
// problems are { code, kind, file, field, message }.
export function checkEntries(entries) {
  const problems = [];
  const valid = entries.filter((entry) => {
    const { kind, file, data } = entry;
    const found = schemaProblems(entry);
    // A mistyped tag would otherwise drop the course off its pathway.
    if (
      kind === "course" &&
      !found.length &&
      data.level !== "General" &&
      !data.tags?.some((tag) => PATHWAYS.includes(tag))
    ) {
      found.push({
        code: "KB101",
        kind,
        file,
        field: "tags",
        message: `"${file.split("/").pop()}" has a level, so "tags" needs one of ${PATHWAYS.map(shown).join(", ")}. If it isn't part of a pathway, set level to General.`,
      });
    }
    const address = addressProblem(entry);
    if (address) found.push({ code: "KB102", kind, file, message: address });
    if (kind === "course" && data.bookings === "open" && !data.booking) {
      found.push({
        code: "KB101",
        kind,
        file,
        field: "bookings",
        message: `"${file.split("/").pop()}" has bookings open but no booking form. Add "booking:" with the form's address, or set bookings to closed.`,
      });
    }
    problems.push(...found);
    return !found.length;
  });

  const courses = valid.filter((entry) => entry.kind === "course");
  const slugs = new Set(courses.map((course) => course.slug));
  for (const { file, data } of courses) {
    for (const slug of data.prereqs ?? []) {
      if (slugs.has(slug)) continue;
      problems.push({
        code: "KB103",
        kind: "course",
        file,
        field: "prereqs",
        message: `"${file.split("/").pop()}" needs "${slug}" first, but there's no course with that file name, or it has a problem of its own.`,
      });
    }
  }
  return { valid, problems };
}
