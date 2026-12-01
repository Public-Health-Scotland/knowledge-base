// Checks for vulnerabilities and updates. Nothing is installed: it reads
// package-lock.json and asks the npm registry.
//
//   npm run deps:check              show the report
//   npm run deps:check -- --issue   open, update or close the GitHub issue
//
// --issue needs the GitHub CLI with GH_TOKEN and GH_REPO set. A check that
// can't finish is an error, and leaves the issue as it is.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  MARKER,
  buildReport,
  isNewer,
  nextStep,
  readAudit,
} from "../lib/dependencies.mjs";

const LABEL = "dependencies";
const { values } = parseArgs({
  options: { issue: { type: "boolean", default: false } },
});
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

function audit(...args) {
  // npm exits with 1 when it finds something, so the output decides. Windows
  // can only run npm through a shell, and the arguments are fixed.
  const { stdout, error } = spawnSync(
    `npm audit --json --package-lock-only ${args.join(" ")}`,
    { encoding: "utf8", shell: true, maxBuffer: 64 * 1024 * 1024 },
  );
  if (error) throw error;
  return JSON.parse(stdout);
}

async function findUpdates() {
  const { packages } = readJson("package-lock.json");
  const { dependencies, devDependencies } = readJson("package.json");
  const names = Object.keys({ ...dependencies, ...devDependencies }).sort();
  const updates = [];
  for (const name of names) {
    // The tag, as `npm outdated` can show an older version as the latest.
    const url = `https://registry.npmjs.org/-/package/${name.replace("/", "%2f")}/dist-tags`;
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    const { latest } = await response.json();
    const current = packages[`node_modules/${name}`]?.version;
    if (!latest || !current) throw new Error(`No version found for ${name}`);
    if (isNewer(latest, current)) updates.push({ name, current, latest });
  }
  return updates;
}

const gh = (args, input) =>
  execFileSync("gh", args, {
    encoding: "utf8",
    input,
    stdio: ["pipe", "pipe", "inherit"],
  });

function updateIssue(report) {
  // Only an issue this check opened, so nobody else's is changed.
  const issues = JSON.parse(
    gh([
      "api",
      `repos/{owner}/{repo}/issues?state=open&labels=${LABEL}&creator=github-actions[bot]&per_page=100`,
    ]),
  );
  const issue = issues.find(
    (item) => !item.pull_request && item.body?.startsWith(MARKER),
  );
  const { action, comment } = nextStep(report, issue ?? null);
  const number = String(issue?.number);
  if (action === "create") {
    gh([
      "label",
      "create",
      LABEL,
      "--color",
      "0366D6",
      "--description",
      "Updates to the packages the site is built with",
      "--force",
    ]);
    gh(
      [
        "issue",
        "create",
        "--title",
        "Update dependencies",
        "--label",
        LABEL,
        "--body-file",
        "-",
      ],
      report.body,
    );
  } else if (action === "update") {
    // The comment comes first: if it fails, the next check tries again.
    if (comment) gh(["issue", "comment", number, "--body-file", "-"], comment);
    gh(["issue", "edit", number, "--body-file", "-"], report.body);
  } else if (action === "close") {
    gh(
      ["issue", "comment", number, "--body-file", "-"],
      "There are no high or critical vulnerabilities, and Nuxt is up to date.",
    );
    gh(["issue", "close", number]);
  }
  console.log(`Issue: ${action}${issue ? ` (#${number})` : ""}`);
}

const report = buildReport({
  vulnerabilities: readAudit(audit(), audit("--omit=dev")),
  updates: await findUpdates(),
});
console.log(report.body.replace(/<!--.*?-->\n?/g, ""));
if (values.issue) updateIssue(report);
