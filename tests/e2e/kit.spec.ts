import { expect, test } from "@playwright/test";

test.describe("kit purchase option", () => {
  test("selects a kit on mobile, shows no-BOGO copy, and adds it to the cart", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => {
      window.sessionStorage.setItem("eph-age-verified", "true");
      window.sessionStorage.setItem("eph-newsletter-dismissed", "true");
    });

    await page.goto("/products/glp-3");
    await expect(
      page.getByRole("heading", { level: 1, name: "GLP-3 (Retatrutide)", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Kit \(10 vials\)/i }).click();
    await expect(page.getByText(/does not apply to kits/i)).toBeVisible();
    await expect(page.getByText(/per vial/i)).toBeVisible();
    await expect(
      page.getByRole("paragraph").filter({ hasText: "$195.50" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Add to cart →" }).click();

    await page.goto("/cart");
    await expect(page.getByText(/Kit \(10 vials\)/i).first()).toBeVisible();
    await expect(page.getByText("$195.50").first()).toBeVisible();
    await expect(page.getByText(/does not apply to kits/i).first()).toBeVisible();
    await expect(page.getByText("+1 free")).toHaveCount(0);
  });
});
