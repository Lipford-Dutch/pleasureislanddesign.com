import type { Order, OrderStatus, PaymentMethod } from "@prisma/client";
import type { Fulfillment } from "../pricing";

/**
 * PaymentProvider — every payment method implements this; checkout and webhook
 * routes only ever talk to the interface. Phase 2 Stripe / Apple Pay / Google Pay
 * add a file in this folder plus one line in registry.ts. No checkout refactor.
 */
export interface EligibilityContext { zip: string; fulfillment: Fulfillment; totalCents: number; email: string }

export type InitiateResult =
  | { kind: "paypal_order"; paypalOrderId: string }                     // client: session.start(createOrderPromise)
  | { kind: "redirect"; url: string }                                   // hosted page (Cash App Pay via Square)
  | { kind: "manual_instructions"; cashtag: string; reference: string; amountCents: number; payUrl: string; expiresAt: string }
  | { kind: "verification_required"; channel: "email" | "sms"; expiresAt: string };

export type CaptureResult =
  | { ok: true; providerRef: string; amountCents: number; pending?: false }
  | { ok: true; pending: true; providerRef: string }
  | { ok: false; reason: string };

export interface VerifiedWebhook {
  eventId: string;
  type: string;
  /** Normalized intent derived from the provider event. */
  action:
    | { kind: "paid"; orderLookup: OrderLookup; providerRef: string; amountCents: number; currency: string }
    | { kind: "failed"; orderLookup: OrderLookup; providerRef: string }
    | { kind: "refunded"; orderLookup: OrderLookup; providerRef: string; amountCents: number }
    | { kind: "ignore" };
}
export type OrderLookup = { by: "id"; value: string } | { by: "reference"; value: string } | { by: "providerRef"; value: string };

export interface PaymentProvider {
  readonly id: "paypal" | "venmo" | "cashapp_automated" | "cashapp_manual" | "cod" | (string & {});
  readonly method: PaymentMethod;
  /** First non-draft state for orders using this method. */
  readonly initialStatus: Extract<OrderStatus, "AWAITING_PAYMENT" | "AWAITING_MANUAL_PAYMENT" | "COD_UNVERIFIED">;
  /** Server-side gate (ZIP fence, max order value, feature flag). UI hides ineligible options but this is authoritative. */
  eligible(ctx: EligibilityContext): { ok: true } | { ok: false; reason: string };
  initiate(order: Order): Promise<InitiateResult>;
  capture?(order: Order, providerRef: string): Promise<CaptureResult>;
  /** Verify signature + freshness from RAW body; must throw/return null on any doubt. */
  verifyWebhook?(rawBody: string, headers: Headers): Promise<VerifiedWebhook | null>;
  refund?(order: Order, amountCents: number, note: string): Promise<{ ok: boolean; providerRef?: string; reason?: string }>;
}
