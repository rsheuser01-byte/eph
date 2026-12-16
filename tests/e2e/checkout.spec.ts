import { expect, test } from "@playwright/test";

/**
 * Smoke E2E: browse → cart → checkout → Zelle placement → confirmation.
 */
test.describe("checkout Zelle happy path", () => {
  test("browse, add to cart, place order, and land on Zelle confirmation", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem("eph-age-verified", "true");
      window.sessionStorage.setItem("eph-newsletter-dismissed", "true");
    });

    await page.goto("/products/glp-3");

    await expect(
      page.getByRole("heading", { level: 1, name: "GLP-3 (Retatrutide)", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Add to cart →" }).click();

    await page.goto("/cart");
    await expect(page.getByText(/GLP-3/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Increase quantity" }).click();

    await page.goto("/checkout");
    await expect(
      page.getByRole("heading", { name: /Complete your order/i }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /Pay by Zelle/i })).toBeVisible();
    await expect(page.getByText("502-295-5792").first()).toBeVisible();
    await expect(
      page.getByText(
        "Send payment by Zelle to 502-295-5792 and put your order ID in the memo/payment reference. We'll ship once the funds have cleared.",
      ).first(),
    ).toBeVisible();
    await expect(page.getByText("Open your banking app and choose Zelle.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Continue to secure payment/i })).toHaveCount(0);
    await expect(page.getByPlaceholder("Card number")).toHaveCount(0);

    await page.getByPlaceholder("First name").fill("Ada");
    await page.getByPlaceholder("Last name").fill("Lovelace");
    await page.getByPlaceholder("Email").fill("ada@example.com");
    await page.getByPlaceholder("Address", { exact: true }).fill("1 Lab St");
    await page.getByPlaceholder("City").fill("Louisville");
    await page.getByPlaceholder("State").fill("KY");
    await page.getByPlaceholder("ZIP code").fill("40202");

    await expect(page.getByText("Tax", { exact: true })).toBeVisible();

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Place order/i }).click();

    await page.waitForURL(/\/checkout\/success/, { timeout: 60_000 });
    await expect(
      page.getByRole("heading", { name: /Send payment by Zelle/i }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("502-295-5792").first()).toBeVisible();
    await expect(page.getByText(/Amount due/i)).toBeVisible();
    await expect(page.getByText(/Order ID/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Copy order ID/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Copy Zelle number/i })).toBeVisible();
    await expect(page).toHaveURL(/token=/);
  });
});
