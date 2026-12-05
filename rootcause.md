# Defect Root-Cause Register

The entries below were reproduced during regression testing. Add the customer ticket ID when a report is linked to an entry.

| Reference | Affected flow | Reproduction and observed result | Root cause | Proposed fix and verification | Status | PR |
| --- | --- | --- | --- | --- | --- | --- |
| Ticket 1 | UF-10 and UF-11, invoices and GST audit | Audit flags 7 of 8 orders. For #1002, invoice total was INR 1,083.24 versus INR 963.90 at checkout. | Invoice used a separate calculation that defaulted to 18% GST without HSN lookup and applied percentage coupons after tax without the cap. | Reuse checkout pricing for line tax, discounts and totals. Regression covers #1002, #1004, #1001, #1007 and the already matching #1008. | Fix implemented | |
| GAP-1 | UF-7, cancel an order | Sell two units from stock of 20 and cancel. Stock remains 18. | Checkout records line `id` and deducts physical stock. Cancellation looks for `productId` and decrements reservations instead. | Restore physical stock using the persisted line ID. Verify that reservations stay unchanged and repeat cancellation cannot restore stock twice. | Reproduced | Pending ticket |
| GAP-2 | UF-9, record settlement | Settle 10, then submit the string `"25"`. A balance that should be 65 becomes -925. | The ledger adds the request value before converting it to a number, causing string concatenation. | Normalize and validate the amount before updating the ledger. Verify numeric strings and reject invalid, nonfinite, or nonpositive amounts without writing. | Reproduced | Pending ticket |
| GAP-3 | UF-6, find and inspect orders | Filter from January 31 to February 1. Both fixture orders are omitted. | The register filters and sorts day-first date strings lexically. | Compare chronological date keys while preserving the displayed date format. Verify inclusive ranges and newest-first sorting across month and year boundaries. | Reproduced | Pending ticket |
