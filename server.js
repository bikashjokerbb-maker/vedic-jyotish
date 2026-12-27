
require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'orders.json');
const UPI_ID = process.env.UPI_ID || 'bikashjoker.bb@oksbi';
const UPI_NAME = process.env.UPI_NAME || 'Vedic Jyotish';

const services = {
  kundli: { name: 'Complete Kundli Reading', amount: 99900 },
  career: { name: 'Career & Profession Report', amount: 99900 },
  marriage: { name: 'Marriage Yog Report', amount: 99900 },
  jobbusiness: { name: 'Job or Business Guidance', amount: 99900 },
  lifepath: { name: 'Premium Life Path Report', amount: 99900 },
  prashna: { name: 'Prashna Kundli – Yes / No', amount: 36000 }
};

function readOrders() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeOrders(rows) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(rows, null, 2));
}

function makeId() {
  return 'AST-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') +
    '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/create-order', (req, res) => {
  try {
    const { serviceId, customer, question } = req.body || {};
    const service = services[serviceId];

    if (!service) return res.status(400).json({ error: 'Please select a valid service.' });

    if (!customer?.name?.trim() || !customer?.email?.trim() || !customer?.phone?.trim()) {
      return res.status(400).json({ error: 'Name, email and phone are required.' });
    }

    const reference = makeId();
    const amount = service.amount / 100;

    const row = {
      reference, serviceId, service: service.name, amount,
      currency: 'INR',
      customer: {
        name: customer.name.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim()
      },
      question: serviceId === 'prashna' ? String(question || '').trim() : '',
      status: 'awaiting_payment',
      utr: '',
      createdAt: new Date().toISOString()
    };

    const rows = readOrders();
    rows.unshift(row);
    writeOrders(rows);

    const params = new URLSearchParams({
      pa: UPI_ID,
      pn: UPI_NAME,
      am: amount.toFixed(2),
      cu: 'INR',
      tn: 'Vedic Jyotish ' + reference
    });

    res.json({
      reference, amount, currency: 'INR',
      service: service.name, upiId: UPI_ID,
      upiLink: 'upi://pay?' + params.toString()
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not create order. Please try again.' });
  }
});

app.post('/api/submit-payment', (req, res) => {
  const { reference, utr } = req.body || {};

  if (!reference || !utr || String(utr).trim().length < 6) {
    return res.status(400).json({ error: 'Enter a valid UPI transaction ID / UTR.' });
  }

  const rows = readOrders();
  const order = rows.find(x => x.reference === reference);

  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.utr) return res.status(409).json({ error: 'Payment details already submitted.' });

  order.utr = String(utr).trim();
  order.status = 'payment_submitted_pending_verification';
  order.paymentSubmittedAt = new Date().toISOString();
  writeOrders(rows);

  res.json({ success: true, reference, status: order.status });
});

app.get('/api/admin/orders', (req, res) => {
  if (!process.env.ADMIN_KEY || req.headers['x-admin-key'] !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorised' });
  }
  res.json(readOrders());
});

app.post('/api/admin/orders/:reference/verify', (req, res) => {
  if (!process.env.ADMIN_KEY || req.headers['x-admin-key'] !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorised' });
  }

  const rows = readOrders();
  const order = rows.find(x => x.reference === req.params.reference);

  if (!order) return res.status(404).json({ error: 'Order not found.' });

  order.status = req.body?.paid === true ? 'paid_verified' : 'payment_rejected';
  order.verifiedAt = new Date().toISOString();
  writeOrders(rows);

  res.json({ success: true, reference: order.reference, status: order.status });
});

app.get('*', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

app.listen(PORT, () => console.log('Vedic Jyotish running on port ' + PORT));
