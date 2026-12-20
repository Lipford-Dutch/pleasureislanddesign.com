import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { brand } from "@config/brand.config";
import { env } from "../env";
import { logger } from "../logger";
import { formatUsd } from "../pricing";

/** Adapter: SMTP works for self-hosted Postfix, Resend (smtp.resend.com) and Postmark alike. */
let transport: Transporter | null = null;
function tx(): Transporter | null {
  if (!env().SMTP_URL) return null;
  transport ??= nodemailer.createTransport(env().SMTP_URL!);
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Table-based, inline-styled HTML — the only reliable layout across mail clients. Brand Kit: Georgia headings, Arial body. */
function layout(title: string, bodyHtml: string): string {
  const c = brand.contact;
  return `<!doctype html><html><body style="margin:0;background:#F9F6F1;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F9F6F1;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1E3A5F;padding:20px 28px;"><img src="${brand.store.shopUrl}/brand/pid-logo-v2-header.png" width="240" alt="Pleasure Island Design" style="display:block;border:0;"></td></tr>
<tr><td style="height:3px;background:#C4973B;"></td></tr>
<tr><td style="padding:28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.45;color:#1C1C1E;">
<h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:700;color:#1E3A5F;font-size:26px;margin:0 0 16px;">${esc(title)}</h1>
${bodyHtml}
</td></tr>
<tr><td style="background:#0F1E30;padding:20px 28px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#F9F6F1;">
${esc(brand.store.legalName)} · ${esc(c.serviceArea)}<br>
pleasureislanddesign.com · ${esc(c.phone)} · ${esc(c.email)}<br>
<a href="${brand.crossLink.href}" style="color:#D4A94E;">${esc(brand.crossLink.label)}</a>
</td></tr></table></td></tr></table></body></html>`;
}

async function send(to: string, subject: string, html: string, text: string, tag: string) {
  const t = tx();
  if (!t) { logger.warn("email_not_configured", { tag }); return; }
  try {
    await t.sendMail({ from: env().MAIL_FROM, to, subject, html, text });
    logger.info("email_sent", { tag });
  } catch (e) {
    logger.error("email_failed", { tag, err: e }); // never block checkout on mail
  }
}

type OrderLike = { reference: string; email: string; name: string; totalCents: number; accessToken: string };
const statusUrl = (o: OrderLike) => `${env().APP_URL}/orders/${o.accessToken}`;
const btn = (href: string, label: string) =>
  `<p style="margin:24px 0;"><a href="${href}" style="background:#C4973B;color:#0F1E30;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:4px;display:inline-block;">${esc(label)}</a></p>`;

export const mail = {
  orderConfirmed: (o: OrderLike) => send(o.email, `Your order ${o.reference} is confirmed`,
    layout("Thank you — your order is confirmed", `<p>Hi ${esc(o.name)},</p><p>We've received payment of <strong>${formatUsd(o.totalCents)}</strong> for order <strong>${esc(o.reference)}</strong>. We'll let you know as soon as it's packed.</p>${btn(statusUrl(o), "View your order")}`),
    `Thank you — order ${o.reference} is confirmed (${formatUsd(o.totalCents)}).\nTrack it: ${statusUrl(o)}`, "order_confirmed"),

  cashAppInstructions: (o: OrderLike, cashtag: string, expires: Date) => send(o.email, `Complete your Cash App payment for ${o.reference}`,
    layout("Almost there — send your Cash App payment", `<p>Send <strong>${formatUsd(o.totalCents)}</strong> to <strong>${esc(cashtag)}</strong> and type <strong>${esc(o.reference)}</strong> in the “For” note so we can match it.</p><p>We're holding your items until ${esc(expires.toLocaleString("en-US", { timeZone: brand.store.timezone }))}.</p>${btn(statusUrl(o), "Show my payment QR code")}`),
    `Send ${formatUsd(o.totalCents)} to ${cashtag} with "${o.reference}" in the note.\nHeld until ${expires.toISOString()}.\nQR code: ${statusUrl(o)}`, "cashapp_instructions"),

  codCode: (o: OrderLike, code: string) => send(o.email, `${code} is your Pleasure Island Design verification code`,
    layout("Confirm your local order", `<p>Enter this code to confirm order <strong>${esc(o.reference)}</strong>:</p><p style="font-family:Georgia,serif;font-size:34px;letter-spacing:.3em;color:#1E3A5F;margin:16px 0;">${code}</p><p style="color:#5A5A6E;">It expires in ${brand.fulfillment.cod.verificationTtlMinutes} minutes. If you didn't place this order, you can ignore this email.</p>`),
    `Your verification code for ${o.reference} is ${code}. It expires in ${brand.fulfillment.cod.verificationTtlMinutes} minutes.`, "cod_code"),

  readyForPickup: (o: OrderLike) => send(o.email, `Order ${o.reference} is ready for pickup`,
    layout("Your order is ready", `<p>${esc(brand.fulfillment.localPickup.instructions)}</p>${btn(statusUrl(o), "View pickup details")}`),
    `Order ${o.reference} is ready. ${brand.fulfillment.localPickup.instructions}\n${statusUrl(o)}`, "ready_for_pickup"),

  shipped: (o: OrderLike, tracking: string) => send(o.email, `Order ${o.reference} has shipped`,
    layout("On its way", `<p>Your order shipped. Tracking number: <strong>${esc(tracking)}</strong></p>${btn(statusUrl(o), "Track your order")}`),
    `Order ${o.reference} shipped. Tracking: ${tracking}\n${statusUrl(o)}`, "shipped"),

  adminNewOrder: (o: OrderLike & { paymentMethod: string }) => env().ADMIN_NOTIFY_EMAIL
    ? send(env().ADMIN_NOTIFY_EMAIL!, `New ${o.paymentMethod} order ${o.reference}`, layout(`New order ${o.reference}`, `<p>${formatUsd(o.totalCents)} via ${esc(o.paymentMethod)}.</p>${btn(`${env().APP_URL}/admin/orders`, "Open order queue")}`), `New order ${o.reference}`, "admin_new_order")
    : Promise.resolve(),
};
