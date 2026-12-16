import { copyFile, mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const LOCAL_DIR = "test-results/zelle-screenshots";
const ARTIFACT_DIR = "/opt/cursor/artifacts";

async function dismissOverlays(page: Page) {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("eph-age-verified", "true");
    window.sessionStorage.setItem("eph-newsletter-dismissed", "true");
  });
}

async function saveShot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await mkdir(LOCAL_DIR, { recursive: true });
  const localPath = `${LOCAL_DIR}/${name}`;
  await page.screenshot({ path: localPath, fullPage: true });
  try {
    await mkdir(ARTIFACT_DIR, { recursive: true });
    await copyFile(localPath, `${ARTIFACT_DIR}/${name}`);
  } catch {
    // GitHub Actions has no /opt/cursor/artifacts mount.
  }
}

async function seedCartAndOpenCheckout(page: Page) {
  await dismissOverlays(page);
  await page.goto("/products/glp-3");
  await page.getByRole("button", { name: "Add to cart →" }).click();
  await page.goto("/checkout");
  await expect(
    page.getByRole("heading", { name: /Complete your order/i }),
  ).toBeVisible();
}

test.describe("Zelle checkout screenshots", () => {
  test("desktop and mobile checkout and confirmation", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await seedCartAndOpenCheckout(page);
    await saveShot(page, "zelle-checkout-desktop.png");

    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Complete your order/i }),
    ).toBeVisible();
    await saveShot(page, "zelle-checkout-mobile.png");

    await page.getByPlaceholder("First name").fill("Ada");
    await page.getByPlaceholder("Last name").fill("Lovelace");
    await page.getByPlaceholder("Email").fill("ada@example.com");
    await page.getByPlaceholder("Address", { exact: true }).fill("1 Lab St");
    await page.getByPlaceholder("City").fill("Louisville");
    await page.getByPlaceholder("State").fill("KY");
    await page.getByPlaceholder("ZIP code").fill("40202");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Place order/i }).click();
    await page.waitForURL(/\/checkout\/success/, { timeout: 60_000 });
    await expect(
      page.getByRole("heading", { name: /Send payment by Zelle/i }),
    ).toBeVisible({ timeout: 30_000 });

    await saveShot(page, "zelle-confirmation-mobile.png");

    await page.setViewportSize({ width: 1280, height: 900 });
    await saveShot(page, "zelle-confirmation-desktop.png");
  });
});
