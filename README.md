# Vedic Jyotish – UPI payment version

This version removes Razorpay and uses UPI ID `bikashjoker.bb@oksbi`.
Each order gets a unique reference and a dynamic UPI QR / UPI-app link. The customer pays, then enters the UPI transaction ID (UTR). The order appears in the private admin dashboard with status `payment_submitted_pending_verification`.

**UPI payments are not automatically verified by this basic QR/UPI-ID flow.** Check the actual credit in your bank/UPI app before marking an order as paid. Never ask customers for UPI PINs or OTPs.

## Run
1. Install Node.js.
2. Copy `.env.example` to `.env` and set a strong private `ADMIN_KEY`.
3. Run `npm install`, then `npm start`.
4. Open `http://localhost:3000`.

Deploy the entire project to a Node.js host. Do not upload only `public/index.html`; `server.js` provides the order and admin APIs.

## Admin
Open `https://your-domain/#admin` and enter the `ADMIN_KEY`. The dashboard lists order ID, customer, service, amount, status, UTR and date.
Admin API:
- `GET /api/admin/orders` with header `x-admin-key`.
- `POST /api/admin/orders/:reference/verify` with header `x-admin-key` and JSON `{"paid":true}` or `{"paid":false}`.
