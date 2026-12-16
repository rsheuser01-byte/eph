import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = path.join(process.cwd(), "src");

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, acc);
    } else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      acc.push(full);
    }
  }
  return acc;
}

describe("kit cost isolation", () => {
  it("does not import supplier costs from client UI modules", () => {
    const files = walk(path.join(srcRoot, "components")).concat(
      walk(path.join(srcRoot, "app/cart")),
      walk(path.join(srcRoot, "app/checkout")),
      walk(path.join(srcRoot, "lib/cart")),
    );
    const leaks = files.filter((file) => {
      const source = readFileSync(file, "utf8");
      return (
        source.includes("@/lib/kits/costs") ||
        source.includes("@/lib/kits/pricing") ||
        source.includes("@/lib/kits/settings") ||
        source.includes("@/lib/kits/publicOffers")
      );
    });
    expect(leaks).toEqual([]);
  });
});
