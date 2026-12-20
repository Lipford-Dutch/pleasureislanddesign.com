import type { NextRequest } from "next/server";
import { brand } from "@config/brand.config";
import { assertSameOrigin, json, parseJson, route } from "@/lib/http";
import { quoteSchema } from "@/lib/validation";
import { quote } from "@/lib/orders";
import { isServiceZip } from "@/lib/pricing";

export const runtime = "nodejs";

/** POST /api/quote — server-authoritative bag totals + which payment/fulfillment options apply. */
export const POST = route(async (req: NextRequest) => {
  assertSameOrigin(req);
  const input = await parseJson(req, quoteSchema);
  const q = await quote(input);
  const local = isServiceZip(input.zip);
  return json({
    ...q,
    options: {
      localFulfillment: local,
      cod: local && input.fulfillment !== "SHIP" && q.totalCents <= brand.fulfillment.cod.maxOrderCents,
    },
  });
});
