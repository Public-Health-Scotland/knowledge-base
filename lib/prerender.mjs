// Sorts what went wrong while pages were generated. A page the site should
// have, or an error in the app, is a failed build. A link to a page that
// doesn't exist isn't, as a doc being moved or removed shouldn't stop every
// other update.
export function prerenderProblems(expected, generated, failed) {
  const written = new Set(generated.map(({ route }) => route));
  const isBroken = ({ route, error }) =>
    error?.statusCode === 404 && !expected.has(route);
  const missing = [...expected].filter((route) => !written.has(route));
  const errors = failed.filter((f) => !isBroken(f)).map(({ route }) => route);
  return {
    fatal: [...new Set([...missing, ...errors])],
    broken: failed.filter(isBroken).map(({ route, linkedFrom }) => ({
      route,
      linkedFrom: [...(linkedFrom ?? [])].sort(),
    })),
  };
}

// The addresses of pages with no parameters, such as /develop/r-pathway.
export function fixedPaths(pages, parent = "/") {
  return pages.flatMap(({ path, children = [] }) => {
    const full = path.startsWith("/")
      ? path
      : `${parent.replace(/\/$/, "")}/${path}`.replace(/(.)\/$/, "$1");
    if (/[:(*]/.test(full)) return [];
    return [...new Set([full, ...fixedPaths(children, full)])];
  });
}
