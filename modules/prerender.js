// Decides which problems stop the build. See lib/prerender.mjs.
import { defineNuxtModule, useLogger } from "nuxt/kit";
import { fixedPaths, prerenderProblems } from "../lib/prerender.mjs";

export default defineNuxtModule({
  meta: { name: "prerender" },
  setup(_options, nuxt) {
    const logger = useLogger("prerender");
    // CI also stops for broken links, so they're found on a pull request.
    const strict = process.env.KB_STRICT_LINKS === "true";
    let expected = new Set();
    let pages = [];

    nuxt.hook("pages:resolved", (resolved) => {
      pages = fixedPaths(resolved);
    });

    nuxt.hook("nitro:init", (nitro) => {
      // Every route known before links are followed. The same Set is added to
      // later, so it's copied once every module has added its own routes.
      let routes;
      nitro.hooks.hook("prerender:routes", (all) => {
        for (const path of pages) all.add(path);
        routes = all;
      });
      nitro.hooks.hook("prerender:init", () => {
        expected = new Set(routes);
      });
      nitro.hooks.hook(
        "prerender:done",
        ({ prerenderedRoutes, failedRoutes }) => {
          const { fatal, broken } = prerenderProblems(
            expected,
            prerenderedRoutes,
            failedRoutes,
          );
          for (const { route, linkedFrom } of broken) {
            logger.warn(
              `"${route}" doesn't exist. Linked from: ${linkedFrom.join(", ") || "unknown"}`,
            );
          }
          if (fatal.length) {
            throw new Error(
              `These pages couldn't be generated: ${fatal.join(", ")}`,
            );
          }
          if (strict && broken.length) {
            throw new Error(
              "Fix the broken links above, or the docs they point at.",
            );
          }
        },
      );
    });
  },
});
