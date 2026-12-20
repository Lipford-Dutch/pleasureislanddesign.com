import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { HttpError } from "@/lib/http";
import { AdminCsrfProvider, LogoutButton } from "./client";

export const dynamic = "force-dynamic";

/** Every page under /admin/(secure) passes through here: session + MFA required. */
export default async function SecureAdminLayout({ children }: { children: React.ReactNode }) {
  let ctx;
  try {
    ctx = await requireAdmin();
  } catch (e) {
    if (e instanceof HttpError && (e.status === 401 || e.status === 403)) redirect("/admin/login");
    throw e;
  }
  const links = [["/admin/orders", "Orders"], ["/admin/inventory", "Inventory"], ["/admin/coupons", "Promo codes"], ["/admin/qr", "QR codes"]] as const;
  return (
    <AdminCsrfProvider csrf={ctx.csrf} role={ctx.user.role}>
      <div className="container-pid py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b-2 border-gold pb-4">
          <nav aria-label="Admin" className="flex flex-wrap gap-4 font-bold">
            {links.map(([href, label]) => <Link key={href} href={href} className="text-navy hover:text-navy-light">{label}</Link>)}
          </nav>
          <div className="flex items-center gap-3 text-sm text-ink-muted">
            <span>{ctx.user.email} · {ctx.user.role}</span>
            <LogoutButton />
          </div>
        </div>
        {children}
      </div>
    </AdminCsrfProvider>
  );
}
