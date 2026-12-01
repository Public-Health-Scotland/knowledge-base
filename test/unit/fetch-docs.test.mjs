import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { fetchDocs } from "../../scripts/fetch-docs.mjs";

const HOUR = 60 * 60 * 1000;
let root, repo, dir;

const git = (cwd, ...args) =>
  execFileSync("git", ["-C", cwd, ...args], { stdio: "pipe" });
const publish = (text) => {
  writeFileSync(join(repo, "README.md"), text);
  git(repo, "add", ".");
  git(
    repo,
    "-c",
    "user.name=t",
    "-c",
    "user.email=t@example.com",
    "commit",
    "-qm",
    text,
  );
};
const content = () => readFileSync(join(dir, "README.md"), "utf8");
const run = (options) => fetchDocs({ dir, repo, ref: "main", ...options });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "fetch-docs-"));
  repo = join(root, "source");
  dir = join(root, "content", "technical-docs");
  execFileSync("git", ["init", "-q", "-b", "main", repo]);
  publish("one");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("fetchDocs", () => {
  test("downloads the content, and updates it when asked", () => {
    expect(run().status).toBe("updated");
    expect(content()).toBe("one");
    publish("two");
    expect(run().status).toBe("updated");
    expect(content()).toBe("two");
  });

  test("only updates old content with ifStale", () => {
    run();
    publish("two");
    const now = Date.now();
    expect(run({ ifStale: true, now: now + 2 * HOUR }).status).toBe("current");
    expect(content()).toBe("one");
    expect(run({ ifStale: true, now: now + 25 * HOUR }).status).toBe("updated");
    expect(content()).toBe("two");
  });

  test("a different branch counts as old", () => {
    run();
    git(repo, "switch", "-qc", "next");
    publish("next");
    expect(run({ ifStale: true, ref: "next" }).status).toBe("updated");
    expect(content()).toBe("next");
  });

  test("keeps what's there when it can't be downloaded", () => {
    run();
    expect(run({ repo: join(root, "missing") }).status).toBe("failed");
    expect(content()).toBe("one");
  });

  test("leaves nothing behind when the first download fails", () => {
    expect(run({ repo: join(root, "missing") }).status).toBe("failed");
    expect(existsSync(dir)).toBe(false);
    expect(run().status).toBe("updated");
  });

  test("never overwrites edits or new files, unless forced", () => {
    run();
    publish("two");
    writeFileSync(join(dir, "README.md"), "mine");
    expect(run().status).toBe("edited");
    expect(content()).toBe("mine");
    expect(run({ force: true }).status).toBe("updated");
    expect(content()).toBe("two");
    mkdirSync(join(dir, "R"));
    writeFileSync(join(dir, "R", "New.md"), "# New");
    expect(run().status).toBe("edited");
  });

  test("never overwrites commits", () => {
    run();
    writeFileSync(join(dir, "README.md"), "mine");
    git(
      dir,
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.com",
      "commit",
      "-qam",
      "mine",
    );
    publish("two");
    expect(run().status).toBe("edited");
    expect(content()).toBe("mine");
  });

  test("updates content downloaded before a record was kept", () => {
    mkdirSync(join(root, "content"));
    const url = `file://${repo}`;
    execFileSync(
      "git",
      ["clone", "-q", "--depth", "1", "--branch", "main", url, dir],
      { stdio: "pipe" },
    );
    publish("two");
    expect(run({ ifStale: true }).status).toBe("updated");
    expect(content()).toBe("two");
  });

  test("leaves a folder that isn't a checkout alone", () => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "README.md"), "copied");
    expect(run({ force: true }).status).toBe("edited");
    expect(content()).toBe("copied");
  });
});
