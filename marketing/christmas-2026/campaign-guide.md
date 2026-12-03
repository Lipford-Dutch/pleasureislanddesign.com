# PID Christmas 2026 Campaign: "Traditional Fancy" (DRAFTS: nothing posted, scheduled or sent)

Built 2026-12-02 (ET) on the box. All text, the logo, and the QR codes were composited in code (HTML/CSS rendered with headless Chrome), so the wording is exact and every QR code is real and scannable.

**Offer (shown on every piece):** 10% Off Any Project Over $2,500 (up to $500 off)
**Fine print (exact, on every piece):** "10% off projects over $2,500, capped at $500. Expires Jan 15, 2027. Cannot be combined with other offers."

**Messaging scope:** cabinet refinishing and dedicated spray-booth craftsmanship only. There is no mention of cabinet repair, drawer upgrades or cabinet refacing (these are discontinued per PR #15), and nothing about wallpapering or powder coating.
**Claims used:** only facts from the live site: "dedicated spray booth", "Free consultations · No obligation", "(910) 444-1230", "Wilmington & Coastal NC", and the Wrightsville Beach and Carolina Beach location pages. There are no quotes, ratings or invented stats. The private mailing address is not used anywhere.
**People:** none appear in any concept.

## Files
| File | What |
|---|---|
| `pid-logo-xmas.png` | Christmas PID logo, 2304x750 transparent PNG. It is the real PID v2 logo, untouched, plus a vector holly sprig on the roundel, gold sparkles and a "Season's Greetings" gold rule. It is light-on-dark, so use it on dark grounds. |
| `concept-1-emerald-champagne-elegance.png` | 1080x1350, AI background (labeled) |
| `concept-2-candlelit-hearth-heirloom.png` | 1080x1350, AI background (labeled) |
| `concept-3-crimson-gold-invitation.png` | 1080x1350, AI background (labeled) |
| `concept-4-coastal-winter-luxury.png` | 1080x1350, AI background (labeled) |
| `concept-5-gift-certificate-real-project.png` | 1080x1350, real PID photo (fb-undated-07, PID's own watermark kept). No AI imagery. |
| `qr/qr-concept1..5.png` | Stand-alone QR codes, 848x848, ECC level M, 4-module quiet zone |
| `qr/urls.json` | The exact URL encoded in each QR code |
| `build/` | Source: `make_logo.py`, `make_qr.py`, `make_concepts.py`, HTML and backgrounds. Re-run these to edit any text. |

## The 5 concepts

### 1. Emerald & Champagne Gold Elegance
- **Angle:** A candlelit emerald kitchen with a gold-ribboned garland, framed in a double gold rule. It feels like a luxury holiday catalog.
- **On the graphic:** "The Holiday Collection: Give Your Kitchen *the Gift of Elegance*"
- **Best channel:** Facebook feed post (4:5). Also works as an email hero.
- **Caption:** "Give your kitchen the gift of elegance this season. ✨ Through January 15, 2027, Pleasure Island Design is offering 10% off any project over $2,500 (up to $500 off). Free consultations, no obligation. Scan the code or visit pleasureislanddesign.com to claim. Wilmington & Coastal NC. *Offer can't be combined with other offers. Background image is AI-generated.*"
- **CTA:** Scan to Claim / Book a free consultation

### 2. Candlelit Hearth & Ivory Serif ("Host Next Year in a Kitchen You Love")
- **Angle:** A warm hearth and an ivory heirloom kitchen. This is the emotional "next holiday" pitch: book now, host next year.
- **On the graphic:** "*Host next year* in a Kitchen You Love". "Heirloom-quality cabinet refinishing, doors finished in our dedicated spray booth."
- **Best channel:** Facebook feed post or boosted post, plus the email newsletter.
- **Caption:** "Already dreaming about next year's holiday table? Host it in a kitchen you love. 🕯️ Our doors are finished in our dedicated spray booth for a smooth, heirloom-quality look. Holiday offer: 10% off any project over $2,500 (up to $500 off) through Jan 15, 2027. Scan for a free quote or visit pleasureislanddesign.com. *Can't be combined with other offers. Background image is AI-generated.*"
- **CTA:** Scan for Quote

### 3. Crimson Ribbon & Gold-Foil Invitation ("A Holiday Gift for Your Home")
- **Angle:** A formal ivory invitation card with a crimson velvet ribbon, gold stars and holly. It reads like an engraved holiday invitation.
- **On the graphic:** "Pleasure Island Design cordially invites you to unwrap *A Holiday Gift* for Your Home". R.S.V.P. pleasureislanddesign.com.
- **Best channel:** Direct mail postcard or printed invitation (print at 4x5 in. or 8x10 in., 300 dpi upscale). It also works as a Facebook post.
- **Caption:** "You're cordially invited to unwrap a holiday gift for your home. 🎁 Enjoy 10% off any project over $2,500 (savings up to $500) through January 15, 2027. Scan to claim or visit pleasureislanddesign.com. *Can't be combined with other offers. Background image is AI-generated.*"
- **CTA:** Scan to Claim / R.S.V.P.

### 4. Coastal Winter Luxury
- **Angle:** White uppers and navy lowers with brass, a frosted-pine garland and a marsh view at dusk. This is the local, refined Wilmington coastal Christmas.
- **On the graphic:** "Wilmington & Coastal NC: A Coastal Christmas, *Refined*". "From Wrightsville Beach to Carolina Beach, a fresh finish for the season."
- **Best channel:** Printed flyer or door hanger, community boards, and Facebook (local targeting).
- **Caption:** "A coastal Christmas, refined. 🌊🎄 From Wrightsville Beach to Carolina Beach, give your cabinets a fresh finish for the season. 10% off any project over $2,500 (up to $500 off) through Jan 15, 2027. Scan for a free quote or visit pleasureislanddesign.com. *Can't be combined with other offers. Background image is AI-generated.*"
- **CTA:** Scan for Quote

### 5. Holiday Gift Certificate (Real PID Craftsmanship)
- **Angle:** A classic luxury gift-voucher layout on evergreen damask, with a real finished PID kitchen photo labeled "Real PID finished project". It has "Presented to / From / Valid through" lines, so it can be handed out or gifted.
- **On the graphic:** "Holiday 2026 *Gift Certificate*", "A beautiful finish for the home you gather in, from our spray booth to your kitchen." and "Certificate of Savings: 10% Off Any Project Over $2,500".
- **Best channel:** A printed handout (leave-behind at consultations and local businesses), an email attachment, or a Facebook post ("give it to someone who'd love a new kitchen").
- **Caption:** "Our holiday gift certificate is here. 🎄 Keep it or share it with someone who'd love a refreshed kitchen: 10% off any project over $2,500 (up to $500 off), valid through January 15, 2027. Real PID work pictured. Scan to claim or visit pleasureislanddesign.com. *Can't be combined with other offers.*"
- **CTA:** Scan to Claim

## QR tracking URLs (each verified by decoding the final PNG)
All codes land on the home page's `#contact` section (the free consultation/estimate form). The site's real anchor is `id="contact"`. There is no `/contact` page (it returns 404). The URLs use the `www` host on purpose: the bare domain 301-redirects and drops the `#contact` anchor.

| Concept | utm_medium | utm_content | Exact URL |
|---|---|---|---|
| 1 Emerald | social | c1_emerald | https://www.pleasureislanddesign.com/?utm_source=qr&utm_medium=social&utm_campaign=xmas26&utm_content=c1_emerald#contact |
| 2 Hearth | social | c2_hearth | https://www.pleasureislanddesign.com/?utm_source=qr&utm_medium=social&utm_campaign=xmas26&utm_content=c2_hearth#contact |
| 3 Invitation | mail | c3_invite | https://www.pleasureislanddesign.com/?utm_source=qr&utm_medium=mail&utm_campaign=xmas26&utm_content=c3_invite#contact |
| 4 Coastal | flyer | c4_coastal | https://www.pleasureislanddesign.com/?utm_source=qr&utm_medium=flyer&utm_campaign=xmas26&utm_content=c4_coastal#contact |
| 5 Gift cert | print | c5_giftcert | https://www.pleasureislanddesign.com/?utm_source=qr&utm_medium=print&utm_campaign=xmas26&utm_content=c5_giftcert#contact |

Common to all: `utm_source=qr`, `utm_campaign=xmas26`.

**Verification:** Each final PNG was decoded with ZXing-cpp on the full 1080x1350 image and again at 50% scale, and with OpenCV on the QR region. All 5 returned their exact URL. Each code is version 7, ECC level M, and about 176 px on the 1080 canvas. When printing, keep each code at least 0.8 in. (2 cm) wide.

**For social posts:** a QR code on a phone screen is hard to scan from that same phone. In the post caption, also include a clickable link that uses the same URL but with `utm_source=facebook` (for example `...?utm_source=facebook&utm_medium=social&utm_campaign=xmas26&utm_content=c1_emerald#contact`), so clicks and scans show up separately.

## How to track usage
1. **GA4 (already on the site: measurement ID G-X0PJB95RBE, plus GTM-W2TMT5K8 and Microsoft Clarity).** Go to Reports → Acquisition → Traffic acquisition and filter Session campaign = `xmas26`. Add the secondary dimensions Session source/medium and **Session manual ad content** to see each concept (c1 to c5). In Explore, build a free-form report with Campaign × Manual ad content × Sessions/Key events.
2. **Conversions:** mark the contact-form submit (`generate_lead`, or the form's existing event) as a key event in GA4. Then each concept shows leads as well as visits.
3. **Clarity:** filter by URL containing `utm_campaign=xmas26` to watch session recordings from scanners.
4. **Server logs / cPanel Awstats:** grep the access logs for `utm_campaign=xmas26` as a backup count.
5. **Redemption check:** ask "Did you scan a holiday card?" on the form or the call, and log the concept. The offer can't be combined, so note this on the quote.
6. **Optional shortener:** a Bitly or similar link pointed at each URL adds a scan counter. Keep the QR codes pointing straight at the site, though, so they never break if the shortener account lapses.

## Before launch (needs Will)
- Choose which concepts to run. Nothing has been posted, printed, scheduled or sent.
- The /specials/ page doesn't list this Christmas offer yet. Consider adding it, using the same terms, in PR #15 (branch `wlipford/remove-discontinued-services`). Do not merge or deploy without Will.
- The AI-generated backgrounds (concepts 1–4) are labeled on the graphic. Keep the label, and the caption note, when posting.
