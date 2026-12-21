import "server-only";
import type { PaymentMethod } from "@prisma/client";
import { brand } from "@config/brand.config";
import { env } from "../env";
import { HttpError } from "../http";
import { paypalProvider, venmoProvider } from "./paypal";
import { cashAppAutomatedProvider, cashAppManualProvider } from "./cashapp";
import { codProvider } from "./cod";
import type { PaymentProvider } from "./types";

/** Phase 2: import stripeProvider and add it here. Checkout code does not change. */
const BY_METHOD: Record<PaymentMethod, PaymentProvider> = {
  PAYPAL: paypalProvider,
  VENMO: venmoProvider,
  CASHAPP_AUTOMATED: cashAppAutomatedProvider,
  CASHAPP_MANUAL: cashAppManualProvider,
  COD: codProvider,
};

/** Map the buyer's choice ("CASHAPP") to the concrete provider via the CASHAPP_MODE feature flag. */
export function resolveProvider(choice: "PAYPAL" | "VENMO" | "CASHAPP" | "COD"): PaymentProvider {
  const enabled = brand.payments.enabled;
  if (choice === "CASHAPP") {
    if (!enabled.includes("cashapp") || env().CASHAPP_MODE === "off") throw new HttpError(422, "method_disabled");
    return env().CASHAPP_MODE === "automated" ? cashAppAutomatedProvider : cashAppManualProvider;
  }
  if ((choice === "PAYPAL" || choice === "VENMO") && env().PAYPAL_MODE === "off") throw new HttpError(422, "method_disabled");
  const key = choice.toLowerCase() as "paypal" | "venmo" | "cod";
  if (!enabled.includes(key)) throw new HttpError(422, "method_disabled");
  return BY_METHOD[choice];
}

export const providerFor = (m: PaymentMethod) => BY_METHOD[m];
