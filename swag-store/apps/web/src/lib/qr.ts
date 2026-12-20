import "server-only";
import QRCode from "qrcode";

/**
 * Brand Kit QR rules: Deep Navy (#1E3A5F) modules on Cream (#F9F6F1) or White,
 * error correction M, quiet zone 4 modules, minimum 220px on screen.
 * SVG output = crisp at any print size (flyers, truck decals, jobsite cards).
 */
export const QR_COLORS = { navy: "#1E3A5F", cream: "#F9F6F1", white: "#FFFFFF" } as const;

export async function brandQrSvg(data: string, background: "cream" | "white" = "cream"): Promise<string> {
  return QRCode.toString(data, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 4,
    color: { dark: QR_COLORS.navy, light: QR_COLORS[background] },
  });
}

export async function brandQrPng(data: string, background: "cream" | "white" = "white", width = 1200): Promise<Buffer> {
  return QRCode.toBuffer(data, { type: "png", errorCorrectionLevel: "M", margin: 4, width, color: { dark: QR_COLORS.navy, light: QR_COLORS[background] } });
}
