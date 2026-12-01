// Smoke tests for the public pages. They describe what users see today, so
// framework and dependency upgrades can be checked against them.
import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "/", heading: "Hey, you ready to learn?" },
  { path: "/develop/", heading: "Develop" },
  { path: "/develop/r-pathway/", heading: "R Pathway" },
  { path: "/develop/introduction-to-r/", heading: "Introduction to R" },
  { path: "/social/", heading: "Hey, it's time to get sociable!" },
  {
    path: "/quick-start/posit-workbench/",
    heading: "Quick Start - Posit Workbench",
  },
  { path: "/docs/", heading: "Data Science - the docs" },
  {
    path: "/accessibility/",
    heading: "Accessibility statement for the Data Science Knowledge Base",
  },
];

// Keep tests independent of third-party services by blocking external hosts.
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
});

function collectErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !message.text().startsWith("Failed to load resource")
    ) {
      errors.push(message.text());
    }
  });
  return errors;
}

for (const { path, heading } of PAGES) {
  test(`${path} renders without errors`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path);

    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Public Health Scotland - Knowledge Base home",
      }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("main navigation links reach each section", async ({ page }) => {
  await page.goto("/");
  const nav = page.locator(".nav-container");

  for (const [name, url] of [
    ["Develop", /\/develop\/?$/],
    ["Documentation", /\/docs\/?$/],
    ["Social", /\/social\/?$/],
  ]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(url);
  }
});

test("develop page lists courses and other resources", async ({ page }) => {
  await page.goto("/develop/");

  await expect(
    page.getByRole("heading", { name: "Introduction to R", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Git Guide" })).toBeVisible();
});

test("develop page can be opened filtered to textbooks", async ({ page }) => {
  await page.goto("/develop/?type=Textbook");

  await expect(page.getByRole("heading", { name: "Git Guide" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Introduction to R", exact: true }),
  ).toHaveCount(0);
});

test("help dialog opens from the navigation and closes", async ({ page }) => {
  await page.goto("/");
  const helpButton = page
    .getByRole("button", { name: "Help" })
    .or(page.locator(".nav-container .navbar-nav .nav-link").last());

  await helpButton.click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Open an issue" }),
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(dialog).toBeHidden();
});

test("the accessibility statement is linked from every page", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("footer")
    .getByRole("link", { name: "Accessibility", exact: true })
    .click();

  await expect(page).toHaveURL(/\/accessibility\/$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Accessibility statement for the Data Science Knowledge Base",
    }),
  ).toBeVisible();
});

test("a skip link takes keyboard users to the main content", async ({
  page,
}) => {
  await page.goto("/develop/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("pages not generated at build time are served through the app", async ({
  page,
}) => {
  const response = await page.goto("/develop/introduction-to-r/");
  expect(response.status()).toBeLessThan(500);
  await expect(
    page.getByRole("heading", { name: "Introduction to R", exact: true }),
  ).toBeVisible();
});

// Scripts, styles, fonts and icons are all served with the site, so pages
// work on networks that block other hosts and share nothing with them.
test("pages load nothing from other websites", async ({ page }) => {
  const external = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1")) {
      external.push(request.url());
    }
  });
  for (const { path } of PAGES) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(external).toEqual([]);
});

test("the feedback form loads when its dialog opens", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Feedback" }).click();
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    /^https:\/\/forms\.office\.com\//,
  );
});

test("home page tiles have one link each, which the icon is part of", async ({
  page,
}) => {
  await page.goto("/");
  const tiles = page.locator(".home-tile");
  await expect(tiles).toHaveCount(4);
  for (const tile of await tiles.all()) {
    await expect(tile.getByRole("link")).toHaveCount(1);
  }
  await expect(page.locator(".home-tile lord-icon").first()).toHaveAttribute(
    "aria-hidden",
    "true",
  );

  // The link's stretched area sits over the icon, so a click there follows it.
  const icon = await page.locator(".home-tile lord-icon").first().boundingBox();
  await page.mouse.click(icon.x + icon.width / 2, icon.y + icon.height / 2);
  await expect(page).toHaveURL(/\/develop\/?$/);
});

// Resolves with whether the Courses icon finished an animation once its button
// has keyboard focus.
async function coursesIconPlaysOnFocus(page) {
  await page.goto("/");
  const icon = page.locator(".home-tile lord-icon").first();
  await icon.evaluate(async (element) => {
    await customElements.whenDefined("lord-icon");
    await element.readyPromise;
  });
  const played = icon.evaluate(
    (element) =>
      new Promise((resolve) => {
        element.addEventListener("complete", () => resolve(true));
        setTimeout(() => resolve(false), 3000);
      }),
  );
  await page.getByRole("link", { name: "View courses" }).focus();
  return played;
}

test("home page icons play when their link gets keyboard focus", async ({
  page,
}) => {
  expect(await coursesIconPlaysOnFocus(page)).toBe(true);
});

test("home page icons stay still for people who ask for less motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await coursesIconPlaysOnFocus(page)).toBe(false);
});

test("in-person courses that aren't running have a readable Closed button", async ({
  page,
}) => {
  const closed = (name) =>
    page.getByRole("button", { name: `Closed ${name} in-person course` });

  await page.goto("/develop/");
  const card = page.locator(".card", {
    has: page.getByRole("heading", { name: "R Shiny", exact: true }),
  });
  await expect(card.getByRole("button", { name: /^Closed/ })).toBeDisabled();
  await expect(card.getByRole("link", { name: /^Materials/ })).toHaveCount(0);
  await expect(page.getByText("including waitlists")).toHaveCount(0);

  await page.goto("/develop/r-shiny/");
  await expect(closed("R Shiny")).toBeDisabled();
  await expect(
    page.getByRole("link", { name: /RShiny-training/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /^Book/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Book/ })).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Data Visualisation in R" }),
  ).toBeVisible();
});

test("the Closed button is shown everywhere and has enough contrast", async ({
  page,
}) => {
  for (const [path, count] of [
    ["/develop/", 3],
    ["/develop/r-pathway/", 3],
    ["/develop/introduction-to-git/", 1],
    ["/develop/introduction-to-r/", 1],
    ["/develop/r-shiny/", 1],
  ]) {
    await page.goto(path);
    const buttons = page.getByRole("button", { name: /^Closed .+ course$/ });
    await expect(buttons).toHaveCount(count);
    for (const button of await buttons.all()) {
      await expect(button).toBeDisabled();
      // axe doesn't check the contrast of disabled buttons.
      const contrast = await button.evaluate((el) => {
        const style = getComputedStyle(el);
        const luminance = (colour) => {
          const [r, g, b] = colour.match(/[\d.]+/g).map((v) => {
            const c = v / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const [dark, light] = [style.color, style.backgroundColor]
          .map(luminance)
          .sort((a, b) => a - b);
        return style.opacity === "1" ? (light + 0.05) / (dark + 0.05) : 0;
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("the course list and schemas are published", async ({ request }) => {
  const list = await (await request.get("/api/catalogue.json")).json();
  expect(list.courses.length).toBeGreaterThan(0);
  expect(list.courses[0]).toHaveProperty("slug");
  for (const name of ["course", "resource"]) {
    expect((await request.get(`/schemas/${name}.schema.json`)).ok()).toBe(true);
  }
});

test("develop page search finds courses by their tags", async ({ page }) => {
  await page.goto("/develop/");
  const search = page.getByRole("searchbox", {
    name: "Search courses and resources",
  });
  const heading = (name) => page.getByRole("heading", { name, exact: true });

  await search.fill("modelling");
  await expect(heading("Introduction to Git")).toHaveCount(0);
  await expect(heading("Introduction to decision trees in R")).toBeVisible();

  await search.fill("r");
  await expect(heading("Introduction to R")).toBeVisible();
  await expect(heading("Introduction to Git")).toHaveCount(0);
});

test("the R pathway lists courses by their level and tags", async ({
  page,
}) => {
  await page.goto("/develop/r-pathway/");
  for (const name of [
    "Introduction to R",
    "SQL in R",
    "R Shiny",
    "Introduction to Git",
  ]) {
    await expect(
      page.getByRole("link", { name, exact: true }).first(),
    ).toBeVisible();
  }
});

test("course links are named in full for screen readers and tooltips", async ({
  page,
}) => {
  await page.goto("/develop/introduction-to-r/");
  const name = "Start Introduction to R course (opens in new tab)";
  const start = page.getByRole("link", { name, exact: true });
  await expect(start).toHaveText("Start");
  await expect(start).toHaveAttribute("title", name);

  // Chrome would otherwise give the tooltip to screen readers as well.
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send("Accessibility.getFullAXTree");
  const links = nodes.filter((node) =>
    node.name?.value.endsWith("(opens in new tab)"),
  );
  expect(links.length).toBeGreaterThan(1);
  expect(links.filter((node) => node.description?.value)).toEqual([]);
});
