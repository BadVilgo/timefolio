const { test, expect } = require("@playwright/test");
const path = require("node:path");
const user = {
  id: crypto.randomUUID(),
  email: "test@example.invalid",
  user_metadata: {},
};
const project = {
  id: crypto.randomUUID(),
  name: "Historia",
  parent: "",
  s: 20100,
  e: null,
  c: 0,
  log: [],
  notes: "",
  step: "",
  icon: "folder",
};
let board, errors, calls;
async function load(page, hash = "") {
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      p = url.pathname;
    if (url.hostname === "localhost")
      return route.fulfill({
        path: path.resolve("dist", p === "/" ? "index.html" : p.slice(1)),
      });
    calls.push(p);
    let json = {};
    const body = req.postDataJSON();
    if (p.endsWith("/token"))
      json = {
        user,
        access_token: "test",
        refresh_token: "demo",
        expires_in: 3600,
        token_type: "bearer",
      };
    if (p.endsWith("/user"))
      json = { ...user, user_metadata: body?.data || {} };
    if (p.endsWith("/lifetrack_boards")) {
      if (body && url.searchParams.get("revision") !== "eq." + board.revision)
        return route.fulfill({ json: [] });
      if (body) board = body;
      json = [board];
    }
    return route.fulfill({ json });
  });
  await page.goto("http://localhost/" + hash);
}
async function sign(page) {
  await page.fill("#email", user.email);
  await page.fill("#password", "abcdefgh");
  await page.click("#enter");
  await page.waitForSelector(".grid");
}
test.beforeEach(async ({ page }) => {
  board = { revision: crypto.randomUUID(), projects: [project] };
  calls = [];
  errors = [];
  await load(page);
});
test.afterEach(() => expect(errors).toEqual([]));
test("rejestracja i linki", async ({ page }) => {
  for (const [mode, endpoint] of [
    ["signup", "signup"],
    ["forgot", "recover"],
    ["resend", "resend"],
  ]) {
    await page.click("[data-mode=" + mode + "]");
    await page.fill("#email", user.email);
    if (mode === "signup") await page.fill("#password", "abcdefgh");
    await page.click("#enter");
    await expect(page.locator("#message")).toContainText("spam");
    expect(calls).toContain("/auth/v1/" + endpoint);
  }
});
test("profil, hasło, wylogowanie", async ({ page }) => {
  await sign(page);
  await page.click("#profile");
  await page.fill("#fullName", "Adam");
  await page.click("#personal button");
  await expect(page.locator("#profile")).toHaveAttribute("title", "Adam");
  await page.click("summary");
  await page.fill("#change input", "nowehaslo");
  await page.click("#change button");
  await expect
    .poll(() => calls.filter((x) => x.endsWith("/user")).length)
    .toBeGreaterThanOrEqual(2);
  await page.click("dialog [title=Zamknij]");
  await page.click("#logout");
  await expect(page.locator("#login")).toBeVisible();
});
test("spóźniony scroll i zmiana widoku", async ({ page }) => {
  await sign(page);
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    await page.evaluate(() => {
      for (let i = 0; i < 10; i++) {
        const grid = document.querySelector(".grid");
        grid.scrollLeft += 50;
        document.querySelectorAll("nav button")[1].click();
        grid.onscroll();
        document.querySelectorAll("nav button")[2].click();
        document.querySelector("nav button").click();
      }
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});
test("zapis, konflikt, odczyt na drugim urządzeniu", async ({
  page,
  browser,
}) => {
  await sign(page);
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 800 },
  });
  await load(mobile);
  await sign(mobile);
  await mobile.click(".open");
  await page.click(".open");
  await page.fill("#name", "Zmiana");
  await page.click("#save");
  await expect(page.locator(".open")).toHaveText("Zmiana");
  let msg = "";
  mobile.on("dialog", (d) => {
    msg = d.message();
    d.accept();
  });
  await mobile.click("#save");
  await expect.poll(() => msg).toContain("nowszą");
  await mobile.reload();
  await expect(mobile.locator(".open")).toHaveText("Zmiana");
  await mobile.close();
});

test("import v1 i cofanie", async ({ page }) => {
  await sign(page);
  await page.click("#backup");
  page.on("dialog", (d) => d.accept());
  await page.setInputFiles("#file", {
    name: "v1.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        projects: [{ ...project, name: "Import" }],
      }),
    ),
  });
  await expect(page.locator(".open")).toHaveText("Import");
  await page.click(".open");
  await page.fill("#name", "Update");
  await page.click("#save");
  await page.click("#undo");
  await expect(page.locator(".open")).toHaveText("Import");
});
test("reset i potwierdzenie usuwania", async ({ page }) => {
  await page.goto(
    "http://localhost/?test=1#access_token=test&refresh_token=demo&token_type=bearer&expires_in=3600&type=recovery",
  );
  await expect(page.locator("#email")).toBeHidden();
  await page.fill("#password", "newpassword");
  await page.click("#enter");
  await page.click("#profile");
  await page.click("summary.danger");
  await page.fill("#erase input", "USU\u0143");
  page.on("dialog", (d) => d.accept());
  await page.click("#erase button");
  await expect.poll(() => calls).toContain("/functions/v1/delete-account");
});

test("ikony, eksport i import", async ({ page }) => {
  await sign(page);
  test.setTimeout(60000);
  for (const icon of ["heart", "money", "palm", "run"]) {
    await page.click(".open");
    await page.selectOption("#icon", icon);
    const d = await page.getAttribute("#sample path", "d");
    await page.click("#save");
    await expect(page.locator(".open path")).toHaveAttribute("d", d);
    await page.click("#backup");
    const event = page.waitForEvent("download");
    await page.getByText("Pobierz JSON").click();
    const dl = await event;
    const file = await dl.path();
    expect(dl.suggestedFilename()).toMatch(/^Timefolio-/);
    expect(JSON.parse(require("fs").readFileSync(file)).projects[0].icon).toBe(
      icon,
    );
    page.once("dialog", (d) => d.accept());
    await page.setInputFiles("#file", file);
    await expect(page.locator("dialog")).toBeHidden();
  }
});
test("drzewo, zakres, cykle, duplikat, archiwum i kosz", async ({ page }) => {
  await sign(page);
  await page.click(".open");
  await page.check("#autoDates");
  for (const name of ["Dziecko", "Wnuk"]) {
    await page.click("#child");
    await page.fill("#name", name);
    await page.fill("#s", "2025-03-01");
    await page.click("#save");
    await page.getByText(name, { exact: true }).first().click();
  }
  await page.click("[title=Zamknij]");
  await expect(page.locator(".open")).toHaveCount(3);
  expect(
    await page.evaluate(() => tree.ordered[0].s === day("2025-03-01")),
  ).toBe(true);
  expect(
    await page.evaluate(() => {
      try {
        validate({
          version: 1,
          projects: data.map((p, i) => (i ? p : { ...p, parent: data[2].id })),
        });
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
  await page.locator(".open").first().click();
  await expect(page.locator("#parent option")).toHaveCount(1);
  await page.click("#duplicate");
  await expect(page.locator(".open")).toHaveCount(6);
  for (const [button, folder] of [
    ["archive", "2"],
    ["remove", "3"],
  ]) {
    await page.locator(".open").first().click();
    if (button === "remove") page.once("dialog", (d) => d.accept());
    await page.click("#" + button);
    await expect(page.locator(".open")).toHaveCount(3);
    await page.selectOption("[aria-label=Lista]", folder);
    await expect(page.locator(".open")).toHaveCount(3);
    await page.locator(".open").first().click();
    await page.click("#restore");
    await expect(page.locator(".open")).toHaveCount(0);
    await page.selectOption("[aria-label=Lista]", "0");
    await expect(page.locator(".open")).toHaveCount(6);
  }
});
test("kolejność, ulubione, kolory i widoki", async ({ page }) => {
  await sign(page);
  await page.click("#add");
  await page.fill("#name", "Pilny");
  await page.fill("#category", "Biuro");
  await page.fill("#tags", "pilne, dokumenty");
  await page.fill("#progress", "42");
  await page.check("#favorite");
  await page.selectOption("#priority", "3");
  await page.selectOption("#state", "5");
  await page.click("#save");
  await expect(page.locator(".grip")).toHaveCount(2);
  await page.locator(".grip").last().dragTo(page.locator(".grip").first());
  await expect(page.locator(".open").first()).toContainText("Pilny");
  await page.reload();
  await expect(page.locator(".open").first()).toContainText("Pilny");
  await page.locator("nav button").nth(1).click();
  await page.click("#filtersBtn");
  await page.selectOption("#folder", "1");
  await page.selectOption("#categoryFilter", "Biuro");
  await page.selectOption("#tagFilter", "pilne");
  await page.selectOption("#scheme", "1");
  await page.fill("#viewName", "Praca");
  await page.click("#filters .primary");
  await expect(page.locator(".listrow")).toHaveCount(1);
  await expect(page.locator(".listrow")).toContainText("42%");
  await expect(page.locator(".status")).toHaveText("Zablokowany");
  await page.click("#filtersBtn");
  await page.getByText("Wyczyść", { exact: true }).click();
  await expect(page.locator(".listrow")).toHaveCount(2);
  await page.click("#filtersBtn");
  await page.selectOption("#presets", "0");
  await page.click("#useView");
  await expect(page.locator(".listrow")).toHaveCount(1);
});
test("siedem statusów, kolory i daty", async ({ page }) => {
  await sign(page);
  expect(
    await page.evaluate(() => {
      const p = data[0];
      scheme = 1;
      return [
        { ...p, s: today, e: null },
        { ...p, s: today + 1 },
        { ...p, e: today },
        ...[3, 4, 5, 6].map((state) => ({ ...p, state })),
      ].map((x) => [status(x), projectColor(x)]);
    }),
  ).toEqual(
    ["ccf3e8", "dceaff", "e5dfff", "fff3bf", "ffead0", "ffe0df", "eceef3"].map(
      (c, i) => [i, expect.stringContaining("--bg:#" + c)],
    ),
  );
  await page.click(".open");
  await page.selectOption("#state", "2");
  await page.click("#save");
  await expect(page.locator(".bar.done")).toHaveCount(1);
});

test("edycja na telefonie i tablecie, przesuwanie paska", async ({ page }) => {
  await sign(page);
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    for (const selector of [".open", "#filtersBtn", "#profile"]) {
      await page.click(selector);
      expect(
        await page
          .locator("dialog")
          .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      ).toBe(true);
      await page.click("[title=Zamknij]");
    }
  }
  await page.click(".open");
  await page.fill("#s", await page.evaluate(() => iso(today - 25)));
  await page.click("#save");
  await expect(page.locator("dialog")).toBeHidden();
  const box = await page.locator(".bar").boundingBox(),
    start = board.projects[0].s;
  await page.mouse.move(box.x + 40, box.y + 14);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 14, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => board.projects[0].s).toBeGreaterThan(start);
  expect(board.projects[0].e).toBeNull();
});

test("wpisy dzisiaj, wybór znacznika i zmiana daty po odświeżeniu", async ({
  page,
}) => {
  await sign(page);
  const [now, older] = await page.evaluate(() => [iso(today), iso(today - 40)]);
  for (const text of ["Pierwszy", "Drugi"]) {
    await page.click(".open");
    await expect(page.locator("#entryDate")).toHaveValue(now);
    await page.fill("#entry", text);
    await page.click("#save");
    await expect(page.locator("dialog")).toBeHidden();
  }
  await page.reload();
  const marker = page.locator(".activityMarker");
  await expect(marker).toHaveText("2");
  expect(
    await page.evaluate(() =>
      Math.abs(
        parseFloat(document.querySelector(".now").style.left) -
          parseFloat(document.querySelector(".activityMarker").style.left),
      ),
    ),
  ).toBeLessThan(1);
  await marker.click();
  await expect(page.locator("#historyLog .highlight")).toHaveCount(2);
  await page.getByLabel("Data aktywności: Pierwszy").fill(older);
  await page.click("#save");
  await expect(marker).toHaveCount(2);
  await page.reload();
  await expect(marker).toHaveCount(2);
  await page.locator('.activityMarker[title*="Pierwszy"]').click();
  await expect(page.locator(".highlight input")).toHaveValue(older);
  await expect(page.getByLabel("Data aktywności: Drugi")).toHaveValue(now);
  await page.click("[title=Zamknij]");
});
test("stara historia, grupowanie na osi i cofanie na telefonie", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  const d = await page.evaluate(() => today);
  board.projects = [
    {
      ...project,
      log: [
        { t: "Starszy", d: d - 1 },
        { t: "Dzisiejszy", d },
      ],
    },
  ];
  await sign(page);
  await expect(page.locator(".activityMarker")).toHaveText("2");
  await page.selectOption("[aria-label=Skala]", "0");
  await expect(page.locator(".activityMarker")).toHaveCount(2);
  await page.locator('.activityMarker[title*="Starszy"]').click();
  await expect(page.locator(".highlight")).toHaveText("Starszy");
  expect(
    await page
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.fill("#entry", "Wstecz");
  await page.fill("#entryDate", "2025-01-02");
  await page.click("#save");
  await expect(
    page.locator('.activityMarker[title*="Wstecz"]'),
  ).toBeInViewport();
  await page.click("#undo");
  await expect(page.locator(".activityMarker")).toHaveCount(2);
  expect(board.projects[0].log).toHaveLength(2);
});

test("publiczne SEO i podgląd linku bez JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await load(page);
  const root = "https://timefolio-delta.vercel.app/";
  await expect(page).toHaveTitle(/Timefolio.*projektów/);
  await expect(page.locator("#login h1")).toHaveText("Projekty na osi czasu");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    root,
  );
  for (const key of [
    "og:title",
    "og:description",
    "og:image:alt",
    "twitter:title",
    "twitter:description",
    "description",
  ]) {
    await expect(
      page.locator('meta[property="' + key + '"],meta[name="' + key + '"]'),
    ).toHaveAttribute("content", /.+/);
  }
  const file = "timefolio-share.png";
  for (const meta of ['[property="og:image"]', '[name="twitter:image"]'])
    await expect(page.locator("meta" + meta)).toHaveAttribute(
      "content",
      root + file,
    );
  const fs = require("node:fs");
  const image = fs.readFileSync("dist/" + file);
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(fs.readFileSync("dist/robots.txt", "utf8")).toContain(
    "Sitemap: " + root + "sitemap.xml",
  );
  expect(fs.readFileSync("dist/sitemap.xml", "utf8")).toContain(
    "<loc>" + root + "</loc>",
  );
  expect(
    JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent(),
    ).url,
  ).toBe(root);
  await page.close();
});

test("dotykowa oś na telefonach, szerokość i tryb ikon", async ({
  browser,
}) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  board.projects = [
    { ...project, name: "Projekt z bardzo długą nazwą do zawijania", log: [] },
  ];
  await load(page);
  await sign(page);
  for (const size of [320, 360, 390, 430]) {
    await page.setViewportSize({ width: size, height: 800 });
    await expect
      .poll(() =>
        page.evaluate(
          () => leftW === document.querySelector(".name").offsetWidth,
        ),
      )
      .toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(size);
    expect(await page.evaluate(() => leftW)).toBeLessThan(size * 0.32);
    const days = await page.evaluate(() => width / px);
    expect(days).toBeGreaterThan(70);
    await page.tap(".toggleNames");
    await expect(page.locator(".grid")).toHaveClass(/iconsOnly/);
    expect(await page.evaluate(() => leftW)).toBe(44);
    await expect(page.locator(".open")).toHaveAccessibleName(
      board.projects[0].name,
    );
    await page.tap(".open");
    await expect(page.locator("#name")).toHaveValue(board.projects[0].name);
    await page.tap("[title=Zamknij]");
    await page.tap(".toggleNames");
  }
  for (const i of ["0", "1", "2", "3"]) {
    await page.selectOption("[aria-label=Skala]", i);
    await expect(page.locator(".today")).toBeInViewport();
  }
  await page.tap("#filtersBtn");
  await expect(page.locator("#folder")).toBeVisible();
  await expect(page.locator("#state")).toBeVisible();
  await page.close();
});
