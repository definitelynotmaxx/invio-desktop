# Desktop Feature Overview & Web UI Parity

Invio Desktop is a native Windows client for self-hosted [Invio](https://invio.dev) instances.
It aims to reach **feature parity with the Invio web UI** for everyday invoicing, customer,
catalogue, and administration work — while adding desktop-only capabilities such as native
printing, local mail settings, and a build-time plugin system.

This article describes what the desktop client offers, what is unique to the desktop, what is
intentionally not supported, and which server features must be available for each area to work.

> New to extending the client? See [Plugins.md](Plugins.md).

---

## Table of contents

1. [Navigation](#navigation)
2. [Dashboard](#dashboard)
3. [Invoices](#invoices)
4. [Quotes](#quotes)
5. [Products](#products)
6. [Templates](#templates)
7. [Customers](#customers)
8. [Finances](#finances)
9. [Users & permissions](#users--permissions)
10. [Account & two-factor authentication](#account--two-factor-authentication)
11. [Settings](#settings)
12. [Printing](#printing)
13. [Desktop-only capabilities](#desktop-only-capabilities)
14. [Intentionally unsupported](#intentionally-unsupported)
15. [Server prerequisites & graceful degradation](#server-prerequisites--graceful-degradation)
16. [Permissions model](#permissions-model)

---

## Navigation

The sidebar is permission-aware: entries appear only when the signed-in user may use them.
When the server does not expose `/users/me` (legacy server), the client treats the user as
unrestricted and shows everything, leaving the server as the final authority.

| Route | Area |
| --- | --- |
| `/` | Dashboard |
| `/invoices` | Invoice list |
| `/invoices/new`, `/invoices/:id`, `/invoices/:id/edit` | Invoice create / detail / edit |
| `/quotes` | Quote list |
| `/quotes/new`, `/quotes/:id`, `/quotes/:id/edit` | Quote create / detail / edit |
| `/customers`, `/customers/:id` | Customer list / detail |
| `/products` | Product catalogue |
| `/templates` | Invoice templates |
| `/finances` | Financial overview |
| `/users`, `/users/new`, `/users/:id` | User management |
| `/account` | Account & 2FA |
| `/settings` | Settings |
| `/print/:id` | Native print view |
| `/plugins/…` | Plugin-provided pages |

---

## Dashboard

- **Year** and **currency** selectors (defaults to the most recent year and the first present
  currency; an "all" option is available). When "all currencies" is selected, amounts render as
  `—` with an explicit per-currency hint, because totals are never mixed across currencies.
- **KPIs:** total billed, outstanding, paid, plus document and status counts (invoices, quotes,
  credit notes, customers).
- **Monthly sales chart:** an inline SVG bar chart of sales by month for the selected
  year/currency.
- **Breakdowns:** sales by country (with flags), by weekday, top customers, and top products.
- **Recent documents:** the latest documents with status badges and direct links.
- Loads the full invoice set (`fetchInvoices(true)`) so analytics are accurate.

## Invoices

- **List** with tabs/filters by status, sort, and full-text search; credit notes are badged;
  totals are signed (credit notes subtract); "paid with" and last-updated are shown.
- **Detail** (`/invoices/:id`) with every document action available for the document's state:
  edit, publish/unpublish, mark paid, void, duplicate, create credit note, convert, download XML
  per profile, and email — plus an embedded **HTML preview** and links to the public page.
- **Form** (`/invoices/new`, `/invoices/:id/edit`) with:
  - next-number preview and manual override,
  - currency, rounding mode, locale, per-line tax, and `pricesIncludeTax`,
  - payment-terms placeholders, discount amount/percentage, and status,
  - plugin-provided form sections.

## Quotes

- **List** and **detail** mirror invoices, with quote-specific state handling.
- **Convert** a quote to an invoice (allowed for `sent`, `expired`, `accepted`; requires
  `invoices:create`).
- **Accept** and **decline** actions (allowed for `sent`/`expired`).
- Quotes cannot be voided; credit notes are never created from quotes.

## Products

- Full CRUD over the product catalogue, including **reactivate** (requires `products:update`)
  and **usage** information (which invoices/products reference an entry).
- Manage **categories**, **units**, and **tax definitions** from the same page
  (`products:*` for categories/units, `tax_definitions:*` for tax definitions).
- Category/unit create/update accept `{ code, name }`; the form's category/unit select uses the
  `code` as its value and displays the `name`.

## Templates

- **Cards** for each template with source/default badges.
- **Preview** a template in a sandboxed iframe (`sandbox=""`, `srcDoc`).
- **Create** a template from inline HTML.
- **Upload a ZIP** template (native file dialog, 5 MB limit).
- **Load a local HTML file** as a new template.
- **Install from manifest** by URL.
- **Update from manifest** when the template is updatable.
- **Set as default** (writes `templateId` through settings).
- **Delete** (built-in templates are protected).
- All actions are permission-gated (`templates:read/create/update/delete/install`).

## Customers

- **List** with search over name, email, contact, and tax id; country column; permission-aware
  create/edit/delete.
- **Detail** (`/customers/:id`) with contact details, per-currency document totals, and links to
  the customer's invoices and quotes grouped by type, plus a plugin sections area.
- **Form dialog** with a country selector, region/state field, and a live postal/city format
  preview that follows the server's `postalCityFormat` setting.
- Creating a customer emits the `onCustomerCreated` plugin event.

## Finances

- Permission-gated on `invoices:read`.
- **Per-currency** selector (defaults to the first present currency).
- KPIs: total billed, **real tax total** (summed from `taxAmount`), net revenue, and current-month
  revenue.
- A list of paid/complete documents with tax per row, status badges, and detail links.

## Users & permissions

- **List** (`/users`, requires `users:read`) with search over username/email/display name and a
  table of role, active, 2FA, and created date; edit/delete actions are gated.
- **Form** (`/users/new`, `/users/:id`) with username, password (required and ≥ 8 chars on
  create; optional on edit), display name, email, admin/active flags, and a **permissions grid**
  built from `GET /users/permissions-schema` (falling back to the current user's
  `availableResources`). Includes select-all/clear-all and disables the grid for admins.
- Self-demotion is prevented with a clear hint; editing yourself refreshes the session.

## Account & two-factor authentication

- **Local account card:** display name (sidebar), theme (light/dark/system), and app language.
- **Server account card:** username, display name, email, role, active state, and permission
  count from `/users/me`.
- **Two-factor authentication (2FA / TOTP):**
  - set up via `POST /users/me/2fa/setup`, showing the otpauth secret as a QR code (rendered
    with `qrcode-generator`) and as copyable text,
  - verify with `POST /users/me/2fa/verify`, then display **recovery codes**,
  - disable with `DELETE /users/me/2fa`.
  - On servers without these endpoints (403/404), the card degrades to a clear "unavailable"
    message instead of erroring.

## Settings

Three tabs:

- **Desktop** — server connection status and reconnect form, local SMTP mail settings, the
  default invoice email message, and disconnect.
- **Server** (requires `settings:update`, or admin) — the full server configuration: company,
  branding (including **logo upload**), localization, payments, GiroCode, tax defaults,
  numbering, XML profiles, security, and **PayPal**. Edits are sent as a **PATCH diff** against
  the loaded baseline; derived keys are never sent. PayPal shows derived status, a **test**
  button (`POST /settings/paypal/test`), and the webhook URL.
- **Plugins** — every discovered plugin with its manifest, permissions, enabled/disabled state,
  blocked reason, and runtime error, plus a toggle and any plugin settings sections.

## Printing

- The `/print/:id` route renders a print view with an HTML preview and a PDF fallback.
- Printing prefers a native path (`print:html`) and falls back to opening the PDF for the OS
  print dialog (`print:pdf` with a PowerShell `Start-Process … -Verb Print` first, then an
  Electron print window). Saving a PDF uses the native save dialog.

---

## Desktop-only capabilities

These have no equivalent in the web UI:

- **Native printing** and **PDF save** through OS dialogs and the Electron print pipeline.
- **Local SMTP settings** for sending test emails and invoice emails from the desktop client,
  with the password encrypted at rest via Electron `safeStorage`.
- **Saved connection** (`baseUrl`, `username`, encrypted password) with one-click reconnect and
  a secure disconnect that wipes stored credentials.
- **Build-time plugin system** (see [Plugins.md](Plugins.md)): custom pages, sidebar entries,
  dashboard widgets, invoice/customer/settings sections, list toolbar/actions, and event hooks.
- **Native file dialogs** for template ZIP/HTML uploads and CSV exports.
- **Offline-tolerant printing** of already-loaded documents.

---

## Intentionally unsupported

- **Installing plugins at runtime.** Plugins are bundled at build time; there is no download or
  `eval`. See the plugin security model.
- **Managing server environment variables / secrets** that the server only exposes via env
  (for example, PayPal credentials configured through environment variables). The client shows
  the derived configuration source but cannot change env-provided values.
- **Webhook payload management** beyond displaying the webhook URL and id.
- **Server-side plugin execution** and any server administration outside the documented API.
- **Mixed-currency totals.** Amounts are always grouped per currency; the UI never adds
  different currencies together.

---

## Server prerequisites & graceful degradation

The desktop client talks to the server's `/api/v1` API. When an optional feature is not
configured or not available, the corresponding UI **degrades gracefully** (disabled, hidden, or
an explanatory message) instead of failing.

| Feature | Requires | If missing |
| --- | --- | --- |
| Permission-aware UI | `GET /users/me` with `availableResources` | Treated as unrestricted; server enforces access. |
| User management | `/users`, `/users/permissions-schema` | Users area shows a permission/availability message. |
| 2FA | `/users/me/2fa/*` | Account 2FA card shows "unavailable". |
| Server settings | `settings:update` permission | Server tab shows a no-permission state. |
| Templates | `/templates` endpoints | Templates page shows empty/graceful states. |
| XML profiles | server XML profile support | Profile downloads/selectors are empty. |
| Products / categories / units / tax definitions | corresponding endpoints | Management controls hide/degrade. |
| PayPal | `paypalInvoiceEnabled` + credentials | Derived status shows "not configured"; test reports the error. |
| Server SMTP | server mail configuration | Emailing reports the server error; local SMTP is a desktop fallback. |

Errors are surfaced with a readable message (via the shared `apiErrorMessage()` helper) and, for
actions, a toast; loading and empty states are shown throughout.

---

## Permissions model

- The client reads the signed-in user's permissions from `GET /users/me`.
- `hasPermission(user, resource, action)` returns `true` when the user is unknown (legacy server
  or not yet loaded) or an administrator; otherwise it checks the permission list.
- UI affordances (buttons, routes, menu items) are **hidden or disabled** when the permission is
  absent, and the server remains the final authority for every request.
- Plugin manifests declare required permissions; a plugin whose permissions the current user
  lacks is blocked at activation time.

---

## See also

- [Plugins & Add-ons](Plugins.md)
- Reference plugin: [`plugins/company-example/`](../../plugins/company-example/)
