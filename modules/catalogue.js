// Loads the courses and resources from technical-docs once at build time,
// and makes them available to pages:
//   import { courses, resources } from "#catalogue";
// They're also published as /api/catalogue.json, and their schemas in
// /schemas/, which editors use to check the files as they're written.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { addTemplate, defineNuxtModule, useLogger } from "nuxt/kit";
import { loadCatalogue } from "../lib/catalogue/load.mjs";
import { isContent } from "../lib/watch-content.mjs";

export default defineNuxtModule({
  meta: { name: "catalogue" },
  setup(_options, nuxt) {
    const logger = useLogger("catalogue");
    const dir = resolve(
      nuxt.options.rootDir,
      process.env.KB_DOCS_DIR || ".content-src/technical-docs",
    );
    const { courses, resources, problems } = loadCatalogue(dir);

    if (!nuxt.options._prepare) {
      for (const { file, message } of problems) {
        logger.warn(`${file}: ${message}`);
      }
      // One bad entry is left out, but none at all means something is wrong
      // with technical-docs, so the live site is better left as it is.
      if (!courses.length) {
        const message = `No courses found in ${dir}/.courses. Run "npm run docs:fetch", or set KB_DOCS_DIR to a technical-docs checkout.`;
        if (!nuxt.options.dev) throw new Error(message);
        logger.warn(message);
      }
    }

    // Emitted as JSON text for JSON.parse, never as JavaScript, so nothing in
    // an entry (such as a "__proto__" key) is treated as code.
    const json = (value) => JSON.stringify(JSON.stringify(value));
    const template = addTemplate({
      filename: "catalogue.mjs",
      getContents: () =>
        `export const courses = JSON.parse(${json(courses)});\nexport const resources = JSON.parse(${json(resources)});\n`,
    });
    nuxt.options.alias["#catalogue"] = template.dst;
    // Editing content restarts the dev server, so the change shows. Nuxt only
    // restarts by itself for a watched file, not for files in a folder.
    if (nuxt.options.dev) {
      nuxt.options.watch.push(dir);
      nuxt.hook("builder:watch", (_event, path) => {
        if (isContent(dir, resolve(nuxt.options.srcDir, path))) {
          return nuxt.callHook("restart");
        }
      });
    }

    nuxt.hook("nitro:config", (config) => {
      config.publicAssets ||= [];
      config.publicAssets.push({
        dir: resolve(nuxt.options.rootDir, "schemas"),
        baseURL: "/schemas",
        maxAge: 0,
      });
      // Every course page is generated as its own HTML file.
      config.prerender ||= {};
      config.prerender.routes = [
        ...(config.prerender.routes || []),
        ...courses.map((course) => `/develop/${course.slug}`),
      ];
    });

    nuxt.hook("nitro:init", (nitro) => {
      nitro.hooks.hook("prerender:done", () => {
        const api = join(nitro.options.output.publicDir, "api");
        mkdirSync(api, { recursive: true });
        writeFileSync(
          join(api, "catalogue.json"),
          JSON.stringify({ courses, resources }),
        );
      });
    });
  },
});
