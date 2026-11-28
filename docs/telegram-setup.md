# Telegram Operations Setup Guide

`order-service` sends Vietnamese operational alerts and a daily stale-order digest to a Telegram chat or operations group via `TelegramNotificationService`. When `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` is blank, notifications safely no-op.

---

## 1. Create a Bot with @BotFather

1. Open Telegram and start a chat with `@BotFather`.
2. Send `/newbot` and follow the prompts:
   - Display name (e.g., `Tem Nhan Inox Ops`).
   - Username ending in `bot` (e.g., `temnhaninox_ops_bot`).
3. Copy the HTTP API token that BotFather prints (format: `123456789:AAH...`).
4. **Never commit** the bot token to Git and never paste it into source files or logs. Put it only in `infra/.env`.

---

## 2. Find `TELEGRAM_CHAT_ID` (`getUpdates`)

### Option A: Private Chat (1 person)
1. Search for your new bot in Telegram and click **Start** (or send `/start`).
2. Send any text message (e.g., `hello`).
3. Open or curl:
   ```bash
   curl -s "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates"
   ```
4. Look for `result[0].message.chat.id` (a positive integer, e.g., `512345678`).

### Option B: Group Chat (workshop team / multiple admins — recommended)
1. Create a Telegram group (e.g., `Xưởng Tem Nhãn Inox - Đơn Hàng`) and add your bot to the group.
2. **Important (Privacy Mode):** By default, bots only see commands/replies in groups unless Privacy Mode is disabled or the bot is an admin. To ensure `getUpdates` captures a normal message:
   - Either send `/start@<your_bot_username>` in the group, OR make the bot an admin, OR run `/setprivacy` -> `Disable` in `@BotFather`.
3. Send a message in the group, then call `getUpdates`:
   ```bash
   curl -s "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates"
   ```
4. Look for `result[].message.chat.id` (or `my_chat_member.chat.id`). Group IDs are **negative integers** (and supergroups start with `-100`, e.g., `-1001987654321`). Include the minus sign in `TELEGRAM_CHAT_ID`.

---

## 3. Configure Environment Variables (`infra/.env`)

Set these variables in `infra/.env` (see `infra/.env.example` and `infra/docker-compose.yml`):

```dotenv
TELEGRAM_BOT_TOKEN=123456789:AAH...
TELEGRAM_CHAT_ID=-1001987654321
FRONTEND_URL=http://localhost:4200

# Optional daily stale-order digest (default: 08:00 Asia/Ho_Chi_Minh, > 3 days)
TELEGRAM_DIGEST_ENABLED=true
TELEGRAM_DIGEST_CRON=0 0 8 * * *
```

Notes:
- `FRONTEND_URL` is used to build clickable admin deep links (`{FRONTEND_URL}/admin?order=<id>`) in every Telegram alert and digest item.
- Set `TELEGRAM_DIGEST_ENABLED=false` to disable the daily 08:00 `Asia/Ho_Chi_Minh` stale-order digest (`QUOTE_PENDING`, `AWAITING_DEPOSIT`, `PROTOTYPING` stuck > 3 days).

---

## 4. Test with `curl`

Before starting `order-service`, verify your token, chat ID, and HTML formatting directly:

```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  -H "Content-Type: application/json" \
  -d '{
    "chat_id": "'"${TELEGRAM_CHAT_ID}"'",
    "parse_mode": "HTML",
    "disable_web_page_preview": true,
    "text": "<b>✅ Test kết nối Telegram Ops</b>\nHệ thống Tem Nhãn Inox đã sẵn sàng nhận thông báo."
  }'
```

Expected response: `{"ok":true,"result":{...}}`.

---

## 5. Alert Events & Reliability Behavior

- **Events sent after DB transaction commit (`@TransactionalEventListener(AFTER_COMMIT)` + `@Async`):**
  1. New custom quote order (`QUOTE_PENDING`)
  2. New standard store order (`DIRECT_STORE_ORDER`)
  3. Customer-submitted manual payment proof
  4. VNPAY automatic payment confirmation
  5. Order cancelled by customer
  6. Order moved to `READY_FOR_DELIVERY`
- **Daily Digest (`08:00 Asia/Ho_Chi_Minh`):** Sends one summary message for orders stuck > 3 days in `QUOTE_PENDING`, `AWAITING_DEPOSIT`, or `PROTOTYPING`. Skipped automatically if there are no stale orders.
- **Failure Isolation:** Telegram API errors are caught, the bot token is redacted from logs, and business transactions are never rolled back or failed if Telegram is unreachable.
