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
  await page.click("dialog summary");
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
  await page.click("#replaceImport");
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
    await page.click("#replaceImport");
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
  await expect(page.locator(".dateChange")).toContainText("Bez daty końcowej");
  expect(board.projects[0].s).toBe(start);
  await page.click("#confirmDates");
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
  await expect(page.locator(".highlight input[type=date]")).toHaveValue(older);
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
  await expect(page.locator(".highlight > span")).toHaveText("Starszy");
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

test("szerokość kolumny na komputerze: przeciąganie, zapis, anulowanie, reset", async ({
  page,
}) => {
  await sign(page);
  const handle = page.getByRole("separator"),
    name = page.locator(".head .name");
  const move = async (distance, cancel = false) => {
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + 30;
    await page.mouse.move(x, y);
    await expect(handle).toHaveCSS("cursor", "col-resize");
    await page.mouse.down();
    await page.mouse.move(x + distance, y + 14, { steps: 4 });
    if (cancel) await page.keyboard.press("Escape");
    await page.mouse.up();
  };
  const initial = await name.evaluate((n) => n.offsetWidth);
  await move(120);
  await expect(name).toHaveCSS("width", initial + 120 + "px");
  await expect(page.locator(".item:not(.head) .name")).toHaveCSS(
    "width",
    initial + 120 + "px",
  );
  await page.reload();
  await expect(name).toHaveCSS("width", initial + 120 + "px");
  await move(-65, true);
  await expect(name).toHaveCSS("width", initial + 120 + "px");
  await move(-65);
  await expect(name).toHaveCSS("width", initial + 55 + "px");
  await handle.press("ArrowRight");
  await expect(name).toHaveCSS("width", initial + 65 + "px");
  await page.setViewportSize({ width: 390, height: 820 });
  await expect(handle).toHaveCount(0);
  expect(await name.evaluate((n) => n.offsetWidth)).toBe(113);
  await page.setViewportSize({ width: 1280, height: 820 });
  await expect(handle).toBeVisible();
  await expect(name).toHaveCSS("width", initial + 65 + "px");
  await handle.press("Home");
  await expect(name).toHaveCSS("width", "168px");
  await handle.press("End");
  expect(await page.evaluate(() => leftW)).toBe(
    await page.evaluate(() => Math.floor($(".grid").clientWidth * 0.65)),
  );
  await handle.dblclick();
  await expect(name).toHaveCSS("width", initial + "px");
  await page.reload();
  await expect(name).toHaveCSS("width", initial + "px");
});

test("przesuwanie paska i obu krawędzi wymaga potwierdzenia", async ({
  page,
}) => {
  const d = await page.evaluate(() => today);
  const original = {
    ...project,
    s: d - 20,
    e: d - 8,
    plan: null,
    name: "Projekt <test>",
    log: [{ t: "Wpis", d }],
  };
  board.projects = [original];
  await sign(page);
  const oldRevision = board.revision;
  async function move(target) {
    const box = await page.locator(target).boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 30, y, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator(".dateChange")).toContainText("Projekt <test>");
    await expect(page.locator("#cancelDates")).toBeFocused();
    expect(board.revision).toBe(oldRevision);
  }
  await move(".bar");
  await page.click("#cancelDates");
  await move("[data-side=start]");
  await page.keyboard.press("Escape");
  await move("[data-side=end]");
  await page.click("dialog [title=Zamknij]");
  await expect(page.locator("#undo")).toBeDisabled();
  await move(".bar");
  await page.click("#confirmDates");
  await expect(page.locator("dialog")).toBeHidden();
  const after = board.projects[0];
  expect(after.s).toBeGreaterThan(original.s);
  expect(after.e - after.s).toBe(original.e - original.s);
  expect(after.log).toEqual(original.log);
  await page.click("#undo");
  await expect.poll(() => board.projects[0]).toEqual(original);
});
test("przeciągnięcie palcem na telefonie nie zapisuje daty bez zgody", async ({
  browser,
}) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 780 },
  });
  await load(page);
  const d = await page.evaluate(() => today);
  board.projects = [{ ...project, s: d - 32 }];
  await sign(page);
  const old = board.revision;
  const session = await page.context().newCDPSession(page);
  const swipe = async () => {
    // Emit several frames so Chrome receives a drag rather than an instantaneous flick.
    const b = await page.locator(".bar").boundingBox(),
      x = b.x + 40,
      y = b.y + b.height / 2;
    for (const [type, dx] of [
      ["touchStart", 0],
      ["touchMove", -12],
      ["touchMove", -24],
      ["touchMove", -33],
      ["touchEnd", 0],
    ]) {
      await page.waitForTimeout(type === "touchMove" && dx === -12 ? 480 : 70);
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y }],
      });
    }
    await expect(page.locator("#confirmDates")).toBeVisible();

    expect(board.revision).toBe(old);
  };
  await swipe();
  await page.tap("#cancelDates");
  await expect(page.locator("dialog")).toBeHidden();
  await swipe();
  await page.tap("#confirmDates");
  await expect.poll(() => board.projects[0].s).toBeLessThan(d - 32);
  await page.close();
});

test("blokada i powrót", async ({ page }) => {
  await sign(page);
  await page.click("#lockBars");
  await page.reload();
  await expect(page.locator("#lockBars")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
test("plan i przerwy", async ({ page }) => {
  await sign(page);
  await page.click(".open");
  await page.fill("#plan", "2025-06-01");
  await page.selectOption("#state", "4");
  await page.click("#save");
  await expect(page.locator(".planned")).toHaveCount(1);
  expect(board.projects[0].pauses.length).toBe(1);
  await page.click(".open");
  await page.selectOption("#state", "");
  await page.click("#save");
  await expect(page.locator("dialog")).toBeHidden();
  expect(board.projects[0].e).toBeNull();
  expect(board.projects[0].pauses[0][1]).toBeTruthy();
});
test("Dzisiaj i szybki wpis", async ({ page }) => {
  await sign(page);
  await page.locator("nav button").nth(3).click();
  await page.click("#quickAdd");
  await page.fill("#quickText", "Nowy wpis");
  await page.click("#quick button");
  await expect(page.locator(".feed").first()).toContainText("Nowy wpis");
});
test("raport roku", async ({ page }) => {
  await sign(page);
  await page.locator("nav button").nth(2).click();
  await expect(page.locator(".heat button").first()).toBeVisible();
  await page.fill('[aria-label="Rok raportu"]', "2024");
  await page.keyboard.press("Tab");
  await expect(page.locator(".heat button")).toHaveCount(366);
});
test("tryb ciemny", async ({ page }) => {
  await sign(page);
  await page.click("#appearance");
  await page.selectOption("#theme", "dark");
  await page.click("#lookSave");
  await expect(page.locator("body")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("body")).toHaveClass(/dark/);
});
test("offline i powrót", async ({ page }) => {
  await sign(page);
  await page.context().setOffline(true);
  await page.click(".open");
  await page.fill("#name", "Lokalny");
  await page.click("#save");
  await expect(page.locator(".open")).toHaveText("Lokalny");
  expect(board.projects[0].name).toBe("Historia");
  await page.context().setOffline(false);
  await expect.poll(() => board.projects[0].name).toBe("Lokalny");
});
test("eksport tabel", async ({ page }) => {
  await sign(page);
  await page.click("#backup");
  for (const type of ["CSV", "XLSX", "PNG"]) {
    const dl = page.waitForEvent("download");
    await page.getByText(type, { exact: true }).click();
    expect((await dl).suggestedFilename()).toContain(type.toLowerCase());
  }
});

test("demo PL i EN bez zapisu na serwerze", async ({ page }) => {
  for (const path of ["/", "/en.html"]) {
    await page.goto("http://localhost" + path);
    await page.click("#demoStart");
    await expect(page.locator("nav button").first()).toHaveText(
      path === "/" ? "Oś czasu" : "Timeline",
    );
    await page.click("#add");
    await page.fill("#name", "Dzisiaj");
    await page
      .locator("dialog form")
      .first()
      .evaluate((f) => f.requestSubmit());
    await expect(page.locator("dialog")).not.toBeVisible();
    await expect(page.locator(".grid")).toContainText("Dzisiaj");
    await page.reload();
    await page.click("#demoStart");
    expect(await page.evaluate(() => data.length)).toBe(7);
  }
  expect(calls).toEqual([]);
});

test("weryfikacja kodu przed otwarciem kopii offline", async ({ page }) => {
  await page.context().setOffline(true);
  const gate = await page.evaluate(async () => {
    auth.mfa.getAuthenticatorAssuranceLevel = async () => ({
      data: { currentLevel: "aal1" },
    });
    return factorGate({
      factors: [{ status: "verified", factor_type: "totp" }],
    });
  });
  expect(gate).toBe(false);
});

test("Mapy – zapis, strzałki, rozmiar i widok", async ({ page }) => {
  const maps = new Map();
  await page.route("**/rest/v1/timefolio_maps*", async (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      body = req.postDataJSON(),
      id = body?.id || url.searchParams.get("id")?.slice(3);
    if (req.method() === "GET") return r.fulfill({ json: [...maps.values()] });
    if (req.method() === "DELETE") maps.delete(id);
    else maps.set(id, { ...maps.get(id), ...body });
    return r.fulfill({ json: [{ id }] });
  });
  await sign(page);
  await page.locator("nav button").nth(4).click();
  page.on("dialog", (d) => d.accept(d.defaultValue()));
  await page.click("#newMap");
  await page.click("#mapForm button");
  const card = page.locator(".mapCard");
  for (const name of ["Pomysł", "Plan"]) {
    await page.click("#newCard");
    await page.fill(".mapCard textarea", name);
    await page.keyboard.press("Escape");
  }
  const move = async (el, dx, dy) => {
    const a = await el.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + dx, a.y + a.height / 2 + dy, {
      steps: 5,
    });
    await page.mouse.up();
  };
  await move(card.last(), 60, 90);
  await move(card.last().locator("i"), 40, 10);
  await expect(card.last()).toHaveCSS("width", "208px");
  await page.click("#linkCard");
  await card.first().click();
  await expect(page.locator(".wire")).toHaveCount(1);
  await page.click("#mapMore");
  await page.click("#newMap");
  await page.click("#mapForm button");
  await expect(card).toHaveCount(0);
  await page.selectOption("#mapList", { index: 0 });
  await expect(page.locator("#mapScale")).toHaveText("125%");
  await expect(page.locator("#mapState")).toHaveText("Zapisano");
  expect(maps.size).toBe(2);
  await page.reload();
  await signMaps();
  async function signMaps() {
    if (await page.locator("#login").isVisible()) {
      await page.fill("#email", user.email);
      await page.fill("#password", "abcdefgh");
      await page.click("#enter");
    }
    await expect(card).toHaveCount(2);
  }
  await expect(card.first()).toHaveText("Pomysł");
  await expect(page.locator(".wire")).toHaveCount(1);
  await page
    .locator(".hitWire")
    .evaluate((el) => {
      const p = el
        .getPointAtLength(el.getTotalLength() / 2)
        .matrixTransform(el.getScreenCTM());
      return { x: p.x, y: p.y };
    })
    .then((p) => page.mouse.click(p.x, p.y));
  await page.click("#dropCard");
  await expect(page.locator(".wire")).toHaveCount(0);
  await page.click("#mapUndo");
  await expect(page.locator(".wire")).toHaveCount(1);
  await page.click("#dropMap");
  await expect(card).toHaveCount(0);
  await expect(page.locator("#mapState")).toHaveText("Zapisano");
  expect(maps.size).toBe(1);
  expect(board.projects).toEqual([project]);
});
test("Mapy – demo mobilne", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.click("#demoStart");
  await page.locator("nav button").nth(4).click();
  page.on("dialog", (d) => d.accept("Strategia"));
  await page.click("#newMap");
  await page.click("#mapForm button");
  await page.click("#newCard");
  await page.fill(".mapCard textarea", "Zacznij tutaj");
  await page.keyboard.press("Escape");
  await page.click("#mapLess");
  await page.locator("nav button").first().click();
  await page.locator("nav button").nth(4).click();
  await expect(page.locator(".mapCard")).toHaveText("Zacznij tutaj");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
  for (const selector of ["#mapPaper", "#newCard", "#fitMap", ".mapCard"]) {
    const box = await page.locator(selector).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  expect(calls).toEqual([]);
});

test("Mapy – po powrocie online konflikt zachowuje obie wersje", async ({
  page,
}) => {
  const row = {
    id: crypto.randomUUID(),
    revision: crypto.randomUUID(),
    content: { name: "Plan", nodes: [], links: [] },
  };
  let copy;
  await page.route("**/rest/v1/timefolio_maps*", (r) => {
    const req = r.request();
    if (req.method() === "GET") return r.fulfill({ json: [row] });
    if (req.method() === "PATCH") return r.fulfill({ json: [] });
    copy = req.postDataJSON();
    return r.fulfill({ json: [{ id: copy.id }] });
  });
  await sign(page);
  await page.locator("nav button").nth(4).click();
  await expect(page.locator("#mapList")).toHaveValue(row.id);
  await page.context().setOffline(true);
  await page.click("#newCard");
  await page.fill(".mapCard textarea", "Zapis offline");
  await page.keyboard.press("Escape");
  await expect(page.locator("#mapState")).toContainText("Offline");
  row.revision = crypto.randomUUID();
  row.content.name = "Plan zmieniony";
  page.on("dialog", (d) => d.accept());
  await page.context().setOffline(false);
  await expect(page.locator("#mapList option")).toHaveCount(2);
  await expect(page.locator("#mapState")).toHaveText("Zapisano");
  expect(copy.id).not.toEqual(row.id);
  expect(copy.content.nodes[0].text).toBe("Zapis offline");
  await page.selectOption("#mapList", row.id);
  await expect(page.locator(".mapCard")).toHaveCount(0);
});

async function newDesk(page) {
  await page.click("#demoStart");
  await page.locator("nav button").nth(4).click();
  await page.click("#newMap");
  await page.click("#mapForm button");
  await page.click("#newCard");
  await noteText(page, "Start");
  return page.locator(".mapCard");
}
async function noteText(page, t) {
  await page.fill(".mapCard textarea", t);
  await page.keyboard.press("Escape");
}
async function mapDrag(page, el, dx, dy) {
  const a = await el.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + dx, a.y + a.height / 2 + dy, {
    steps: 6,
  });
  await page.mouse.up();
}
test("Mapy – cztery kierunki i kopie pomiędzy mapami", async ({ page }) => {
  const cards = await newDesk(page);
  await expect(page.locator(".port:visible")).toHaveCount(4);
  await page.click(".picked .port.right");
  await noteText(page, "Cel");
  await expect(page.locator(".wire")).toHaveCount(1);
  await page.keyboard.press("Control+a");
  await expect(page.locator(".picked")).toHaveCount(2);
  await page.keyboard.press("Control+c");
  await page.click("#newMap");
  await page.click("#mapForm button");
  await page.keyboard.press("Control+v");
  await expect(cards).toHaveCount(2);
  await expect(page.locator(".wire")).toHaveCount(1);
  await page.keyboard.press("Control+d");
  await expect(cards).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(cards).toHaveCount(2);
  await page.keyboard.press("Control+y");
  await expect(cards).toHaveCount(4);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  await expect(cards).toHaveCount(0);
});
test("Mapy – przeciąganie i edycja strzałki", async ({ page }) => {
  const cards = await newDesk(page);
  await page.click("#newCard");
  await noteText(page, "Cel");
  await page.locator(".picked .port.left").dragTo(cards.first());
  await expect(page.locator(".wire")).toHaveCount(1);
  const wire = page.locator(".hitWire");
  await wire
    .evaluate((el) => {
      const p = el
        .getPointAtLength(el.getTotalLength() / 2)
        .matrixTransform(el.getScreenCTM());
      return { x: p.x, y: p.y };
    })
    .then((p) => page.mouse.click(p.x, p.y));
  await page.selectOption("#wireType", "elbow");
  await page.selectOption("#wireWidth", "5");
  await page.selectOption("#wireEnds", "both");
  await page.click("#wireDash");
  await page.fill("#wireLabel", "TAK");
  await expect(page.locator(".wireText")).toHaveText("TAK");
  await expect(page.locator(".wire")).toHaveAttribute(
    "marker-start",
    /wireHead/,
  );
  await expect(page.locator(".wireHandle")).toHaveCount(2);
  await page.click("#newCard");
  await noteText(page, "Inny");
  await page.click(".wireText");
  await page.locator(".wireHandle").last().dragTo(cards.last());
  await expect(page.locator(".wireText")).toHaveText("TAK");
  await expect(page.locator(".wire")).toHaveAttribute("d", / L/);
});
test("Mapy – format, pozycja, szukanie i blokada", async ({ page }) => {
  const cards = await newDesk(page);
  await page.click("#noteFormat");
  await page.click("#mapStrike");
  await page.click("#mapBold");
  await page.selectOption("#mapSize", "24");
  await expect(cards).toHaveCSS("font-size", "24px");
  await cards.click({ button: "right" });
  await page.locator("#mapMenu").getByText("Zablokuj pozycję").click();
  const before = await cards.boundingBox();
  await mapDrag(page, cards, 100, 100);
  expect(await cards.boundingBox()).toEqual(before);
  await page.fill("#mapFind", "star");
  await expect(page.locator("#mapMatches")).toHaveText("1 / 1");
  await page.click("#lockMap");
  await expect(page.locator("#newCard")).toBeDisabled();
  await page.keyboard.press("Delete");
  await expect(cards).toHaveCount(1);
  await page.click("#hideTools");
  await expect(page.locator("#newCard")).not.toBeVisible();
  await page.click("#showTools");
});
test("Mapy – zaznaczanie obszaru, przesuwanie grupy, Alt i układ", async ({
  page,
}) => {
  const cards = await newDesk(page);
  await page.click(".picked .port.right");
  await noteText(page, "Cel");
  const a = await cards.first().boundingBox();
  await page.mouse.move(a.x - 30, a.y - 25);
  await page.mouse.down();
  await page.mouse.move(a.x + 430, a.y + 141, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".picked")).toHaveCount(2);
  await mapDrag(page, cards.first(), 40, 70);
  expect((await cards.last().boundingBox()).y).toBe(a.y + 70);
  await page.keyboard.down("Alt");
  await mapDrag(page, cards.first(), -90, -155);
  await page.keyboard.up("Alt");
  await expect(cards).toHaveCount(4);
  await expect(page.locator(".wire")).toHaveCount(2);
  await page.click("#mapExtras");
  await page.click("#distributeY");
  const picked = page.locator(".picked");
  expect((await picked.first().boundingBox()).x).toBeCloseTo(
    (await picked.last().boundingBox()).x,
  );
});

test("Mapy – dotyk, przytrzymanie, dwuklik, menu i ochrona", async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 810 },
  });
  await load(page);
  const cards = await newDesk(page);
  const client = await page.context().newCDPSession(page);
  const touch = (type, points) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const position = () => cards.evaluate((el) => [el.style.left, el.style.top]);
  async function slide(wait) {
    const box = await cards.boundingBox(),
      x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await touch("touchStart", [{ x, y }]);
    if (wait) await page.waitForTimeout(500);
    await touch("touchMove", [{ x: x + 23, y: y - 40 }]);
    await touch("touchEnd", []);
  }
  const start = await position();
  await slide(false);
  expect(await position()).toEqual(start);
  await slide(true);
  expect(await position()).not.toEqual(start);
  await cards.tap();
  await cards.tap();
  await expect(page.locator(".mapCard textarea")).toBeVisible();
  await noteText(page, "Telefon");
  const b = await cards.boundingBox();
  await touch("touchStart", [{ x: b.x + 40, y: b.y + 40 }]);
  await page.waitForTimeout(500);
  await touch("touchEnd", []);
  await expect(page.locator("#mapMenu")).toBeVisible();
  await page.locator("#mapMenu").getByText("Zablokuj pozycję").tap();
  await expect(cards).toHaveClass(/fixed/);
  await touch("touchStart", [
    { x: 100, y: 370 },
    { x: 260, y: 370 },
  ]);
  await touch("touchMove", [
    { x: 60, y: 370 },
    { x: 300, y: 370 },
  ]);
  await touch("touchEnd", []);
  await expect(page.locator("#mapScale")).toHaveText("150%");
  await page.close();
});
test("Mapy – siatka, rozmiar, kształty i nawigacja", async ({ page }) => {
  const cards = await newDesk(page);
  await cards.first().click();
  await noteText(page, "Długi tekst ".repeat(18));
  expect((await cards.boundingBox()).height).toBeGreaterThan(124);
  await page.click("#mapExtras");
  await page.click("#mapGrid");
  await page.click("#mapExtras");
  await mapDrag(page, cards, 104, 10);
  expect(await cards.evaluate((el) => parseFloat(el.style.left) % 24)).toBe(0);
  await page.click("#newShape");
  await page.click("[data-shape=diamond]");
  await noteText(page, "Decyzja");
  await page.click("#newText");
  await noteText(page, "Opis");
  await expect(cards).toHaveCount(3);
  await page.keyboard.press("Control+a");
  await page.click("#mapExtras");
  await page.click("#fitSelection");
  await page.keyboard.press("Escape");
  const old = await page.locator("#world").getAttribute("style");
  await page.keyboard.down("Space");
  await mapDrag(page, cards.first(), 40, 35);
  await page.keyboard.up("Space");
  expect(await page.locator("#world").getAttribute("style")).not.toBe(old);
});
