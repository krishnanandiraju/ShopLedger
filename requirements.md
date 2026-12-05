# ShopLedger Requirements

ShopLedger is an internal point-of-sale, inventory, and Khata ledger for a retail and wholesale kirana shop in Pune. Cashiers create bills, order desk staff review dispatch and cancellations, and accounting staff track credit balances and reconcile invoices. These are workflow roles. The application does not enforce separate permissions for them.

## Functional Requirements

| ID | Area | Requirement |
| --- | --- | --- |
| POS-01 | Catalog | Show product name, SKU, category, unit, HSN, GST rate, price, physical stock, reserved stock, and sellable stock. Support search by name, SKU, or HSN and filtering by category. |
| POS-02 | Cart | Let cashiers select products and quantities, clear the cart, and preview subtotal, coupon discount, taxable amount, GST, and final total before billing. Resolve prices from the server-side catalog. |
| POS-03 | Checkout | Accept walk-in, custom-name, and registered customers. Support cash, UPI, and Khata as payment records. Create completed or pending-dispatch orders and reject empty carts, unknown products, invalid coupons, or insufficient stock. |
| PRICE-01 | Coupons | Normalize codes by trimming and uppercasing. Support active flat and percentage discounts, minimum subtotals, and percentage caps. Discounts cannot exceed the subtotal. |
| PRICE-02 | GST | Calculate the coupon on the pre-tax subtotal, allocate the discount proportionally across lines, and apply GST to discounted line amounts. Use a configured HSN rate or the 18% fallback when no rate resolves. Support explicit item rates where supplied to the pricing layer. Round currency to two decimals and split aggregate GST into CGST and SGST for the configured intra-state workflow. |
| INV-01 | Inventory | Calculate sellable stock as physical stock minus reserved units, floored at zero. Deduct sold quantity when an order is created, including pending orders. Show stock availability, low-stock and out-of-stock counts, and inventory valuation at catalog prices. |
| ORD-01 | Order register | List orders newest first and filter by status, date range, or a search matching order ID, customer name, or coupon code. Allow lookup by order ID. |
| ORD-02 | Cancellation | Record the date and reason for cancellation, restore the physical stock consumed by the order, and reverse the Khata debit where applicable. Reject unknown or already-cancelled orders. |
| KH-01 | Customer credit | Require a registered account for Khata checkout and reject a sale that exceeds the account's configured credit limit. Calculate outstanding balance as opening balance plus billed amount minus settlements. |
| KH-02 | Settlements | Record positive payments against a customer account with amount, date, payment mode, and a note. Support UPI, cash, and bank transfer in the UI. Show updated customer balances and up to 25 recent settlements. |
| ACC-01 | Invoices | Provide printable HTML invoices with shop and customer details, order status, line items, HSN, GST, discounts, and totals. Flag a difference of at least one paisa between invoice and ledger totals. |
| ACC-02 | Reconciliation | Compare stored ledger totals and tax with invoice calculations for non-cancelled orders. Show per-order figures, mismatch count, and the sum of absolute total differences for mismatched orders. |
| REP-01 | Dashboard | Show order counts by status, revenue, GST, discounts, Khata receivables, stock summary, and reconciliation totals. Revenue, GST, and discount aggregates include pending orders and exclude cancelled orders. |
| AUD-01 | Activity and export | Record order creation, cancellation, and Khata settlements. Retain up to 100 audit entries and show up to 12 on the dashboard. Provide an administrator-only JSON data export. |

## Runtime and Interfaces

- Run `npm install` and `npm start`. Node.js serves the browser UI at `/` through Express. The default port is 3000 and can be overridden with `PORT`.
- The frontend is static HTML, CSS, and JavaScript. The server reads and rewrites `data/db.json` synchronously. It stores products, orders, customers, settlements, audit entries, and ID counters. The JSON file must be present, readable, and writable for billing and settlement workflows.
- The main API endpoints are `GET /api/products`, `GET /api/coupons`, `POST /api/pricing/preview`, `GET|POST /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`, `GET /api/customers`, `POST /api/customers/:id/settle`, `GET /api/reports/dashboard`, `GET /api/reports/gst-reconciliation`, and `GET /api/admin/export`. Printable invoices use `GET /orders/:id/invoice`.
- Currency is INR. Order and settlement dates use `DD/MM/YYYY`. Date filters accept browser date values in `YYYY-MM-DD`.
- No workflows are implemented for product or customer maintenance, stock receiving, reservation creation, completing a pending dispatch, processing payments through a gateway, or generating server-side PDFs.

## Implementation Gaps

| Requirement | Current behavior observed in code |
| --- | --- |
| INV-01 | Checkout rejects a quantity equal to available sellable stock. It checks duplicate product lines separately, so their combined quantity can oversell stock. Confirm the intended stock buffer and validate the combined quantity per product. |
| ORD-02 | Cancellation looks for `productId` and reduces reserved units, while checkout saves `id` and deducts physical stock. Cancelling a newly created order does not restore the stock deducted by checkout. |
| ORD-01 | The register sorts and compares day-first date strings lexically. Date ranges and ordering can be wrong across month or year boundaries. |
| POS-02, POS-03 | The preview accepts fractional quantities and skips unknown products, while checkout parses quantities as integers, substitutes 1 for invalid or nonpositive values, and rejects unknown products. The API does not enforce the UI's payment mode or status options. |
| KH-02 | Settlement amounts are added before numeric conversion, so numeric strings can corrupt totals and nonnumeric strings can pass the positivity check. The code does not define an overpayment policy. |
| PRICE-02, ACC-01 | Checkout uses HSN-based tax after discount. Invoices use their own calculation, which can fall back to 18% and apply percentage coupons after tax without checkout caps. Reconciliation exposes discrepancies. The desired source of truth for historical invoices needs confirmation. |
| AUD-01 | Export uses a hardcoded key passed in the query string. Other routes have no application-level authentication or access controls. |

Run `npm test` for the API regression suite. See `userflows.md` for test coverage and known gaps.

## Change Log

Append a row for each requested change or enhancement. Use the ticket ID and link to its PR when available.

| Date | Ticket | Change | Requirement IDs | PR |
| --- | --- | --- | --- | --- |
| 2026-12-05 | Support workflow setup | Added ticket triage, root-cause tracking, regression verification, and one PR per ticket to the agent playbook. | Support process | |
