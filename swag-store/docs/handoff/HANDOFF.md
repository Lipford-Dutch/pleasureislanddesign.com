# Handoff: swag store

**As of 2026-12-24.** Start here, then [RUNBOOK.md](RUNBOOK.md) to operate it, [../USER_GUIDE.md](../USER_GUIDE.md) for the owner's view and [../../AGENTS.md](../../AGENTS.md) for the rules.
Private access details (server address, key location) are deliberately not in this public repository; ask the owner.

## Goal
A self-hosted, open-source shop for Pleasure Island Design's branded goods that looks like the main site, stays in PCI SAQ-A scope, and can be re-branded from two files.

## Current state
| Item | State |
|---|---|
| Shop | Live at https://shop.pleasureislanddesign.com, shared VPS, TLS auto-renews |
| Payments on | Cash App (manual) and local pickup/COD. PayPal and Venmo are off (`PAYPAL_MODE=off`) |
| Visible products | Long-sleeve polo, Richardson 112 cap, foam trucker cap, koozie. **Prices and stock are placeholders** |
| Drafts | Eight products, hidden, zero stock, AI illustrations |
| Orders | No real orders yet; two test orders, both cancelled |
| Lab pilot | Runs the same code with drafts visible |
| Main-site links to the shop | On this branch, **not live** until it is merged to `main` |

## Blocking real orders (owner input needed)
1. **Admin account.** None exists, so Cash App payments cannot be confirmed.
2. **Turnstile keys.** Test keys are in use; bot protection is effectively off.
3. **SMTP.** No customer or admin email is sent. Local-pickup buyers cannot get their 6-digit code, so **COD cannot complete**.
4. **Cashtag.** `$PleasureIslandDesign` in `brand.config.ts` is a placeholder; money could go to a stranger.
5. **Prices and stock** on the four visible products.
6. **Backups.** Need an `age` key, then re-enable the backup service.

## Next steps, in order
1. Push `feature/swag-store`, open a PR, confirm CI is green, merge with the owner's yes. The merge auto-deploys the main site and turns on its shop links.
2. Clear the blockers above.
3. Photograph samples, swap illustrations, publish drafts one at a time.
4. Then PayPal/Venmo, and Stripe (Phase 2 in `IMPLEMENTATION_PLAN.md`).

## Decisions and why
| Decision | Why |
|---|---|
| New products are hidden drafts with zero stock | The shop is already public; the owner wants real photos first, and nobody should be able to buy what does not exist |
| Publish state is set only on first seed | A re-seed must not undo a Publish or Hide made in admin |
| Illustrations are 3D renders with the real logo file placed on them | AI image generators redraw lettering; the logo must never be altered |
| "Short sleeve" was built as a polo | Matches the long-sleeve line and the blank short-sleeve polo already photographed |
| `short-sleeve-performance-polo` retired | Replaced by separate men's and women's listings |
| Round palm-and-chair badge on phones | The old brush mark did not match the current lockup |
| Focus ring is navy on cream, gold on navy; small labels are navy-light | Gold on cream was 2.5:1 and sage-dark 4.1:1, below WCAG AA |
| Zod 4 plus npm `overrides` | Clears high-severity advisories without a Prisma or Next major upgrade |
| Subdomain, not `/shop` | A path prefix needs a second set of cookie and CSP rules |
| Host nginx on the VPS | Ports 80/443 already serve another site |

## Lessons from this build
- **Test the test.** A smoke check once passed by comparing two empty strings, and a reload guard read `tail`'s exit code instead of `nginx`'s. Make a check fail once before trusting it.
- **Watch shared machines.** Four parallel 2000 px renders exhausted memory on the lab server and slowed other services. The render script is now serial and capped.
- **Look at it in a browser.** All 21 scripted checks passed while the pilot's home page had no styling (an HTTPS-upgrade rule on a plain-HTTP host), and while product pages, including live ones, sent no Content-Security-Policy because a rule for product images also matched them. Both are fixed and now have checks.
- **CI had been red since the shop was merged.** The root CSS linter was reading the shop's Tailwind files, and dependencies had known advisories. Look at CI after a merge, not just before.
- **Say what is public.** The shop went live before its content was final, which is why the draft state exists.

## Known issues
- Nginx and the app both send `X-Content-Type-Options`, `Referrer-Policy` and `X-Frame-Options`; duplicates, harmless.
- The pilot's port 3000 is reachable beyond the lab subnet because Docker bypasses `ufw`.
- One pink koozie photo shows a real misprint in "FURNITURE"; reshoot or withdraw that item.
- Long-sleeve polo photos are real shirts with the logo added digitally, labeled as mockups.
- Two older brand guides elsewhere in the repo contradict Brand Kit Edition 1.

## Prompt to resume with an AI assistant
> Work in `swag-store/` on branch `feature/swag-store`. Read `AGENTS.md` and `docs/handoff/HANDOFF.md`, then check `git status`, CI on `main`, and `/api/healthz` on the live shop. Tell me what has changed since the handoff date and what you suggest next. Do not change DNS, spend money, merge to `main` or publish a product without my yes.
