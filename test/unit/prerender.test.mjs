import { describe, expect, it } from "vitest";
import { fixedPaths, prerenderProblems } from "../../lib/prerender.mjs";

const routes = (...names) => names.map((route) => ({ route }));

describe("prerenderProblems", () => {
  const expected = new Set(["/", "/docs/"]);

  it("finds nothing when every page was generated", () => {
    expect(
      prerenderProblems(expected, routes("/", "/docs/", "/_payload.json"), []),
    ).toEqual({ fatal: [], broken: [] });
  });

  it("keeps a broken link apart from a page that failed", () => {
    expect(
      prerenderProblems(expected, routes("/"), [
        { route: "/docs/", error: { statusCode: 404 } },
        { route: "/crash", error: { statusCode: 500 } },
        {
          route: "/docs/moved/",
          error: { statusCode: 404 },
          linkedFrom: new Set(["/b", "/a"]),
        },
      ]),
    ).toEqual({
      fatal: ["/docs/", "/crash"],
      broken: [
        {
          route: "/docs/moved/",
          linkedFrom: ["/a", "/b"],
        },
      ],
    });
  });

  it("notices a page that was never generated and reported no error", () => {
    expect(prerenderProblems(expected, routes("/"), []).fatal).toEqual([
      "/docs/",
    ]);
  });
});

describe("fixedPaths", () => {
  it("lists pages with no parameters, including nested ones", () => {
    expect(
      fixedPaths([
        { path: "/" },
        {
          path: "/docs",
          children: [
            { path: "" },
            {
              path: ":section()",
              children: [{ path: "" }, { path: ":doc()" }],
            },
          ],
        },
        { path: "/develop/:course()" },
        { path: "/develop/r-pathway" },
      ]),
    ).toEqual(["/", "/docs", "/develop/r-pathway"]);
  });
});
