# Defect Root-Cause Register

The entries below were reproduced during regression testing. Add the customer ticket ID when a report is linked to an entry.

| Reference | Affected flow | Reproduction and observed result | Root cause | Proposed fix and verification | Status | PR |
| --- | --- | --- | --- | --- | --- | --- |
| Ticket 1 | UF-10 and UF-11, invoices and GST audit | Audit flags 7 of 8 orders. For #1002, invoice total was INR 1,083.24 versus INR 963.90 at checkout. | Invoice used a separate calculation that defaulted to 18% GST without HSN lookup and applied percentage coupons after tax without the cap. | Reuse checkout pricing for line tax, discounts and totals. Regression covers #1002, #1004, #1001, #1007 and the already matching #1008. | Fix implemented | |
| GAP-1 | UF-7, cancel an order | Sell two units from stock of 20 and cancel. Stock remains 18. | Checkout records line `id` and deducts physical stock. Cancellation looks for `productId` and decrements reservations instead. | Restore physical stock using the persisted line ID. Verify that reservations stay unchanged and repeat cancellation cannot restore stock twice. | Reproduced | Pending ticket |
| Ticket 2 (GAP-2) | UF-9, record settlement | Submitting "500" against 1200 settled persisted "1200500" instead of 1700. | The ledger added the form string before converting it to a number. | Normalize and validate before updating the ledger. Regression verifies a balance of INR 732.01 and rejects invalid amounts without writing. | Fixed in ticket branch | |
| Ticket 2 (GAP-3) | UF-6, find and inspect orders | #1004 and #1001 appeared above #1008. Ranges crossing months returned incorrect results. | The register sorted and filtered day-first strings lexically. | Compare year-first keys while preserving displayed dates. Regression verifies newest-first order and inclusive mixed-format ranges. | Fixed in ticket branch | |
