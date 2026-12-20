import { z } from "zod";

/** Every API input is parsed by one of these. Note: NO price fields exist anywhere in client input. */
const zip5 = z.string().trim().regex(/^\d{5}$/, "5-digit ZIP");
const cuid = z.string().regex(/^c[a-z0-9]{20,32}$/, "invalid id");

export const cartLine = z.object({ variantId: cuid, quantity: z.number().int().min(1).max(25) });
export const cartSchema = z.array(cartLine).min(1).max(30)
  .refine((l) => new Set(l.map((x) => x.variantId)).size === l.length, "duplicate variant lines");

export const quoteSchema = z.object({
  items: cartSchema,
  fulfillment: z.enum(["SHIP", "LOCAL_PICKUP", "LOCAL_DELIVERY"]),
  zip: zip5,
  state: z.string().length(2).toUpperCase().optional(),
  couponCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,24}$/).optional(),
});

export const createOrderSchema = quoteSchema.extend({
  paymentMethod: z.enum(["PAYPAL", "VENMO", "CASHAPP", "COD"]),
  contact: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email().max(120),
    phone: z.string().trim().regex(/^\+?1?[ .-]?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}$/).optional(),
  }),
  address: z.object({
    line1: z.string().trim().min(3).max(100),
    line2: z.string().trim().max(100).optional(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().length(2).toUpperCase(),
  }).optional(),
  turnstileToken: z.string().max(2048).optional(),
}).superRefine((o, ctx) => {
  if (o.fulfillment !== "LOCAL_PICKUP" && !o.address) ctx.addIssue({ code: "custom", path: ["address"], message: "address required" });
  if (o.paymentMethod === "COD" && !o.contact.phone) ctx.addIssue({ code: "custom", path: ["contact", "phone"], message: "phone required for cash on delivery" });
});

export const codVerifySchema = z.object({ code: z.string().regex(/^\d{6}$/) });
export const orderTokenParam = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type QuoteInput = z.infer<typeof quoteSchema>;
