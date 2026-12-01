import { relative, sep } from "node:path";

// Whether a changed path is content the site is built from: a doc, course or
// resource, or a folder that could hold them.
export function isContent(dir, path) {
  const parts = relative(dir, path).split(sep);
  if (!parts[0] || parts[0] === "..") return false;
  if (/^\.(courses|resources)$/.test(parts[0])) {
    return parts.length === 1 || parts.at(-1).endsWith(".yml");
  }
  if (parts[0].startsWith(".")) return false;
  return parts.at(-1).endsWith(".md") || !parts.at(-1).includes(".");
}
