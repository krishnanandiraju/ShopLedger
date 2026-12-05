const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const items = [{ id: 1, qty: 2 }];
let temp, server, base, dbFile, exportUrl;

function fixture() {
  return {
    products: [
      { id: 1, name: 'Rice', sku: 'RICE', category: 'Grains', hsn: '1006', price: 100, stock: 20, reserved: 2 },
      { id: 2, name: 'Tea', price: 50, stock: 4 },
      { id: 3, name: 'Oil', price: 80, stock: 0 }
    ],
    customers: [1000, 310, 309].map((creditLimit, index) => ({
      id: index + 1, name: index === 0 ? 'Account One' : 'Account ' + (index + 1),
      creditLimit, openingBalance: 100, totalBilled: 0, totalSettled: 0
    })),
    orders: [], settlements: [], auditLog: [], nextOrderId: 1001, nextSettlementId: 501
  };
}

before(async () => {
  temp = fs.mkdtempSync(path.join(root, '.regression-'));
  for (const entry of ['server.js', 'config.js', 'lib', 'routes', 'public']) {
    fs.cpSync(path.join(root, entry), path.join(temp, entry), { recursive: true });
  }
  fs.mkdirSync(path.join(temp, 'data'));
  dbFile = path.join(temp, 'data', 'db.json');
  const app = require(path.join(temp, 'server.js'));
  exportUrl = '/api/admin/export?key=' + encodeURIComponent(require(path.join(temp, 'config.js')).adminKey);
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  base = 'http://127.0.0.1:' + server.address().port;
});

beforeEach(() => fs.writeFileSync(dbFile, JSON.stringify(fixture())));

after(async () => {
  try {
    if (server?.listening) await new Promise((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  } finally {
    if (temp) fs.rmSync(temp, { recursive: true, force: true });
  }
});

async function req(url, status, body) {
  const response = await fetch(base + url, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const result = await response.text();
  assert.equal(response.status, status, url + ': ' + result);
  if (response.headers.get('content-type')?.includes('application/json')) return JSON.parse(result);
  return result;
}

const get = url => req(url, 200);
const preview = body => req('/api/pricing/preview', 200, body);
const sale = fields => req('/api/orders', 201, { items, ...fields });
const cancel = id => req('/api/orders/' + id + '/cancel', 200, { reason: 'Test cancellation' });
const settle = amount => req('/api/customers/1/settle', 201, { amount });

test('Application shell and assets are served', async () => {
  assert.match(await get('/'), /Current Bill Desk/);
  await get('/js/app.js');
  await get('/css/style.css');
});

test("UF-1 happy: Search for Rice and see available stock", async () => {
  assert.equal((await get('/api/products?search=rice'))[0].sellable,18);
});

test("UF-1 positive: Combine category and HSN filters", async () => {
  assert.equal((await get('/api/products?category=Grains&search=1006')).length,1);
});

test("UF-1 negative: Unmatched search returns no products", async () => {
  assert.deepEqual(await get('/api/products?search=missing'),[]);
});

test("UF-2 happy: Preview two units with HSN GST", async () => {
  assert.equal((await preview({items})).totals.total,210);
});

test("UF-2 positive: Clear cart and preview zero", async () => {
  assert.equal((await preview({items:[]})).totals.total,0);
});

test("UF-2 negative: Invalid coupon is flagged and excluded from totals", async () => {
  const r=await preview({items,coupon:'bad'});
  assert.equal(r.couponStatus.valid,false);
  assert.equal(r.totals.total,210);
});

test("UF-3 happy: List active offers", async () => {
  assert.ok((await get('/api/coupons')).some(c=>c.code==='WELCOME'));
});

test("UF-3 positive: Normalize a lowercase flat coupon and apply it at its minimum", async () => {
  assert.equal((await preview({items:[{id:1,qty:3}],coupon:' flat50 '})).totals.discount,50);
});

test("UF-3 negative: Reject an inactive coupon", async () => {
  assert.equal((await preview({items,coupon:'DIWALI20'})).couponStatus.valid,false);
});

test("UF-4 happy: Bill a walk-in cash customer and deduct stock", async () => {
  const o=await sale();
  assert.equal(o.customer,'Walk-in');
  assert.equal(o.total,210);
  assert.equal((await get('/api/products'))[0].stock,18);
});

test("UF-4 positive: Create a named pending UPI order", async () => {
  const o=await sale({customer:' Guest ',paymentMode:'upi',status:'pending'});
  assert.equal(o.customer,'Guest');
  assert.equal(o.paymentMode,'upi');
  assert.equal(o.status,'pending');
});

test("UF-4 negative: Reject empty, unknown-product, invalid-coupon and insufficient-stock orders without writing", async () => {
  for(const [body,status] of [[{items:[]},400],[{items:[{id:99,qty:1}]},400],[{items,coupon:'bad'},400],[{items:[{id:1,qty:99}]},409]]) await req('/api/orders',status,body);
  assert.deepEqual(await get('/api/orders'),[]);
  assert.equal((await get('/api/products'))[0].stock,20);
});

test("UF-5 happy: Charge a registered account and update the balance", async () => {
  const o=await sale({paymentMode:'khata',customerId:1});
  assert.equal(o.customer,'Account One');
  assert.equal((await get('/api/customers')).customers[0].balance,310);
});

test("UF-5 positive: Accept a sale that reaches the credit limit exactly", async () => {
  await sale({paymentMode:'khata',customerId:2});
  assert.equal((await get('/api/customers')).customers[1].balance,310);
});

test("UF-5 negative: Reject missing or unknown accounts and an exceeded limit", async () => {
  for(const [id,status] of [[null,400],[99,409],[3,409]]) await req('/api/orders',status,{items,paymentMode:'khata',customerId:id});
  assert.deepEqual(await get('/api/orders'),[]);
});

test("UF-6 happy: Retrieve an order by ID", async () => {
  const o=await sale();
  assert.deepEqual(await get('/api/orders/'+o.id),o);
});

test("UF-6 positive: Combine status, customer and same-day date filters", async () => {
  const o=await sale({customer:'Guest',status:'pending'});
  await sale();
  const day=o.date.split('/').reverse().join('-');
  assert.deepEqual(await get('/api/orders?status=pending&search=guest&from='+day+'&to='+day),[o]);
});

test("UF-6 negative: Unknown ID returns 404 and unmatched filter returns empty", async () => {
  await req('/api/orders/999',404);
  assert.deepEqual(await get('/api/orders?search=unknown'),[]);
});

test("UF-7 happy: Cancel and record a reason", async () => {
  const o=await sale();
  const c=await cancel(o.id);
  assert.equal(c.status,'cancelled');
  assert.equal(c.cancelReason,'Test cancellation');
  assert.ok(c.cancelledAt);
});

test("UF-7 positive: Reverse a Khata debit", async () => {
  const o=await sale({paymentMode:'khata',customerId:1});
  await cancel(o.id);
  assert.equal((await get('/api/customers')).customers[0].balance,100);
});

test("UF-7 negative: Reject repeat and unknown cancellation", async () => {
  const o=await sale();
  await cancel(o.id);
  for(const id of [o.id,999]) await req('/api/orders/'+id+'/cancel',400,{});
});

test("UF-8 happy: List customer balances", async () => {
  assert.equal((await get('/api/customers')).customers[0].balance,100);
});

test("UF-8 positive: See a newly recorded receipt first", async () => {
  await settle(25);
  await settle(35);
  assert.deepEqual((await get('/api/customers')).settlements.map(s=>s.amount),[35,25]);
});

test("UF-8 negative: Unknown accounts do not appear in the list", async () => {
  assert.equal((await get('/api/customers')).customers.some(c=>c.id===999),false);
});

test("UF-9 happy: Record a numeric payment and reduce the balance", async () => {
  const s=await settle(25);
  assert.equal(s.customer.balance,75);
  assert.equal(s.settlement.amount,25);
});

test("UF-9 positive: Omitted payment mode defaults to UPI", async () => {
  assert.equal((await settle(10)).settlement.mode,'upi');
});

test("UF-9 negative: Reject zero, negative and unknown-customer payments", async () => {
  for(const [id,amount] of [[1,0],[1,-5],[999,10]]) await req('/api/customers/'+id+'/settle',400,{amount});
  assert.deepEqual((await get('/api/customers')).settlements,[]);
});

test("UF-10 happy: Open an HTML invoice with a print control", async () => {
  const o=await sale();
  const r=await fetch(base+'/orders/'+o.id+'/invoice');
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-type'),/text\/html/);
  assert.match(await r.text(),/Print Invoice/);
});

test("UF-10 positive: Show a reconciliation notice when totals differ", async () => {
  const o=await sale();
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  db.orders[0].total += 1;
  fs.writeFileSync(dbFile, JSON.stringify(db));
  assert.match(await (await fetch(base+'/orders/'+o.id+'/invoice')).text(),/Reconciliation Notice/);
});

test("UF-10 negative: Missing invoice returns 404", async () => {
  assert.equal((await fetch(base+'/orders/999/invoice')).status,404);
});

test("UF-11 happy: Report ledger and invoice totals for a sale", async () => {
  const o=await sale();
  const r=await get('/api/reports/gst-reconciliation');
  assert.equal(r.mismatchCount,0);
  assert.equal(r.rows[0].ledgerTotal,o.total);
  assert.equal(r.rows[0].invoiceTotal,210);
});

test("UF-11 positive: Handle an empty ledger", async () => {
  assert.equal((await get('/api/reports/gst-reconciliation')).totalChecked,0);
});

test("UF-11 negative: Exclude cancelled orders", async () => {
  await cancel((await sale()).id);
  assert.deepEqual((await get('/api/reports/gst-reconciliation')).rows,[]);
});

test("UF-12 happy: Read physical, reserved and sellable stock", async () => {
  const [p]=await get('/api/products');
  assert.deepEqual([p.stock,p.reserved,p.sellable],[20,2,18]);
});

test("UF-12 positive: Show low-stock and out-of-stock counts", async () => {
  const {summary}=await get('/api/reports/dashboard');
  assert.deepEqual([summary.inventory.lowStockCount,summary.inventory.outOfStockCount],[1,1]);
});

test("UF-12 negative: Reject orders that would consume reserved units", async () => {
  await req('/api/orders',409,{items:[{id:1,qty:19}]});
  assert.equal((await get('/api/products'))[0].reserved,2);
});

test("UF-13 happy: See sale totals and audit activity", async () => {
  await sale();
  const d=await get('/api/reports/dashboard');
  assert.equal(d.summary.grossRevenue,210);
  assert.equal(d.recentAudit[0].action,'ORDER_CREATED');
});

test("UF-13 positive: Include pending orders in revenue", async () => {
  await sale({status:'pending'});
  const {summary}=await get('/api/reports/dashboard');
  assert.equal(summary.pendingCount,1);
  assert.equal(summary.grossRevenue,210);
});

test("UF-13 negative: Exclude cancelled orders from revenue", async () => {
  await cancel((await sale()).id);
  const {summary}=await get('/api/reports/dashboard');
  assert.equal(summary.grossRevenue,0);
  assert.equal(summary.cancelledCount,1);
});

test("UF-14 happy: Export fixture with a valid key", async () => {
  const d=await get(exportUrl);
  assert.equal(d.products.length,3);
  assert.equal(d.customers.length,3);
});

test("UF-14 positive: Export includes newly persisted orders", async () => {
  const o=await sale();
  assert.deepEqual((await get(exportUrl)).orders,[o]);
});

test("UF-14 negative: Reject missing and incorrect keys", async () => {
  await req('/api/admin/export',403);
  await req('/api/admin/export?key=wrong',403);
});

test('Ticket 3: the last sellable unit can be sold without consuming reservations', async () => {
  const db = fixture();
  db.products[0].stock = 4;
  db.products[0].reserved = 3;
  fs.writeFileSync(dbFile, JSON.stringify(db));
  await sale({ items: [{ id: 1, qty: 1 }] });
  const [product] = await get('/api/products');
  assert.deepEqual([product.stock, product.reserved, product.sellable], [3, 3, 0]);
});

test('Ticket 3: duplicate lines cannot exceed combined sellable stock', async () => {
  await req('/api/orders', 409, { items: [{ id: 1, qty: 10 }, { id: 1, qty: 9 }] });
  assert.equal((await get('/api/products'))[0].stock, 20);
});

test('Ticket 3: cancelling a pending order restores all physical stock exactly once', async () => {
  const order = await sale({ status: 'pending', items: [{ id: 1, qty: 2 }, { id: 2, qty: 1 }] });
  assert.deepEqual((await get('/api/products')).map(p => p.stock), [18, 3, 0]);
  assert.equal((await cancel(order.id)).status, 'cancelled');
  await req('/api/orders/' + order.id + '/cancel', 400, {});
  const products = await get('/api/products');
  assert.deepEqual(products.map(p => [p.stock, p.reserved]), [[20, 2], [4, 0], [0, 0]]);
});

test('Ticket 1: invoice and GST audit agree with checkout for reported pricing patterns', async () => {
  const cases = [
    { id: 1002, items: [['1006', 640, 1], ['1512', 190, 2]], coupon: 'SAVE10', discount: 102, tax: 45.9, total: 963.9 },
    { id: 1004, items: [['1508', 1120, 2]], coupon: 'SAVE10', discount: 150, tax: 104.5, total: 2194.5 },
    { id: 1001, items: [['0902', 140, 2], ['0713', 165, 2]], discount: 0, tax: 66.9, total: 676.9 },
    { id: 1007, items: [['0405', 450, 2], ['1512', 190, 2]], discount: 0, tax: 127, total: 1407 },
    { id: 1008, items: [['0902', 140, 1], ['2106', 180, 2]], discount: 0, tax: 90, total: 590 }
  ];
  const db = fixture();
  db.orders = cases.map(({ id, items, ...totals }) => ({
    id, ...totals,
    date: '01/12/2021',
    status: id === 1007 ? 'pending' : 'completed',
    subtotal: items.reduce((sum, [, price, qty]) => sum + price * qty, 0),
    items: items.map(([hsn, price, qty], index) => ({ id: index + 1, name: 'Item ' + (index + 1), hsn, price, qty }))
  }));
  fs.writeFileSync(dbFile, JSON.stringify(db));
  const report = await get('/api/reports/gst-reconciliation');
  assert.equal(report.totalChecked, cases.length);
  for (const { id, discount, tax, total } of cases) {
    const row = report.rows.find(entry => entry.orderId === id);
    assert.deepEqual([row.invoiceDiscount, row.invoiceTax, row.invoiceTotal, row.matched],
      [discount, tax, total, true], 'Order #' + id);
    const html = await get('/orders/' + id + '/invoice');
    assert.doesNotMatch(html, /Reconciliation Notice/);
  }
  assert.equal(report.mismatchCount, 0);
  assert.equal(report.totalDelta, 0);
});

test('Ticket 2: a form settlement adds to the numeric total and reduces the balance', async () => {
  const db = fixture();
  Object.assign(db.customers[0], { openingBalance: 2432.01, totalSettled: 1200 });
  fs.writeFileSync(dbFile, JSON.stringify(db));
  const result = await settle('500');
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal((await get('/api/customers')).customers[0].balance, 732.01);
});

test('Ticket 2: invalid settlement amounts leave the ledger unchanged', async () => {
  for (const amount of ['NaN', 'Infinity', '   ', true, [], {}, '0.001']) {
    await req('/api/customers/1/settle', 400, { amount });
  }
  const data = await get('/api/customers');
  assert.deepEqual(data.settlements, []);
  assert.equal(data.customers[0].balance, 100);
});

test('Ticket 2: order history and inclusive date filters span month and year boundaries', async () => {
  const db = fixture();
  db.orders = [{ id: 1004, date: '30/01/2022' }, { id: 1001, date: '28/12/2021' }, { id: 1008, date: '15/03/2022' }];
  fs.writeFileSync(dbFile, JSON.stringify(db));
  assert.deepEqual((await get('/api/orders')).map(order => order.id), [1008, 1004, 1001]);
  const orders = await get('/api/orders?from=2021-12-28&to=30%2F01%2F2022');
  assert.deepEqual(orders.map(order => order.id), [1004, 1001]);
});
