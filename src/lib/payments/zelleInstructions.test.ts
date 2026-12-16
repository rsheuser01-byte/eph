import { describe, expect, it } from "vitest";
import {
  ZELLE_INSTRUCTIONS,
  ZELLE_PHONE,
  ZELLE_SHIP_NOTE,
  ZELLE_STEPS,
} from "./zelleInstructions";

describe("Zelle copy", () => {
  it("keeps the required phone number and exact instructions sentence", () => {
    expect(ZELLE_PHONE).toBe("502-295-5792");
    expect(ZELLE_INSTRUCTIONS).toBe(
      "Send payment by Zelle to 502-295-5792 and put your order ID in the memo/payment reference. We'll ship once the funds have cleared.",
    );
    expect(ZELLE_INSTRUCTIONS).toContain(ZELLE_PHONE);
    expect(ZELLE_STEPS).toHaveLength(3);
    expect(ZELLE_STEPS[0]).toMatch(/Open your banking app/i);
    expect(ZELLE_STEPS[1]).toContain(ZELLE_PHONE);
    expect(ZELLE_STEPS[2]).toMatch(/order ID/i);
    expect(ZELLE_SHIP_NOTE).toMatch(/funds have cleared/i);
  });
});
