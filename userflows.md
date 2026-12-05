# ShopLedger User Flows

Roles describe responsibilities in the shared workspace. ShopLedger has no login, enforced role boundaries, or customer portal. The administrator export is protected by a shared key. UPI and bank transfer are recorded payment modes.

Each row defines a use case. The happy path covers the normal completion, the positive test covers a valid variation or boundary, and the negative test covers rejection, an empty result, or excluded data. The suite uses an isolated ledger and exercises the server endpoints behind the UI.

| ID | Role | Use case | Happy path | Positive test | Negative test |
| --- | --- | --- | --- | --- | --- |
| UF-1 | Cashier | Find products | Search for Rice and see available stock | Combine category and HSN filters | Unmatched search returns no products |
| UF-2 | Cashier | Build and preview a cart | Preview two units with HSN GST | Clear cart and preview zero | Invalid coupon is flagged and excluded from totals |
| UF-3 | Cashier | Find and apply coupons | List active offers | Normalize a lowercase flat coupon and apply it at its minimum | Reject an inactive coupon |
| UF-4 | Cashier | Create a sale | Bill a walk-in cash customer and deduct stock | Create a named pending UPI order | Reject empty, unknown-product, invalid-coupon and insufficient-stock orders without writing |
| UF-5 | Cashier | Bill to Khata | Charge a registered account and update the balance | Accept a sale that reaches the credit limit exactly | Reject missing or unknown accounts and an exceeded limit |
| UF-6 | Order desk | Find and inspect orders | Retrieve an order by ID | Combine status, customer and same-day date filters | Unknown ID returns 404 and unmatched filter returns empty |
| UF-7 | Order desk | Cancel an order | Cancel and record a reason | Reverse a Khata debit | Reject repeat and unknown cancellation |
| UF-8 | Khata clerk | Review accounts and receipts | List customer balances | See a newly recorded receipt first | Unknown accounts do not appear in the list |
| UF-9 | Khata clerk | Record settlement | Record a numeric payment and reduce the balance | Omitted payment mode defaults to UPI | Reject zero, negative and unknown-customer payments |
| UF-10 | Cashier / Accountant | Open and print invoices | Open an HTML invoice with a print control | Show a reconciliation notice when totals differ | Missing invoice returns 404 |
| UF-11 | Accountant | Reconcile GST | Report ledger and invoice totals for a sale | Handle an empty ledger | Exclude cancelled orders |
| UF-12 | Inventory operator | Review inventory | Read physical, reserved and sellable stock | Show low-stock and out-of-stock counts | Reject orders that would consume reserved units |
| UF-13 | Internal operator | Review dashboard and audit | See sale totals and audit activity | Include pending orders in revenue | Exclude cancelled orders from revenue |
| UF-14 | Administrator | Export ledger JSON | Export fixture with a valid key | Export includes newly persisted orders | Reject missing and incorrect keys |

## Known Gaps Covered by the Suite

- GAP-1: Cancelling a sale should restore its physical stock. Currently it does not.
- GAP-2: The settlement form sends a numeric string. The ledger should subtract its numeric value from the balance. Currently it can concatenate values.
- GAP-3: Date filters should include orders chronologically across month boundaries. Currently they compare day-first strings.

These tests are marked TODO so the rest of the suite can serve as a regression gate. Other known limitations are listed in `requirements.md`.

## Running the Suite

Run `npm install` and `npm test` with Node.js 20 or later. The suite tests HTTP requests and checks that the application shell and its assets are served. Browser gestures such as changing quantities, clearing or resetting forms, switching tabs, and invoking the print dialog are not automated.
