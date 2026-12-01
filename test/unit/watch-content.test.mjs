import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { isContent } from "../../lib/watch-content.mjs";

const dir = join("/work", "technical-docs");
const check = (...path) => isContent(dir, join(dir, ...path));

describe("isContent", () => {
  test("docs, courses and resources", () => {
    expect(check("R", "FAQs.md")).toBe(true);
    expect(check(".courses", "introduction-to-r.yml")).toBe(true);
    expect(check(".resources", "git-guide.yml")).toBe(true);
  });

  test("a folder that's added or removed", () => {
    expect(check("Positron")).toBe(true);
  });

  test("nothing else", () => {
    expect(check(".git", "HEAD")).toBe(false);
    expect(check(".git", "refs", "heads", "notes.md")).toBe(false);
    expect(check(".github", "DOC_TEMPLATE.md")).toBe(false);
    expect(check("R", "image.png")).toBe(false);
    expect(isContent(dir, "/work/technical-docs-old/R/FAQs.md")).toBe(false);
    expect(isContent(dir, "/work/app/pages/index.vue")).toBe(false);
    expect(isContent(dir, dir)).toBe(false);
  });
});
