"use client";
import type { FulfillmentMethod, OrderStatus, PaymentMethod } from "@prisma/client";
import { ActionButton, useAdmin, useAdminFetch } from "../client";

const usd = (c: number) => `$${(c / 100).toFixed(2)}`;

export function OrderActions({ id, status, method, totalCents, fulfillment }: { id: string; status: OrderStatus; method: PaymentMethod; totalCents: number; fulfillment: FulfillmentMethod }) {
  const post = useAdminFetch();
  const { role } = useAdmin();
  const move = (to: string, extra: object = {}) => () => post(`/api/admin/orders/${id}/status`, { to, ...extra });
  const confirmPayment = async () => {
    const note = window.prompt(`Confirm ${usd(totalCents)} received.\nOptional: paste the Cash App transaction ID or a note:`) ?? undefined;
    return post(`/api/admin/orders/${id}/confirm-payment`, { receivedCents: totalCents, note: note || undefined });
  };
  if (role === "VIEWER") return null;
  return (
    <div className="flex flex-col gap-2">
      {method === "CASHAPP_MANUAL" && status === "AWAITING_MANUAL_PAYMENT" && <ActionButton label="Confirm Payment Received" run={confirmPayment} />}
      {method === "COD" && status === "READY_FOR_PICKUP" && <ActionButton label="Cash collected — complete" run={confirmPayment} />}
      {(status === "PAID" || status === "COD_CONFIRMED") && <ActionButton tone="navy" label="Start packing" run={move("PACKING")} />}
      {status === "PACKING" && fulfillment !== "SHIP" && <ActionButton tone="sage" label="Ready for pickup" run={move("READY_FOR_PICKUP")} />}
      {status === "PACKING" && fulfillment === "SHIP" && (
        <ActionButton tone="sage" label="Mark shipped" run={async () => {
          const tracking = window.prompt("Tracking number:");
          if (!tracking) throw new Error("Tracking number required");
          return move("SHIPPED", { trackingNumber: tracking.trim() })();
        }} />
      )}
      {(status === "SHIPPED" || (status === "READY_FOR_PICKUP" && method !== "COD")) && <ActionButton tone="outline" label="Complete" run={move("COMPLETED")} />}
      {["AWAITING_MANUAL_PAYMENT", "COD_UNVERIFIED", "COD_CONFIRMED", "READY_FOR_PICKUP"].includes(status) && (
        <ActionButton tone="outline" label="Cancel" confirm="Cancel this order and release its stock?" run={move("CANCELLED")} />
      )}
    </div>
  );
}
