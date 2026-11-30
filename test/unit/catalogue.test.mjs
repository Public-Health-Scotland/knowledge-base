import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { available, matches } from "../../lib/catalogue/course.mjs";
import { loadCatalogue } from "../../lib/catalogue/load.mjs";

const COURSE = {
  title: "A Course",
  description: "What it teaches.",
  type: ["Online Course"],
  tags: ["r"],
  level: 1,
};

let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "catalogue-"));
  mkdirSync(join(root, ".courses"));
  mkdirSync(join(root, ".resources"));
});
afterEach(() => rmSync(root, { recursive: true }));

const write = (file, text) => writeFileSync(join(root, file), text);
// JSON is valid YAML.
const course = (name, fields = {}) =>
  write(`.courses/${name}`, JSON.stringify({ ...COURSE, ...fields }));
const load = () => loadCatalogue(root);
const slugs = () => load().courses.map((c) => c.slug);

describe("loadCatalogue", () => {
  it("fills in what a course leaves out, and takes its address from the file name", () => {
    course("a-course.yml");
    const { courses, problems } = load();
    expect(problems).toEqual([]);
    expect(courses[0]).toMatchObject({
      slug: "a-course",
      online: "",
      bookings: "closed",
      prereqs: [],
    });
  });

  it("keeps dates as they're written", () => {
    write(
      ".courses/a.yml",
      "title: A\ndescription: B\ntype: [Online Course]\nlevel: General\ntimetable: 2021-02-03\n",
    );
    expect(load().courses[0].timetable).toBe("2021-02-03");
  });

  it("sorts by order, then title", () => {
    course("c.yml", { title: "C" });
    course("b.yml", { title: "B" });
    course("z.yml", { title: "Z", order: 1 });
    expect(slugs()).toEqual(["z", "b", "c"]);
  });

  it("ignores templates and links to other files", () => {
    course("a.yml");
    course("_template.yml", { title: 1 });
    symlinkSync(join(root, ".courses/a.yml"), join(root, ".courses/b.yml"));
    expect(slugs()).toEqual(["a"]);
    expect(load().problems).toEqual([]);
  });

  it("reads resources", () => {
    write(
      ".resources/guide.yml",
      "title: G\ndescription: D\ntype: Textbook\nlink: https://example.org/\n",
    );
    expect(load().resources[0]).toMatchObject({
      slug: "guide",
      tags: [],
    });
  });

  it("is empty when there's nothing to read", () => {
    expect(loadCatalogue(join(root, "missing"))).toEqual({
      courses: [],
      resources: [],
      problems: [],
    });
  });
});

describe("problems", () => {
  it.each([
    ["title", { title: undefined }, /missing "title"/],
    ["colour", { colour: "red" }, /"colour", which isn't a course field/],
    ["online", { online: "http://example.org" }, /starting with https/],
    ["online", { online: "javascript:alert(1)" }, /starting with https/],
    ["booking", { booking: null }, /nothing after "booking:"/],
    ["level", { level: 4 }, /"level" set to 4/],
    ["type", { type: ["Workshop"] }, /In-Person Course, Online Course/],
    ["type", { type: "Online Course" }, /should be a list/],
    ["type", { type: [] }, /"type"/],
    ["tags", { tags: ["R"] }, /lower case/],
    ["tags", { tags: ["rr"] }, /needs one of "r", "python", "git"/],
    ["tags", { tags: undefined }, /needs one of/],
    ["related", { related: ["R"] }, /r, python or git/],
    ["technology", { technology: "R" }, /isn't a course field/],
    ["bookings", { bookings: "open" }, /no booking form/],
    ["constructor", { constructor: "x" }, /isn't a course field/],
  ])("%s: explains it and leaves the course out", (field, change, message) => {
    course("good.yml");
    course("bad.yml", change);
    const { courses, problems } = load();
    expect(courses.map((c) => c.slug)).toEqual(["good"]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ file: ".courses/bad.yml", field });
    expect(problems[0].message).toMatch(message);
  });

  it.each([
    ["unclosed.yml", "title: [unclosed", /can't be read/],
    ["empty.yml", "", /is empty/],
    ["list.yml", "- a", /isn't a list of/],
    ["course.yaml", "title: A", /isn't a \.yml file/],
  ])("%s is reported, not thrown", (name, text, message) => {
    course("good.yml");
    write(`.courses/${name}`, text);
    expect(slugs()).toEqual(["good"]);
    expect(load().problems[0].message).toMatch(message);
  });

  it("never lets an entry set an object's prototype", () => {
    write(
      ".courses/a.yml",
      'title: A\ndescription: B\ntype: [Online Course]\ntags: [r]\nlevel: 1\n"__proto__": { online: x }\n',
    );
    expect(load().courses).toEqual([]);
  });

  it.each(["Intro R.yml", "r-pathway.yml"])(
    "doesn't publish %s, whose name can't be used",
    (name) => {
      course(name);
      expect(load().courses).toEqual([]);
      expect(load().problems[0].code).toBe("KB102");
    },
  );

  it("drops a prerequisite that isn't there, but keeps the course", () => {
    course("a.yml");
    course("b.yml", { title: "B", prereqs: ["a", "missing"] });
    const { courses, problems } = load();
    expect(courses.find((c) => c.slug === "b").prereqs).toEqual(["a"]);
    expect(problems).toEqual([
      expect.objectContaining({ code: "KB103", file: ".courses/b.yml" }),
    ]);
  });
});

it("doesn't need a pathway tag when the level is General", () => {
  course("a.yml", { tags: undefined, level: "General" });
  expect(load().courses[0].tags).toEqual([]);
  expect(load().problems).toEqual([]);
});

describe("matches", () => {
  const entry = {
    title: "Writing Reports",
    description: "About markdown.",
    tags: ["r", "sql"],
  };
  it.each([
    ["", true],
    ["r", true],
    ["R", true],
    ["w", false],
    ["sql", true],
    ["REPORT", true],
    ["markdown", true],
    ["python", false],
  ])("%j: %s", (search, expected) => {
    expect(matches(entry, search)).toBe(expected);
  });
});

describe("available", () => {
  it.each([
    [["Online Course"], "", false],
    [["Online Course"], "https://example.org", true],
    [["In-Person Course"], "", true],
  ])("%s with online %j: %s", (type, online, expected) => {
    expect(available({ type, online })).toBe(expected);
  });
});
