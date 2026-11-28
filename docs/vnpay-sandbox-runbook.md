# VNPAY Sandbox Runbook

This runbook explains how to configure, tunnel, and manually verify VNPAY Sandbox payments end-to-end against `temnhaninox-platform`.

---

## 1. Obtain VNPAY Sandbox Credentials (`TmnCode` & `HashSecret`)

1. Register / sign in at the VNPAY Sandbox Merchant Portal:
   - Portal URL: `https://sandbox.vnpayment.vn/devreg/` (or `https://sandbox.vnpayment.vn/merchantv2/`)
2. After registration, VNPAY emails your sandbox credentials:
   - **`vnp_TmnCode`** (Terminal ID, 8 characters)
   - **`vnp_HashSecret`** (HMAC-SHA512 secret key)
3. **Never commit** real `VNPAY_TMN_CODE` or `VNPAY_HASH_SECRET` values into Git. Store them only in `infra/.env` (which is git-ignored).

---

## 2. Expose Local IPN Endpoint via Tunnel (`cloudflared` or `ngrok`)

VNPAY's server-to-server IPN (`GET /api/v1/payments/vnpay-ipn`) must be reachable from the public internet over HTTPS and routed through `api-gateway` (port `8080`).

### Option A: Cloudflare Quick Tunnel (`cloudflared`)
```bash
cloudflared tunnel --url http://localhost:8080
```
Copy the generated `https://<random>.trycloudflare.com` URL.

### Option B: ngrok
```bash
ngrok http 8080
```
Copy the generated `https://<random>.ngrok-free.app` URL.

### Register IPN URL in VNPAY Merchant Portal
Set the IPN URL in the VNPAY Sandbox Portal to:
```text
https://<your-tunnel-host>/api/v1/payments/vnpay-ipn
```
> Note: `/api/v1/payments/vnpay-ipn` and `/api/v1/payments/vnpay-return` are allowlisted as public `GET` routes in `JwtAuthGlobalFilter` and verified via HMAC-SHA512 signature (`vnp_SecureHash`).

---

## 3. Configure `infra/.env`

Copy `infra/.env.example` to `infra/.env` (if not already present) and set:

```dotenv
VNPAY_TMN_CODE=<your-sandbox-tmn-code>
VNPAY_HASH_SECRET=<your-sandbox-hash-secret>
VNPAY_RETURN_URL=http://localhost:4200/payment/vnpay-return
VNPAY_PAY_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
VNPAY_EXPIRE_MINUTES=15
```

Restart `order-service` (and `api-gateway` if needed) so the updated environment variables take effect.

---

## 4. VNPAY Sandbox Test Card

Use the official VNPAY Sandbox domestic ATM card (NCB) on the hosted payment page:

| Field | Value |
| --- | --- |
| **Bank** | `NCB` |
| **Card Number** | `9704198526191432198` |
| **Cardholder Name** | `NGUYEN VAN A` |
| **Issue Date** | `07/15` |
| **OTP** | `123456` |

---

## 5. 6-Step Manual Verification Checklist

1. **Create a payable order as a Customer**
   - Log in as a `CUSTOMER` (not `ADMIN` — `ADMIN` must receive `403` on `/api/v1/payments/vnpay/create-url`).
   - Checkout a `DIRECT_STORE_ORDER` (status `AWAITING_DEPOSIT`) or approve prototype on a `CUSTOM_QUOTE_ORDER`.
   - **Expected:** Order detail page displays *"Thanh toán qua VNPAY"*.

2. **Initiate VNPAY payment & check double-payment guard**
   - Click *"Thanh toán qua VNPAY"*.
   - **Expected:** Browser redirects to `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?...` with `vnp_CreateDate`, `vnp_ExpireDate` (GMT+7, +15m), ASCII `vnp_OrderInfo`, IPv4 `vnp_IpAddr`, and `vnp_SecureHash`. Calling `POST /api/v1/payments/vnpay/create-url` again while that transaction is `PENDING` (before expiry) returns `400`.

3. **Cancel on VNPAY (`vnp_ResponseCode=24`)**
   - On the VNPAY Sandbox page, click **Hủy thanh toán** (Cancel).
   - **Expected:** Browser redirects to `/payment/vnpay-return`, shows a clear Vietnamese cancellation message (*"Bạn đã hủy giao dịch thanh toán trên VNPAY..."*), marks the transaction `FAILED`, keeps order in `AWAITING_DEPOSIT`, and shows *"Thử thanh toán lại qua VNPAY"*.

4. **Retry with a NEW `vnp_TxnRef`**
   - Click *"Thử thanh toán lại qua VNPAY"*.
   - **Expected:** A new `PaymentTransaction` is created with a **different** `vnp_TxnRef` (never reusing the cancelled ref) and redirects to VNPAY Sandbox.

5. **Complete payment with the NCB test card (`vnp_ResponseCode=00`)**
   - Select **NCB**, enter the test card details and OTP `123456`.
   - **Expected:** VNPAY calls `GET /api/v1/payments/vnpay-ipn` (returns `{"RspCode":"00","Message":"Confirm Success"}`) and redirects the browser to `/payment/vnpay-return` showing *"Thanh Toán VNPAY Thành Công"*. Order `paidAmount` is updated once and status advances to `IN_PRODUCTION`.

6. **Verify idempotency & post-payment lock**
   - Refresh `/payment/vnpay-return` or replay the same IPN URL.
   - **Expected:** IPN returns `{"RspCode":"02","Message":"Order already confirmed"}`; `paidAmount` is not double-counted; calling `create-url` again for the paid phase returns `400`.

---

## 6. Automated Local Smoke Check

With services running locally:
```bash
VNPAY_HASH_SECRET=<your-secret> node scripts/e2e-smoke.mjs
```
