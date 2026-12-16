export const ZELLE_PHONE = "502-295-5792";

/** Exact customer-facing sentence required on checkout, confirmation, and email. */
export const ZELLE_INSTRUCTIONS =
  "Send payment by Zelle to 502-295-5792 and put your order ID in the memo/payment reference. We'll ship once the funds have cleared.";

export const ZELLE_STEPS = [
  "Open your banking app and choose Zelle.",
  "Send the order total to 502-295-5792.",
  "Put your order ID in the memo/payment reference.",
] as const;

export const ZELLE_SHIP_NOTE =
  "Orders ship once the funds have cleared.";

export const CHECKOUT_PAYMENT_PROVIDER = "zelle";
