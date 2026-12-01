import { describe, expect, test } from "vitest";
import {
  buildReport,
  isNewer,
  nextStep,
  readAudit,
} from "../../lib/dependencies.mjs";

const advisory = (extra = {}) => ({
  id: "GHSA-aaaa-bbbb-cccc",
  name: "cross-spawn",
  severity: "critical",
  title: "Command injection",
  url: "https://github.com/advisories/GHSA-aaaa-bbbb-cccc",
  published: false,
  ...extra,
});
const update = (name, current, latest) => ({ name, current, latest });
const report = (vulnerabilities = [], updates = []) =>
  buildReport({ vulnerabilities, updates });

describe("isNewer", () => {
  test.each([
    ["4.7.1", "4.6.4", true],
    ["4.10.0", "4.9.9", true],
    ["5.0.0", "4.99.99", true],
    ["4.6.4", "4.6.4", false],
    ["4.5.2", "4.6.4", false],
    ["5.0.0-rc.1", "4.6.4", false],
  ])("%s after %s: %s", (latest, current, expected) => {
    expect(isNewer(latest, current)).toBe(expected);
  });
});

describe("readAudit", () => {
  const via = {
    name: "cross-spawn",
    severity: "critical",
    title: "Command injection",
    url: "https://github.com/advisories/GHSA-aaaa-bbbb-cccc",
  };
  const all = {
    vulnerabilities: {
      "cross-spawn": { via: [via] },
      eslint: { via: ["cross-spawn"] },
    },
  };

  test("lists each advisory once, and says if it's in the production packages", () => {
    expect(readAudit(all, { vulnerabilities: {} })).toEqual([advisory()]);
    expect(readAudit(all, all)).toEqual([advisory({ published: true })]);
  });

  test("a failed audit is an error, not a clean result", () => {
    expect(() => readAudit({ error: { summary: "offline" } }, all)).toThrow(
      "offline",
    );
    expect(() => readAudit(all, {})).toThrow();
  });
});

describe("buildReport", () => {
  test("nothing to do", () => {
    expect(report().needed).toBe(false);
  });

  test.each([
    ["critical", true],
    ["high", true],
    ["moderate", false],
    ["low", false],
  ])("a %s vulnerability opens an issue: %s", (severity, needed) => {
    expect(report([advisory({ severity })]).needed).toBe(needed);
  });

  test("only a Nuxt update opens an issue, and the rest are listed", () => {
    const other = update("vue", "3.5.45", "3.5.46");
    expect(report([], [other]).needed).toBe(false);
    const { needed, body } = report(
      [],
      [update("nuxt", "4.6.4", "4.7.1"), other],
    );
    expect(needed).toBe(true);
    expect(body).toContain("`vue`");
  });

  test("worst first", () => {
    const { body } = report([
      advisory({ name: "a", severity: "low" }),
      advisory({ name: "b", severity: "critical" }),
    ]);
    expect(body.indexOf("`b`")).toBeLessThan(body.indexOf("`a`"));
  });

  test("text from advisories can't notify people or break the table", () => {
    const { body } = report([
      advisory({ title: "a | b @someone <img src=x> [x](http://evil) \n# c" }),
    ]);
    const row = body.split("\n").find((line) => line.includes("someone"));
    expect(row).toContain("a \\| b");
    expect(row).not.toMatch(/@someone|<img|\[x\]\(/);
    expect(row).toContain("# c");
  });

  test("only links to GitHub advisories", () => {
    const { body } = report([advisory({ url: "javascript:alert(1)" })]);
    expect(body).not.toContain("javascript:");
  });
});

describe("nextStep", () => {
  const open = (body) => ({ number: 7, body });

  test("opens, updates and closes one issue", () => {
    const bad = report([advisory()]);
    expect(nextStep(bad, null).action).toBe("create");
    expect(nextStep(bad, open(bad.body)).action).toBe("none");
    expect(nextStep(bad, open("old")).action).toBe("update");
    expect(nextStep(report(), open(bad.body)).action).toBe("close");
    expect(nextStep(report(), null).action).toBe("none");
  });

  test("ignores line endings and spacing GitHub changes", () => {
    const bad = report([advisory()]);
    const saved = `${bad.body.trim().replace(/\n/g, "\r\n")}`;
    expect(nextStep(bad, open(saved)).action).toBe("none");
  });

  test("comments only on a new high or critical vulnerability", () => {
    const first = report([advisory()]);
    const second = report([
      advisory(),
      advisory({ id: "GHSA-dddd-eeee-ffff", name: "other", severity: "high" }),
    ]);
    expect(nextStep(second, open(first.body)).comment).toContain("`other`");
    expect(nextStep(second, open(first.body)).comment).not.toContain(
      "`cross-spawn`",
    );
    expect(nextStep(first, open(second.body)).comment).toBeUndefined();
  });
});
