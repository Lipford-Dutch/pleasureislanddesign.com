import type { OrderStatus } from "@prisma/client";

/**
 * Order state machine. The ONLY way an order changes status is transition() in
 * orders.ts, which checks this table and uses compare-and-set on the current status.
 *
 *  DRAFT ─┬─> AWAITING_PAYMENT ────────┐   (PayPal / Venmo / Cash App Pay)
 *         ├─> AWAITING_MANUAL_PAYMENT ─┼─> PAID ──────────┐
 *         └─> COD_UNVERIFIED ──> COD_CONFIRMED ───────────┼─> PACKING ─┬─> READY_FOR_PICKUP ─┬─> COMPLETED
 *                                                         │            └─> SHIPPED ──────────┘
 *  any unpaid ─> CANCELLED      paid/fulfilled ─> REFUNDED
 */
export const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  DRAFT: ["AWAITING_PAYMENT", "AWAITING_MANUAL_PAYMENT", "COD_UNVERIFIED", "CANCELLED"],
  AWAITING_PAYMENT: ["PAID", "CANCELLED"],
  AWAITING_MANUAL_PAYMENT: ["PAID", "CANCELLED"],
  COD_UNVERIFIED: ["COD_CONFIRMED", "CANCELLED"],
  PAID: ["PACKING", "REFUNDED"],
  COD_CONFIRMED: ["PACKING", "CANCELLED"],
  PACKING: ["READY_FOR_PICKUP", "SHIPPED", "REFUNDED", "CANCELLED"],
  READY_FOR_PICKUP: ["COMPLETED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["COMPLETED", "REFUNDED"],
  COMPLETED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export const canTransition = (from: OrderStatus, to: OrderStatus) => TRANSITIONS[from].includes(to);

/** Statuses holding a stock *reservation* (not yet decremented from on-hand). */
export const RESERVED_STATES: readonly OrderStatus[] = ["DRAFT", "AWAITING_PAYMENT", "AWAITING_MANUAL_PAYMENT", "COD_UNVERIFIED"];
/** Statuses where stock has been *committed* (decremented from on-hand). */
export const COMMITTED_STATES: readonly OrderStatus[] = ["PAID", "COD_CONFIRMED", "PACKING", "READY_FOR_PICKUP", "SHIPPED", "COMPLETED"];

/** Inventory effect of a transition: commit reservation, release it, restock, or nothing. */
export function stockEffect(from: OrderStatus, to: OrderStatus): "commit" | "release" | "restock" | "none" {
  const fromReserved = RESERVED_STATES.includes(from);
  if (fromReserved && (to === "PAID" || to === "COD_CONFIRMED")) return "commit";
  if (fromReserved && to === "CANCELLED") return "release";
  // Cancelling a committed but unpaid-in-hand COD order (no-show) puts units back.
  if (COMMITTED_STATES.includes(from) && to === "CANCELLED") return "restock";
  return "none"; // REFUNDED: admin decides whether returned goods are resellable (inventory.adjust)
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  DRAFT: "Draft",
  AWAITING_PAYMENT: "Awaiting payment",
  AWAITING_MANUAL_PAYMENT: "Awaiting Cash App payment",
  COD_UNVERIFIED: "Awaiting verification",
  PAID: "Paid",
  COD_CONFIRMED: "Confirmed — pay on pickup",
  PACKING: "Packing",
  READY_FOR_PICKUP: "Ready for pickup",
  SHIPPED: "Shipped",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};
