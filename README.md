# Thomas Cook Cruises – static frontend

A complete cruise booking UI for the Thomas Cook B2B (agent) journey, written as **plain static HTML, CSS and jQuery**.

- Every heading, card, price, form and option is written in the HTML files.
- JavaScript only reacts to the user: menus, modals, sliders, filters, sorting, Load More, form checks.
- There is no API, AJAX, `fetch`, backend, database, `localStorage` or `sessionStorage`.
- There is no build step and no framework. Nothing is minified apart from the vendor libraries.

> Static frontend milestone. API integration starts only after this UI is approved.

---

## 1. Run it

```bash
node tools/serve.js 8080        # http://localhost:8080/   (Node 18+, no npm install)
```

The dev server sends a strict Content-Security-Policy. Its `connect-src 'none'` makes the browser block every fetch/XHR, which proves the pages make no network calls. Opening `index.html` straight from disk also works.

---

## 2. Folder structure

```text
index.html                  Home / cruise search
404.html                    Not-found page (served for unknown URLs)
pages/
  search-results.html       SRP: 24 cruise cards, filters, sort, grid/list, compare, Load More
  cruise-details.html       PDP: sample cruise TCC1004 (gallery, itinerary, ship, cabins, fare)
  tour-details.html         Day-by-day itinerary of the same cruise
  passenger-details.html    Guest, contact and emergency details (2 adults + 1 child)
  payment.html              Card / UPI / net banking, promo code, demo outcome
  confirmation.html         Booking confirmed (demo)
  booking-failed.html       Payment failed (demo) with retry
  destinations.html, destination-details.html, cruise-lines.html, ship-details.html
  about-us.html, contact-us.html, faq.html
  terms-and-conditions.html, privacy-policy.html, cancellation-policy.html
css/
  common.css                Every page: tokens, fonts, header, footer, buttons, forms, cards, modals…
  <page>.css                Styles used only by that page (same name as the page)
js/
  common.js                 Every page: header menus, mobile menu, modals, validation, search bar, sliders…
  <page>.js                 Interactions used only by that page
assets/
  images/                   Photos, icons and logos
  fonts/                    Poppins and Playfair Display
  library/                  jQuery 3.7, Bootstrap 5, Owl Carousel 2.3.4 (vendor, minified as shipped)
tools/
  serve.js                  Local server
  qa/                       Automated checks (see §7)
```

### What each page loads

Each page loads the vendor libraries, then **`common.css` + its own CSS** and **`common.js` + its own JS**, all scripts with `defer`. Site CSS/JS links carry a version stamp (`common.css?v=20261204`) so browsers fetch the new files after a release; change the date on every page when you deploy. A page without page-specific styles or behaviour loads only the common file.

| Page | CSS | JS |
|---|---|---|
| index.html | common + index | common + index |
| search-results | common + search-results | common + search-results |
| cruise-details | common + cruise-details | common + cruise-details |
| tour-details | common + tour-details | common |
| passenger-details | common + passenger-details | common + passenger-details |
| payment | common + payment | common + payment |
| confirmation | common + confirmation | common + confirmation |
| booking-failed | common + booking-failed | common + booking-failed |
| destinations, destination-details, cruise-lines, ship-details, about-us | common + own | common |
| contact-us, faq | common + own | common + own |
| legal pages, 404 | common | common |

Owl Carousel is loaded only on the pages that have sliders (home, search results, cruise details).

---

## 3. Vendor libraries

| Library | Why it is kept |
|---|---|
| jQuery 3.7 | All site scripts are written in simple jQuery. |
| Bootstrap 5 (CSS + bundle) | Grid, modals, tabs (mega menu, footer), collapse, toasts. Modals open from `data-bs-toggle="modal"` in the HTML. |
| Owl Carousel 2.3.4 | Offers, featured cruises, destinations, ships, reviews and similar-cruise sliders. |

---

## 4. HTML conventions

- **Shared blocks are marked with comments** and are identical on every page: `<!-- ===== Header … -->`, `<!-- ===== Main content … -->`, `<!-- ===== Newsletter + footer … -->`, `<!-- ===== Modals … -->`, `<!-- ===== Scripts … -->`. When you change the header or footer, change it on every page (paths in `pages/` start with `../`).
- **The header is the signed-in agent state** (B2B): agent name, session time, masked customer ID (`••••4821`), Change Customer ID, My Onbehalf Bookings, Adhoc Bookings, Log Out. *Log Out* opens the agent login modal. Its OTP steps are UI only: no sign-in happens.
- **Meaningful class names** mark the data: `cruise-card__title`, `cruise-card__price`, `meta-list`, `rating__score`…
- **Search results cards carry their facts as data attributes** on the `<li class="cruise-list-item">`. jQuery filters and sorts on these:

  ```html
  <li class="cruise-list-item" data-cruise-id="TCC1007" data-order="1"
      data-destination="alaska" data-port="seattle" data-line="azure-horizon" data-ship="azure-serenade"
      data-duration="5-7" data-nights="7" data-price="75000" data-rating="4.8" data-reviews="757"
      data-months="2027-05 2027-06" data-sailing="2027-05-15" data-cabins="inside balcony" data-category="bestseller offers">
  ```

- **Form rules are written on the fields** and checked by `TC.validateForm` in `common.js`: `required`, `type="email"`, `data-pattern="regex"`, `min`/`max` (dates), `data-match="#otherField"`, `data-error="message"`. The error text goes into the element named `…-error` in `aria-describedby`.
- **Floating labels:** `<div class="floating-control"><input placeholder=" " …><label class="form-label">…</label></div>`. The label moves up in CSS when the field is focused, filled or autofilled. Dropdowns and dates use `floating-control--raised`.
- **Dropdowns are custom, never a native `<select>`.** Markup: `.tc-select[data-select]` holds an `<input type="hidden">` (the value, with `name`, `required`, `data-error`), a `button.tc-select__trigger` and a `ul[role=listbox]` of `li[role=option][data-value]`. Mouse, keyboard (arrows, Home/End, Enter, Escape) and screen readers are handled in `common.js`. Set a value from code with `TC.setSelectValue("#id", "value")`. The static audit fails if a `<select>` appears.
- **Date fields are a custom calendar, never `type="date"`.** Markup: `.tc-datepicker[data-datepicker]` holds the hidden value (`YYYY-MM-DD`, with `min`/`max`), the trigger button and the calendar panel. The calendar's month and year dropdowns, arrows and Clear button are in the HTML; `common.js` creates only the day buttons for the month on screen. Keyboard: arrows (day/week), Page Up/Down (month), Home/End (week), Enter, Escape.
- **Templates:** the few repeated bits that depend on the user's choices (filter chips, compare tray items) are cloned from `<template>` elements in the page. The compare table fills its cells from the selected cards. All text is set with `.text()`.

---

## 5. Behaviour notes

### Search results

- Two independent states sit on `<section id="srp">`:
  - `data-view-mode="grid|list"` changes only with the grid/list buttons.
  - `data-filter-panel="open|closed"` changes only with the Filter button.
- CSS sets the columns: grid 3 columns with filters closed, 2 with filters open; list is always 1 horizontal card. Filtering, sorting and Load More never change the view.
- 9 cards show at first. Load More shows 9 more of the existing cards. A new filter or sort starts again at 9.
- Filters, category tabs, sort and view are mirrored in the URL (`?destination=alaska&view=list`). Links from the home page and footer use the same parameters.
- On screens under 992px the filter panel is a drawer: focus is held inside, Escape closes it, and the page is scroll-locked.

### Booking journey (static demo)

- Home search → results → cruise details → passenger details → payment → confirmation (or failed).
- Every card opens the same sample cruise details page; `?id=` in the link shows where the real ID will go.
- Choices made on one page are **not** carried to the next. Each page shows its own static sample booking. That is the API integration point.
- Payment never keeps card data. Fields are cleared on submit, nothing goes in the URL, and confirmation/failure pages show only the last 4 digits.

### Loader and modals

- No modal opens on page load.
- The branded loader appears only when a search or booking step is submitted, is hidden again on `pageshow`, and is hidden whenever a modal opens.

### Motion

- CSS transitions, the scroll reveal (`data-reveal`) and the home hero clip-path effect (`index.js`) are all switched off for `prefers-reduced-motion`.

---

## 6. Connecting APIs later

1. Replace the static sample markup with server-rendered or API-rendered markup that uses **the same classes and data attributes**. The jQuery keeps working because it only reads the DOM.
2. Search results: render one `<li class="cruise-list-item" data-…>` per cruise. With server-side search, submit the filter form instead of filtering in the browser.
3. Cruise details: prices are on the cabin cards (`data-price`) and sailings (`data-price-factor`); fare rules are on `#pricing`. The real fare must come from the server.
4. Passenger details and payment: post the forms to your endpoints after `TC.validateForm` passes. Server-side validation is still required. Use a PCI-DSS compliant payment gateway (hosted fields or redirect) rather than posting raw card data.
5. Agent session: the header shows a demo agent. Replace it with the signed-in agent from your SSO/agent portal and enforce session timeout and customer-ID rules on the server.
6. Loosen the dev server's `connect-src 'none'` only for your API origin.

---

## 7. Checks

```bash
node tools/serve.js 8080                                        # keep running
node tools/qa/static-audit.js                                   # files per page, no fetch/storage, links resolve, one ready block per JS file
node --experimental-websocket tools/qa/check-pages.js           # every page at 1920–360px: console errors, network, overflow, images, h1
node --experimental-websocket tools/qa/srp.js                   # search results behaviour (80 checks)
node --experimental-websocket tools/qa/site-ui.js               # header, menus, modals, forms, sliders
node --experimental-websocket tools/qa/booking-journey.js       # home → … → confirmation / failure
```

The browser checks need a local Chrome or Edge (set `CHROME_PATH` if it is not found).

---

## 8. Known limitations

- **Static demo data:** one sample cruise detail page, one sample booking, a fixed agent and customer ID, and fixed "paid on" dates.
- **Assumed links:** links to other Thomas Cook products and agent portal pages use assumed `https://www.thomascook.in/…` paths. Confirm them before launch.
- **Reviews:** confirm with marketing that the "Why Customers Love Thomas Cook" reviews and photos may be used on the cruise site.
- **Assets:** fonts are TTF as supplied (WOFF2 would be smaller); photos have no high-resolution `srcset` versions yet.
- **Browsers:** testing used headless Chrome. Check Safari and Firefox on real devices before release.
- **404 page:** it uses relative paths, so it renders correctly only for unknown URLs at the site root.
