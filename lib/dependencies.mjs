// Turns the results of `npm audit` and the registry's latest versions into
// one GitHub issue. Nothing here uses the network: see
// scripts/check-dependencies.mjs.

export const MARKER = "<!-- dependency-check -->";
const SEVERITIES = ["critical", "high", "moderate", "low", "info"];
const URGENT = ["critical", "high"];
// Packages whose updates open an issue on their own.
const WATCHED = ["nuxt"];

export function isNewer(latest, current) {
  const parse = (version) =>
    /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number);
  const [a, b] = [parse(latest), parse(current)];
  if (!a || !b) return false;
  const i = a.findIndex((part, index) => part !== b[index]);
  return i !== -1 && a[i] > b[i];
}

const idOf = ({ url, name, title }) =>
  /GHSA(-\w{4}){3}/.exec(url)?.[0] ?? `${name}: ${title}`;

function advisories(audit) {
  // npm reports a failure as JSON too, which mustn't look like a clean result.
  if (!audit?.vulnerabilities) {
    throw new Error(
      `npm audit failed: ${audit?.error?.summary || audit?.message || "no results"}`,
    );
  }
  const found = new Map();
  for (const { via } of Object.values(audit.vulnerabilities)) {
    for (const item of via) {
      if (typeof item === "object") {
        found.set(`${item.name} ${idOf(item)}`, item);
      }
    }
  }
  return found;
}

// Takes the JSON from `npm audit` for every package, and for production ones.
export function readAudit(all, production) {
  const inProduction = advisories(production);
  return [...advisories(all)].map(([key, item]) => ({
    id: idOf(item),
    name: item.name,
    severity: item.severity,
    title: item.title,
    url: item.url,
    published: inProduction.has(key),
  }));
}

// Advisories are written by other people, so their text is made plain.
const plain = (text) =>
  String(text)
    .replace(/\s+/g, " ")
    .replace(/[\\`*_[\]()<>|~]/g, "\\$&")
    .replace(/\\([<>])/g, (_, c) => (c === "<" ? "&lt;" : "&gt;"))
    .replace(/@/g, "@​");
const code = (text) => `\`${String(text).replace(/[`|\s]/g, "")}\``;
const link = (text, url) =>
  /^https:\/\/github\.com\/advisories\/GHSA(-\w{4}){3}$/.test(url)
    ? `[${plain(text)}](${url})`
    : plain(text);

const table = (headings, rows) => [
  `| ${headings.join(" | ")} |`,
  `| ${headings.map(() => "---").join(" | ")} |`,
  ...rows.map((row) => `| ${row.join(" | ")} |`),
  "",
];

// Returns { needed, urgent, body }: whether an issue is needed, the urgent
// advisories, and the issue's text.
export function buildReport({ vulnerabilities, updates }) {
  const sorted = [...vulnerabilities].sort(
    (a, b) =>
      SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
      a.name.localeCompare(b.name),
  );
  const urgent = sorted.filter((v) => URGENT.includes(v.severity));
  const needed =
    urgent.length > 0 || updates.some(({ name }) => WATCHED.includes(name));

  const body = [
    MARKER,
    "Checked every week. This issue is updated after each check, and closed when there are no high or critical vulnerabilities and Nuxt is up to date.",
    "",
    "## Vulnerabilities",
    "",
    ...(sorted.length
      ? table(
          ["Severity", "Package", "Used by", "Advisory"],
          sorted.map((v) => [
            plain(v.severity),
            code(v.name),
            v.published ? "Site or its build" : "Development only",
            link(v.title, v.url),
          ]),
        )
      : ["None.", ""]),
    "## Updates",
    "",
    ...(updates.length
      ? table(
          ["Package", "Now", "Latest"],
          updates.map((u) => [code(u.name), code(u.current), code(u.latest)]),
        )
      : ["None.", ""]),
    "Run `npm audit fix` for vulnerabilities, and `npm update` for updates within the ranges in `package.json`.",
    `<!-- urgent: ${urgent.map((v) => v.id.replace(/[^\w-]/g, "")).join(" ")} -->`,
  ].join("\n");
  return { needed, urgent, body };
}

const tidy = (text) => text.replace(/\r\n/g, "\n").trim();

// What to do, given the open issue (or null). Editing an issue doesn't notify
// anyone, so a new urgent vulnerability also gets a comment.
export function nextStep({ needed, urgent, body }, issue) {
  if (!issue) return { action: needed ? "create" : "none" };
  if (!needed) return { action: "close" };
  if (tidy(issue.body) === tidy(body)) return { action: "none" };

  const known = /<!-- urgent: (.*?) -->/.exec(issue.body)?.[1].split(" ") ?? [];
  const added = urgent.filter(
    (v) => !known.includes(v.id.replace(/[^\w-]/g, "")),
  );
  return {
    action: "update",
    ...(added.length && {
      comment: `New vulnerabilities:\n\n${added
        .map(
          (v) =>
            `- ${code(v.name)} (${plain(v.severity)}): ${link(v.title, v.url)}`,
        )
        .join("\n")}`,
    }),
  };
}
