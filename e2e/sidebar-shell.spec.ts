import { expect, type Page, test } from "@playwright/test";

/**
 * The signed-in page frame, opened through /shell-fixture (a fixed admin
 * account, no backend) because this suite has no signed-in session.
 *
 * Source: the sidebar replacement's ask — on a 375px phone the drawer opens,
 * a nav click closes it and the page is not covered; 300px open and 4rem
 * collapsed on a desktop; the page scroller stays inside the frame; nothing
 * of the frame prints with a receipt.
 */

const trigger = (page: Page) =>
  page.getByRole("button", { name: "Toggle Sidebar" });
const scroller = (page: Page) =>
  page.locator("main[data-slot='sidebar-inset'] > div.overflow-auto");

test.describe("phone, 375px", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("the page has the full width, and the drawer opens and closes on a nav click", async ({
    page,
  }) => {
    await page.goto("/shell-fixture");
    const heading = page.getByRole("heading", { name: "Shell fixture" });
    await expect(heading).toBeVisible();

    await expect(page.getByRole("link", { name: "Attendance" })).toHaveCount(0);
    const box = await scroller(page).boundingBox();
    expect(box?.x).toBe(0);
    expect(box?.width).toBe(375);
    // Nothing sits on top of the page: a click at the heading reaches it.
    await heading.click({ trial: true });

    await trigger(page).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole("link", { name: "Attendance" }),
    ).toBeVisible();

    // Hold the navigation open so the drawer is judged on this page: it must
    // close because of the click, not because the page went away.
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/attendance**", async (route) => {
      await held;
      await route.abort();
    });
    await drawer.getByRole("link", { name: "Attendance" }).click();
    await expect(drawer).toBeHidden();
    expect(new URL(page.url()).pathname).toBe("/shell-fixture");
    await heading.click({ trial: true });
    release();
  });
});

test.describe("desktop, 1280px", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the sidebar is 300px open and 4rem collapsed, and the page fills the rest", async ({
    page,
  }) => {
    await page.goto("/shell-fixture");
    const sidebar = page.locator("[data-slot='sidebar-container']");
    await expect(sidebar).toBeVisible();
    await expect
      .poll(async () => (await sidebar.boundingBox())?.width)
      .toBe(300);
    expect((await scroller(page).boundingBox())?.x).toBe(300);

    await trigger(page).click();
    await expect
      .poll(async () => (await sidebar.boundingBox())?.width)
      .toBe(64);
    await expect
      .poll(async () => (await scroller(page).boundingBox())?.x)
      .toBe(64);

    // The collapsed state survives a reload.
    await page.reload();
    await expect(sidebar).toBeVisible();
    expect((await sidebar.boundingBox())?.width).toBe(64);
  });

  test("the page scrolls inside the frame and the save bar stays at its bottom edge", async ({
    page,
  }) => {
    await page.goto("/shell-fixture");
    const box = scroller(page);
    await expect(box).toBeVisible();
    const sizes = await box.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(sizes.scrollHeight).toBeGreaterThan(sizes.clientHeight);
    expect(await page.evaluate(() => document.documentElement.scrollTop)).toBe(
      0,
    );

    const edges = async () => {
      const outer = await box.boundingBox();
      const bar = await page.getByTestId("save-bar").boundingBox();
      if (!outer || !bar) throw new Error("save bar or scroller not laid out");
      return { outer: outer.y + outer.height, bar: bar.y + bar.height };
    };
    // Stuck to the scroller's bottom edge before any scrolling…
    let at = await edges();
    expect(at.bar).toBe(at.outer);
    // …and still there part-way down.
    await box.evaluate((el) => el.scrollTo(0, 400));
    at = await edges();
    expect(at.bar).toBe(at.outer);
  });

  test("a printed receipt carries no sidebar or header", async ({ page }) => {
    await page.goto("/shell-fixture/receipt");
    const receipt = page.getByRole("article", {
      name: "Money Receipt RCP-2026-00042",
    });
    await expect(receipt).toBeVisible();
    await expect(page.getByRole("link", { name: "Attendance" })).toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(receipt).toBeVisible();
    await expect(page.getByRole("link", { name: "Attendance" })).toBeHidden();
    await expect(trigger(page)).toBeHidden();
    await expect(page.getByText("Receipt toolbar")).toBeHidden();
    // No leftover sidebar gutter: the receipt is centred on the sheet.
    const box = await receipt.boundingBox();
    if (!box) throw new Error("receipt not laid out");
    const right = 1280 - (box.x + box.width);
    expect(Math.abs(box.x - right)).toBeLessThanOrEqual(1);
  });
});
