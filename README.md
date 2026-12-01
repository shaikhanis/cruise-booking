# Thomas Cook Cruises – static cruise booking website

A fully responsive, multi-page **cruise booking website** built with HTML, CSS and jQuery only. It follows the conventions of the existing Thomas Cook front-end project:

- Bootstrap 5.0.2, jQuery 3.7.1 and Owl Carousel 2.3.4, loaded from `assets/library/`
- local Poppins and Playfair Display fonts
- snake_case class names and `:root` colour variables
- one folder per page

**No third-party URLs are used anywhere.** There is no CDN, no web fonts, no remote images and no external API. Every image is generated locally.

---

## 1. How to run

**Recommended: a local web server.** It needs Node.js 18+ and no npm install.

```bash
node tools/serve.js          # → http://localhost:8080/
node tools/serve.js 3000     # custom port
```

`tools/serve.js` is a zero-dependency static server:

- maps folders to `index.html`
- serves `404.html` for unknown paths
- sends security headers (CSP `default-src 'self'`, `nosniff`, `X-Frame-Options`, `Referrer-Policy`)

**Opening as a file also works.** Open `index.html` directly. Cruise data loads with `fetch('assets/data/cruises.json')`; on `file://`, where fetch is blocked, the site automatically injects `assets/data/cruises.js` (a `window.CRUISE_DATA` copy) instead. All links point at `…/index.html`, so navigation works without a server.

**Deploying:** upload the folder as-is to any static host (Apache, Nginx, IIS, S3, Azure Static Web Apps).

- Configure `404.html` as the error document for the site root.
- Exclude `tools/` and `README.md` from the deployment.
- Add absolute `<link rel="canonical">` and `og:url` tags once the production domain is known.

---

## 2. Folder structure

```text
d:\cruise
├── index.html                    1  Cruise landing page (home)
├── search-result/index.html      2  Search results (filters, sort, grid/list, progressive loading)
├── cruise-details/index.html     3  Cruise details (?id=TCC1001 … TCC1024)
├── cabin-passenger/index.html    4  Cabin & passenger details, add-ons
├── payment/index.html            5  Payment (card/UPI/net banking/wallet – mock)
├── booking-confirmation/index.html 6  Confirmation + printable voucher
├── offers/index.html             7  Offers & coupon codes
├── destinations/index.html       8  Destinations & themes (#themes)
├── cruise-lines/index.html       9  Cruise lines & ships (#<line-id>)
├── my-account-b2c/index.html    10  Customer account (#bookings #profile #wishlist)
├── my-account-b2b/index.html    11  Travel-agent dashboard (commission, markup, quotes)
├── login/index.html             12  Login / register (B2C + B2B, OTP mock)
├── about-us/index.html          13  About us
├── contact-us/index.html        14  Contact us (enquiry + call-back forms)
├── blogs/index.html             15  Blog listing
├── blog-detail/index.html       15  Blog article (?id=<blog-id>)
├── faq/index.html               16  FAQ (search + categories)
├── privacy-policy/ terms-of-use/ cookie-policy/ disclaimer/   17  Legal pages
├── 404.html                     18  Not-found page (root level)
├── sitemap/index.html           19  Sitemap – every page and deep link
├── assets/
│   ├── common/global/style.css   ← design tokens + shared components (header, footer, cards, forms…)
│   ├── common/global/custom.js   ← window.TC API: data loader, partials, card, search widget, validation, booking store, pricing
│   ├── common/searchResultPage/  (pre-existing project files – untouched, not used by these pages)
│   ├── page-wise/<page>/style.css + script.js   ← one pair per page (legal/ and account/ are shared)
│   ├── data/cruises.json         ← cruise data (24 cruises, 8 destinations, 6 lines, 10 ships)
│   ├── data/cruises.js           ← same data as window.CRUISE_DATA (file:// fallback)
│   ├── images/<category>/…       ← all generated images (see §6)
│   ├── fonts/                    (existing Poppins + Playfair Display)
│   └── library/                  (existing Bootstrap, jQuery, Owl Carousel, intl-tel-input)
└── tools/                        ← dev-only Node scripts (not deployed)
    ├── seed.js                   destinations / lines / ships definitions shared by generators
    ├── generate-data.js          builds assets/data/cruises.json + cruises.js
    ├── generate-images.js        builds every SVG in assets/images (except common-img & searchResultPage)
    ├── rasterize-og.js           og-image.svg → og-image.png via local headless Chrome
    ├── serve.js                  local static server
    └── qa-shot.js                headless-Chrome QA: screenshots, console errors, overflow, alt text
```

**Page anatomy.** Every page uses the same skeleton:

- `<div id="site-header">`, which `custom.js` replaces with the shared header and mobile menu
- `<main id="main">`
- `<div id="site-footer">`, which becomes the newsletter band and footer. Add `data-newsletter="false"` to hide the band.

`<body data-root="../" data-page="<slug>">` tells the partials how to build relative links and which nav item is active.

**Carousel and loading behavior.** Home-page content carousels, the hero carousel, and similar cruises use the local Owl Carousel 2 library. `tools/build.js` includes Owl's CSS and JavaScript only on pages that initialize it. Carousels do not loop; their accessible previous/next controls are positioned over the slide area. The hero uses Owl's fade transition and accessible play, previous/next, and dot controls, and pauses autoplay at the last slide. Carousels pause autoplay when out of view, hovered, focused, or when reduced motion is preferred. The SRP renders its local skeleton cards before cruise data is ready; selecting either result view opens the filters panel or mobile filter drawer. Cruise details adds a loading transition while data is prepared, floating booking-field labels, and a custom calendar that only enables available sailings. The cabin and passenger page uses the local accessible `TC.Select` listbox for guest choices and country code, floating labels for text fields, and a custom DOB calendar with age-appropriate date limits and ISO-formatted booking values.

**Pass data between pages:**

- **URL query strings** carry search parameters and the `id` on the details pages.
- **`sessionStorage.tcc_booking`** holds the booking in progress: cruise, date, cabin, guests, passengers, add-ons, coupon and hold timer.
- **`sessionStorage.tcc_last_booking`** feeds the confirmation page.
- **`localStorage`** keeps the wishlist (`tcc_wishlist`), booking summaries (`tcc_bookings`), mock login (`tcc_user`: name and role only) and B2B markup (`tcc_b2b_markup`).

---

## 3. Changing the theme

All colours, fonts, spacing, radii and shadows are CSS variables at the top of `assets/common/global/style.css`:

```css
:root {
  --color-primary: #0B1F3A;     /* deep navy  – headings, footer, header strip */
  --color-secondary: #0E5A8A;   /* ocean blue – primary buttons, links */
  --color-accent: #D4A84B;      /* warm gold  – CTAs, highlights */
  --color-accent-text: #8A6416; /* gold used as text on white (WCAG AA) */
  --font-primary: "Poppins", system-ui, …;
  --font-heading: "Playfair Display", Georgia, …;
  --space-1 … --space-8; --radius-*; --shadow-*;
}
```

Change a value once and every page updates. Keep `--color-accent-text` at a 4.5:1 contrast ratio or better against white.

**Contact details and pricing constants** (phone, email, hours, GST rate, port charge, cabin-hold minutes) live in `TC.config` at the top of `assets/common/global/custom.js`. The phone number and email shipped are **placeholders**: replace them before launch.

---

## 4. Adding or editing a cruise

**Option A – generator (recommended):**

1. Edit `tools/seed.js` for new destinations, ports (map x/y on an 800×500 grid), cruise lines or ships.
2. Add a row to the `plan` array in `tools/generate-data.js`, for example:

   ```js
   ['mediterranean', 'azure-odyssey', 'barcelona', 9, 'Spain, France & Italy Discovery', ['family'], ['new']],
   ```

   The fields are destination, ship, departure port, nights, title, themes and tags (`deal` / `bestseller` / `new`).
3. Run `node tools/generate-data.js`. It rewrites both `cruises.json` and `cruises.js`.
4. For a new destination, ship or line, also run `node tools/generate-images.js` to create its artwork.

**Option B – by hand:** copy an object in `assets/data/cruises.json` → `cruises[]`.

- Give it a unique `id` (for example `TCC1025`) and make sure `destinationId`, `lineId`, `shipId` and each `itinerary[].portId` exist.
- Copy the same change into `cruises.js` so file:// browsing stays in sync.

New cruises appear automatically in search, filters, the home page, the sitemap and similar-cruise lists.

---

## 5. Booking flow and mock payment

`Search → Cruise details → Book Now → Cabin & passengers → Payment → Confirmation`

**Pricing:**

- Adult fare = cabin price per person.
- Child fare = 50% of that.
- Port charges = ₹1,200 per guest per night.
- GST = 5% on fare + add-ons − discount.

**Coupon codes:** `EARLY15`, `KIDSFREE`, `LOVEATSEA`, `SAILNOW`, `SUITEUP`, `FIRSTSAIL`. Each has a minimum fare.

**Payment is a front-end mock only.** No gateway is called and no network request is made.

- Test card `4111 1111 1111 1111` with any future expiry succeeds.
- A card number ending `0002` simulates a decline.

**Privacy and PCI safeguards:**

- Card numbers and CVV are never stored; only the brand and last 4 digits are kept.
- Passport numbers are stored masked.
- Email and phone are shown masked.
- Passwords are never stored.

**Demo / QA mode.** Add `?demo=1` to `cabin-passenger`, `payment`, `booking-confirmation`, `my-account-b2c` or `my-account-b2b` to seed sample data.

---

## 6. Generated images (all local, `assets/images/`)

All artwork is original vector illustration created by `tools/generate-images.js`: 90 illustrations plus 295 icon files including colour variants. Every SVG parses as valid XML. Cruise lines, ships and people are **fictional**.

| Folder | Files |
|---|---|
| `hero/` | hero-home, banner-search, banner-offers, banner-destinations, banner-cruise-lines, banner-about, banner-contact, banner-blog, banner-faq, banner-legal, banner-account, login-side, 404-ship (.svg) |
| `ships/` | azure-odyssey, azure-serenade, meridian-majesty, meridian-aurora, lumina-voyager, lumina-radiance, nordic-polaris, coral-explorer, coral-breeze, pearl-empress |
| `destinations/` | caribbean, mediterranean, alaska, norwegian-fjords, southeast-asia, arabian-gulf, australia-new-zealand, indian-coast |
| `maps/` | one stylised region map per destination (same 8 names) |
| `cabins/` | inside, oceanview, balcony, suite |
| `onboard/` | deck, dining, spa, pool, theatre, kids-club |
| `deck-plans/` | deck-05, deck-08, deck-10, deck-12 |
| `cruise-lines/` | azure-horizon, grand-meridian, lumina-seaways, nordic-star, coral-crown, pearl-orient (logos) |
| `offers/` | offer-early-bird, offer-family, offer-honeymoon, offer-last-minute, offer-luxury, offer-expedition |
| `blogs/` | blog-first-cruise, blog-packing, blog-fjords, blog-family, blog-food, blog-asia |
| `avatars/` | avatar-01 … avatar-08 |
| `payments/` | visa, mastercard, amex, rupay, diners, upi, netbanking, wallet, secure-badge |
| `brand/` | logo-cruises-mark.svg, og-image.svg, **og-image.png** (1200×630, for social sharing) |
| `icons/` | 73 line icons (anchor, ship, calendar, users, moon, map-pin, wifi, pool, spa, credit-card, upi, shield…) each in default, `-primary`, `-white` and `-gold` colours, plus star / heart-fill |

The existing `common-img/logo.png` (Thomas Cook logo) and `favicon.png` are reused. The full machine list is in `tools/generated-images.txt`.

---

## 7. QA checklist and results (1 December 2026)

QA was run with `node --experimental-websocket tools/qa-shot.js <outDir> <pages…> 360 768 1024 1440`. It uses local headless Chrome over DevTools and serves the site through `tools/serve.js`.

### Responsive checks – 23 pages × 4 widths = 92 runs, all passed
| Check | 360 | 768 | 1024 | 1440 |
|---|---|---|---|---|
| No horizontal overflow (scrollWidth ≤ viewport) | ✅ | ✅ | ✅ | ✅ |
| No console errors / uncaught exceptions | ✅ | ✅ | ✅ | ✅ |
| No broken images, every `<img>` has `alt` | ✅ | ✅ | ✅ | ✅ |
| Exactly one `<h1>` per page | ✅ | ✅ | ✅ | ✅ |
| Header nav fits on one line (no wrapping) | n/a (hamburger) | n/a | ✅ | ✅ |

**What was tested:**

- **Pages covered:** home, search-result, cruise-details (TCC1005), cabin-passenger, payment, booking-confirmation (the last three in `?demo=1`), offers, destinations, cruise-lines, blogs, blog-detail, about-us, contact-us, login, my-account-b2c, my-account-b2b, faq, privacy-policy, terms-of-use, cookie-policy, disclaimer, sitemap and 404.
- **Empty and error states:** no-results search, invalid cruise/blog id, and checkout with an empty store.
- **Interactions** (scripted in headless Chrome):
  - filter drawer, sort sheet, back/forward through URL state
  - gallery lightbox, cabin selection, Book Now
  - full checkout: validation errors, occupancy limits, coupon, every payment tab, Luhn, expiry and CVV checks, declined card, successful card, hold-expiry modal
  - print voucher (print-media emulation), login/OTP/register, B2C cancel/modify, B2B markup and CSV export

**Touch targets.** All controls are at least 44px except two cases that are acceptable:

- inline text links inside paragraphs and address blocks (exempt under WCAG 2.5.8)
- 20px checkboxes and visually hidden radio inputs whose clickable labels are 44px or larger

**Still to do by hand on real devices:** iOS Safari, Android Chrome, Firefox and Edge, including keyboard-only and screen-reader passes (NVDA / VoiceOver). The code uses only standards-based features: CSS Grid, flex `gap`, `aspect-ratio`, `position: sticky`, custom accessible month and destination pickers, and `Intl.NumberFormat`.

### Lighthouse targets (≥ 90 in every category)
Lighthouse was **not run** in this environment, because the CLI needs a network install. Run Chrome DevTools → Lighthouse on `http://localhost:8080/` for each page (mobile and desktop).

| Category | Target | Built-in support |
|---|---|---|
| Performance | ≥ 90 | SVG imagery (most < 12 KB), lazy-loaded below-fold images with width/height (no CLS), hero `fetchpriority="high"` + preload, `font-display: swap`, only 4 Poppins + 2 Playfair weights loaded, scripts at end of body, JSON data ≈ 15 KB gzipped |
| Accessibility | ≥ 90 | skip link, landmarks, labelled controls, ARIA tabs/accordions/dialogs, focus trap in drawers/menus, visible focus ring, AA contrast tokens, `prefers-reduced-motion` |
| Best Practices | ≥ 90 | no console errors, no third-party requests, CSP-compatible (no inline event handlers), HTTPS-ready |
| SEO | ≥ 90 | unique title + meta description per page, Open Graph/Twitter tags, semantic headings, crawlable links, sitemap page, `noindex` on 404/not-found states |

**Performance actions before launch:**

1. Replace `assets/library/jquery/jquery.js` (about 280 KB, unminified) with `jquery.min.js` (about 87 KB) of the same 3.7.1 version.
2. Enable gzip or brotli and long cache headers on the server.
3. Optionally convert the TTF fonts to WOFF2.

### External-URL verification (`grep -rn "http"`)
| Scope | Result |
|---|---|
| All authored HTML / CSS / JS / JSON (23 pages, `assets/common/global`, `assets/page-wise`, `assets/data`) | **0 matches** |
| Generated SVGs | only `xmlns="http://www.w3.org/2000/svg"`, the XML namespace identifier SVG requires; it is not a network request |
| `assets/library/*` (existing third-party files) | license/source comments only (jQuery 52, Bootstrap 7, Owl 3, intl-tel-input 1); no runtime requests |
| `tools/*` (dev only, not deployed) | `127.0.0.1` / `localhost` URLs for the local server and headless Chrome |
| **Pre-existing** `assets/images/common-img/chevron-right-w.svg`, `log-out.svg`, `user-02.svg` | contain a **VS Code Live Server auto-reload `<script>`** (opens a WebSocket) that was accidentally saved into the files. It is not used by the new pages, and SVGs loaded via `<img>` never execute scripts, but delete the `<!-- Code injected by live-server -->` block before reusing these icons. |

---

## 8. Notes and known limitations

- **Overlay rule (do not break):** never give `<main>` (or any ancestor of a drawer, sheet or calendar) a `transform`, `filter`, `will-change`, or an animation whose fill persists. That makes it a stacking context, and every `position: fixed` overlay inside it renders *under* the body-level backdrop, header and sticky bars. This is what broke the mobile SRP filter drawer. The page fade-in in `02-base.css` is opacity-only with `fill-mode: backwards` for this reason.
- **Popovers:** closed `.tc_popover`s carry `.is_closed` (`display: none`) so they can never widen the page; they come back into layout only while opening or open.
- **Storage minimisation (DPDPA):** after payment, `tcc_last_booking` keeps masked email and phone and no dates of birth. `tcc_bookings` keeps only the lead's initial and surname.

- **Search results:** show six cruises initially, add three per “Load More” click, and collapse to six with “Show Less”. Desktop filters are closed by default; opening them changes the grid to two columns. The page has no pagination.
- **Libraries:**
  - The destination, departure month, duration, port and traveller controls use local custom accessible components; no native date field or select is used in the home search widget.
  - intl-tel-input is present but its flag sprite images (`img/flags.png`) are missing, so phone fields use a local country-code select.
- **Placeholder content:** the legal pages are **template text** and must be reviewed by Legal. Fill in the grievance officer and registered office details.
- **Demo-only features:** login, OTP, payments, bookings and the B2B dashboard are front-end mocks. Connect them to real APIs over HTTPS, with server-side validation and authentication, before production.
- **Headless Chrome on this machine:** opening pages over `file://` in headless Chrome stalls on larger files, which looks like an environment file-filter issue. Use `tools/serve.js` for automated QA. Normal desktop browsers open the files directly.
