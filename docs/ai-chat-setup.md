# AI Chatbot Setup Guide (`llama.cpp` `llama-server`)

The read-only **Trợ lý AI** widget is served by `catalog-pricing-service` (`GET /api/v1/chat/config`, `POST /api/v1/chat` over SSE) and connects to any local OpenAI-compatible `/v1/chat/completions` endpoint. It is **disabled by default** (`AI_CHAT_ENABLED=false`).

---

## 1. Recommended Model & Hardware

- **Recommended models (GGUF `Q4_K_M`):**
  - `Qwen3.5-7B-Instruct` (`Q4_K_M`, ~4.7 GB VRAM/RAM) — best Vietnamese fluency and instruction adherence.
  - `Qwen3.5-3B-Instruct` (`Q4_K_M`, ~2.2 GB VRAM/RAM) — lighter fallback for CPU-only or 4 GB VRAM machines.

---

## 2. Run `llama-server` Locally

Download a GGUF file (e.g. `Qwen3.5-7B-Instruct-Q4_K_M.gguf`) and start `llama-server` on port `8088`:

```bash
llama-server \
  -m /path/to/Qwen3.5-7B-Instruct-Q4_K_M.gguf \
  --host 127.0.0.1 \
  --port 8088 \
  -c 8192 \
  -ngl 99
```

> If `catalog-pricing-service` runs inside Docker Compose while `llama-server` runs on your host machine, use `AI_BASE_URL=http://host.docker.internal:8088` in `infra/.env` (and bind `llama-server` with `--host 0.0.0.0` or firewall-restricted LAN IP).

---

## 3. Environment Variables (`infra/.env`)

```dotenv
AI_CHAT_ENABLED=true
AI_BASE_URL=http://localhost:8088
AI_MODEL=qwen3.5-7b-instruct
AI_API_KEY=
ORDER_SERVICE_URL=http://localhost:8083
```

- `AI_CHAT_ENABLED=false` hides the floating **"Trợ lý AI"** button in the storefront (`GET /api/v1/chat/config` returns `{"enabled":false}`) and rejects `POST /api/v1/chat`.
- `AI_API_KEY` is optional (only sent as `Authorization: Bearer ...` when non-blank).

---

## 4. Verify Streaming Endpoint

1. Check feature flag:
   ```bash
   curl -s http://localhost:8080/api/v1/chat/config
   ```
   Expected: `{"success":true,"data":{"enabled":true}}`.
2. Stream a test chat response:
   ```bash
   curl -N -X POST http://localhost:8080/api/v1/chat \
     -H "Content-Type: application/json" \
     -d '{"messages":[{"role":"user","content":"Xưởng gia công những vật liệu nào?"}]}'
   ```
   Expected: `text/event-stream` emitting `event: token` JSON chunks and ending with `event: done`.

---

## 5. Built-in Guardrails
- **Rate limit:** 20 messages per 10 minutes per authenticated user or client IP (`HTTP 429`).
- **Input bounds:** Max 10 messages per request, max 1,000 characters per message, only `user`/`assistant` roles accepted.
- **Privacy & isolation:** Anonymous visitors receive zero order context. Authenticated customers (`X-User-Id` verified by `api-gateway`) only include their own latest orders (`orderCode`, `status`, `totalAmount`, `paidAmount`, `estimatedCompletionDate`, `customerProgressNote`) — never `productionWorkerNote`, `adminInternalNote`, phone numbers, or other users' orders.
- **Logging:** Metadata only (no prompt/message content and no API keys logged).
