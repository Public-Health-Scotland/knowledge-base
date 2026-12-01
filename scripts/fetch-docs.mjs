// Downloads (or updates) the technical-docs content that the docs and course
// pages are built from, into .content-src/technical-docs.
//
//   npm run docs:fetch              update it now
//   npm run docs:fetch -- --force   ... and replace any edits made there
//
// `npm run dev` runs this with --if-stale, which only updates content that's
// missing or over a day old and never stops the dev server from starting.
//
// KB_DOCS_REF picks a technical-docs branch. KB_DOCS_DIR uses your own
// technical-docs checkout instead.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const REPO = "https://github.com/Public-Health-Scotland/technical-docs.git";
const DIR = fileURLToPath(
  new URL("../.content-src/technical-docs", import.meta.url),
);
const DAY = 24 * 60 * 60 * 1000;

const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: "pipe",
    // Networks that silently drop the connection shouldn't hold up the start.
    timeout: 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  }).trim();

function readRecord(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

// Content downloaded before this kept a record is compared with what Git
// last fetched.
function isEdited(dir, record) {
  if (git("-C", dir, "status", "--porcelain")) return true;
  const head = git("-C", dir, "rev-parse", "HEAD");
  if (record.commit) return head !== record.commit;
  if (git("-C", dir, "for-each-ref", "--points-at", "HEAD", "refs/remotes")) {
    return false;
  }
  try {
    return git("-C", dir, "rev-parse", "--verify", "FETCH_HEAD") !== head;
  } catch {
    return true;
  }
}

// Returns { status } of "updated", "current", "edited" (left alone) or
// "failed" (what was there is kept).
export function fetchDocs({
  dir = DIR,
  repo = REPO,
  ref = "main",
  ifStale = false,
  force = false,
  now = Date.now(),
} = {}) {
  const recordFile = resolve(dir, "../fetched.json");
  const record = readRecord(recordFile);
  const exists = existsSync(dir);
  // Without its own .git, Git would act on the repository around it.
  if (exists && !existsSync(resolve(dir, ".git"))) return { status: "edited" };

  if (
    ifStale &&
    exists &&
    record.ref === ref &&
    now - Date.parse(record.fetched) < DAY
  ) {
    return { status: "current" };
  }

  try {
    if (exists) {
      if (!force && isEdited(dir, record)) return { status: "edited" };
      git("-C", dir, "fetch", "--depth", "1", repo, ref);
      git("-C", dir, "checkout", "--quiet", "--force", "FETCH_HEAD");
    } else {
      // Moved into place once complete, so a failure leaves nothing behind.
      const partial = `${dir}.partial`;
      rmSync(partial, { recursive: true, force: true });
      mkdirSync(dirname(dir), { recursive: true });
      git("clone", "--depth", "1", "--branch", ref, repo, partial);
      renameSync(partial, dir);
    }
  } catch (error) {
    const lines = String(error.stderr || error.message)
      .trim()
      .split("\n");
    return { status: "failed", message: lines.at(-1) };
  }

  writeFileSync(
    recordFile,
    JSON.stringify({
      ref,
      commit: git("-C", dir, "rev-parse", "HEAD"),
      fetched: new Date(now).toISOString(),
    }),
  );
  return { status: "updated" };
}

function main() {
  const { values } = parseArgs({
    options: {
      "if-stale": { type: "boolean", default: false },
      force: { type: "boolean", default: false },
    },
  });
  const ifStale = values["if-stale"];
  try {
    process.loadEnvFile();
  } catch {
    // There's no .env file.
  }
  if (ifStale && process.env.KB_DOCS_DIR) {
    console.log(`Using technical-docs from ${process.env.KB_DOCS_DIR}`);
    return;
  }

  const ref = process.env.KB_DOCS_REF || "main";
  const { status, message } = fetchDocs({ ref, ifStale, force: values.force });
  const path = ".content-src/technical-docs";
  if (status === "updated") {
    console.log(`Content from technical-docs (${ref}) is in ${path}`);
  } else if (status === "edited") {
    console.warn(
      `${path} has changes, so it hasn't been updated. To replace them, run "npm run docs:fetch -- --force".`,
    );
  } else if (status === "failed") {
    console.warn(
      `Content from technical-docs (${ref}) couldn't be downloaded${existsSync(DIR) ? ", so the last download is used" : ""}: ${message}`,
    );
  }
  if (!ifStale && status !== "updated") process.exitCode = 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
