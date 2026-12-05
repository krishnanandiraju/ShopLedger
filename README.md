# ShopLedger

ShopLedger is an internal retail and wholesale billing app for catalog stock, orders, customer Khata credit, and GST invoices.

## Run locally

Use Node.js 24 to match CI. From the repository root:

```sh
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to change the port. The app uses `data/db.json` for local storage. Use sample data for development.

## Run tests

```sh
npm test
```

The HTTP regression suite uses an isolated copy of the application and a synthetic ledger. GitHub Actions runs the suite on pull requests and pushes to `Dev` and `main`.

## Recent fixes

| Ticket | Fix |
| --- | --- |
| [1](https://github.com/krishnanandiraju/ShopLedger/pull/1) | Invoices use checkout pricing for HSN GST, coupon discounts, and caps. All eight sample orders reconcile. |
| [2](https://github.com/krishnanandiraju/ShopLedger/pull/2) | Order History sorts newest first and filters dates across month and year boundaries. Khata settlements add numeric amounts correctly. |
| [3](https://github.com/krishnanandiraju/ShopLedger/pull/3) | Checkout can sell the last available unit. Cancellation restores physical stock once and leaves wholesale reservations intact. |

Previously corrupted ledger entries or stock records require separate verification and correction.

See [requirements](requirements.md), [user flows and test cases](userflows.md), [root causes](rootcause.md), and the [support playbook](AGENTS.md).
