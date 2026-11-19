# Storefront commerce: protection, payments, discounts and owner alerts

This document describes the Worker's storefront commerce behaviour added by migrations `0025`, `0026` and `0027`. Apply them before deploying (`npm run cf:d1:migrate:remote`); order creation without a discount code and every pre-existing route keep working if a migration has not been applied yet, but the new endpoints need their tables.

All money is integer cents (minor units). The default currency is KES. Owner-authenticated endpoints accept the shop owner key, a signed-in account session that owns the shop, or the admin key.

## Rate limits and anonymous hold caps

Public write endpoints are throttled per client IP (hashed, never stored raw) with an atomic D1 counter (`rate_limit_counters`). If that table is unavailable the Worker uses a best-effort KV counter, and with no storage it fails open so a storage problem never takes the storefront down. Limits are constants at the top of `worker.js`:

| Endpoint | Limit |
| --- | --- |
| `POST /api/orders` | 20 / 10 min per IP per shop, plus 300 / hour per shop |
| `POST /api/product-holds` | 12 / 10 min per IP per shop |
| `POST /api/payments/paystack/initialize` | 10 / 10 min per IP per shop |
| `POST /api/service-appointments` | 10 / hour per IP per shop |
| `POST /api/discounts/validate` | 30 / 10 min per IP per shop |
| `POST /api/analytics/events` | 120 / 10 min per IP per shop |

A throttled request returns HTTP 429 with `Retry-After`.

Holds are auto-approved for anonymous visitors, so they are also capped: at most 5 items per hold request, at most 3 active holds per IP per shop (counted over the shop's hold duration), and all active holds together cannot exceed 75% of a product's stock. Larger quantities must be ordered.

## Owner alerts

When an order, a booking request or a hold is created the Worker notifies the shop owner, best effort and never blocking or failing the customer request (it runs under `ctx.waitUntil`):

* The event is written to the `owner_notifications` outbox. The Craft app polls `GET /api/store/notifications`.
* If `RESEND_API_KEY` and `EMAIL_FROM` are set, the owner account's recovery email also receives it (at most 20 emails per shop per hour).
* Events contain the order/booking reference, the product or service, totals and the customer's first name only. They never contain email, phone or address.
* The `push_subscriptions` table holds customer newsletter subscribers, so it is deliberately not used for owner alerts.

Orders that were paid but could not be fully deducted from stock create a `attention` event (see below).

## Recording manual payments and robust settlement

`POST /api/store/orders/:order_number/payment` lets the owner record cash, mobile money (M-Pesa) or bank payments. It marks the order paid and deducts stock through the same deduction path as Paystack settlement (`storefront_inventory_deductions`, idempotent per order and SKU). Repeating the call is safe and returns `duplicate: true`.

Settlement of any payment (manual, Paystack webhook or Paystack verify) never loses money: if stock changed since checkout and the stock trigger refuses the deduction, the order is still recorded as paid, lines that can still be deducted are deducted, and the order gets `needs_attention = 1` with `attention_reason = "insufficient_stock:SKU1,SKU2"`. Paystack webhooks therefore no longer fail and retry forever in that situation.

## Stuck states

* A `payment_status = 'initializing'` order whose reservation is older than 10 minutes can be re-initialized.
* A Paystack `setup_in_progress` lock older than 5 minutes is cleared by the next setup attempt.
* A service appointment stuck in `confirming` with `payment_status = 'initializing'` for more than 10 minutes returns to `pending` when the owner next opens or updates it.
* While a catalogue is saved ahead of its theme republish, the shop keeps serving its last published storefront (with the live catalogue data injected) instead of a 503. Retired or unknown themes also fall back to their last published HTML; without one the visitor sees a plain "This website is not available" 404 page.

## Discount codes

Codes live in `discount_codes` (tenant scoped, upper-case). Owner endpoints (`/api/store/discounts`) create, list, update and delete them. Orders accept an optional `discount_code`; the Worker re-prices the order itself and ignores any client-supplied totals or discounts. `percent` discounts round down to whole cents and `fixed` discounts are capped at the item subtotal; shipping is never discounted. `used_count` is incremented atomically when an order is created (so concurrent checkouts cannot exceed `usage_limit`), is not incremented again by idempotent replays, and is given back when the order is cancelled. The order records `discount_cents` and `discount_code`.

## Sessions and owner tokens

Account sign-in mints one owner token per shop. They are recorded in the tenant record (`owner_login_tokens`, with username and session) capped at 20 per shop (oldest dropped first). `POST /api/auth/logout` revokes the owner token minted by that session. A password reset revokes every sign-in token and trims unattributable legacy tokens. The shop's original owner key (`owner_token_hash`) is never revoked by either; rotate it with the admin owner-key recovery route.

## Shop deletion

`DELETE /api/tenants/:id` removes the shop's D1 rows (orders, customers' contact details, holds, newsletter subscribers, inventory, discounts, notifications, analytics, Paystack subaccount record and the account link), its R2 objects (`media/`, `published-sites/`, `business/`, `push/`) and its KV records, and asks Cloudflare to release the custom hostname. A Paystack subaccount row that is still another shop's owner default is retained without the bank name. The tenant record (with the owner keys) is deleted last, so a partly failed delete can be retried. The address is reserved for its previous owner account for 90 days (`tenant-tombstone:<id>` in KV).

## Retention

`scheduled()` runs daily (`triggers.crons` in `wrangler.jsonc`, `17 3 * * *` UTC). It deletes `storefront_event_daily`, `storefront_visits` and `storefront_product_interest` older than 400 days, `owner_notifications` older than 90 days, expired `rate_limit_counters` and expired appointment slots, in bounded batches. Analytics events are only recorded for products that exist in the shop's published catalogue; unknown product ids are ignored.

## Search

Litrus Mixer routes with `#/p/<product id>`. The Worker serves real `/products/<slug>` URLs for Litrus shops, emits Product JSON-LD and canonical tags for them, lists them in `sitemap.xml` and bridges the path to the Litrus route in the browser. Categories and pages are not advertised for Litrus because it has no route for them.
