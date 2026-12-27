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
