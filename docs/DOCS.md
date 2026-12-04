# MyNotif — Next.js + Neon

A small notification receiver with:
- `GET /api/notify?kirim_pesan=...` to receive notifications.
- API token authentication using `X-API-Token` or `Authorization: Bearer ...`.
- Neon PostgreSQL storage (`message`, `ip_address`, `created_at`).
- Password-protected dashboard showing the latest 50 notifications.
- Dashboard polling every 5 seconds.
- Delete one notification or clear all notifications.

## Requirements

- Node.js 20.9+
- A Neon PostgreSQL database
- npm

## 1. Configure Neon

Create a database in Neon and copy its **pooled connection string**. In the Neon SQL Editor, you can run the schema from `db/schema.sql`. The application also creates the table and index automatically when an API route is used.

## 2. Configure environment

```bash
cp .env.example .env.local
```

Set these values in `.env.local`:

- `DATABASE_URL`: Neon pooled connection string.
- `NOTIFICATION_API_TOKEN`: a random secret of at least 24 characters.
- `DASHBOARD_PASSWORD`: password to sign in to the dashboard.
- `SESSION_SECRET`: random secret of at least 32 characters.

Generate secrets, for example:

```bash
openssl rand -hex 32
```

Use different values for `NOTIFICATION_API_TOKEN` and `SESSION_SECRET`.

## 3. Install and run

```bash
npm install
npm run dev
```

Open http://localhost:3000. The dashboard is available at `/dashboard` and asks for `DASHBOARD_PASSWORD`.

Production build:

```bash
npm run build
npm start
```

## 4. Send a notification

The receiver is:

```text
GET https://your-domain.example/api/notify?kirim_pesan=Pesan%20notifikasi
```

The API token must be sent in a header. Example with curl:

```bash
curl --get 'http://localhost:3000/api/notify' \
  --data-urlencode 'kirim_pesan=Saya mengirim pesan melalui MyNotif' \
  --header 'X-API-Token: YOUR_NOTIFICATION_API_TOKEN'
```

Or use a bearer token:

```bash
curl --get 'http://localhost:3000/api/notify' \
  --data-urlencode 'kirim_pesan=Server berjalan normal' \
  --header 'Authorization: Bearer YOUR_NOTIFICATION_API_TOKEN'
```

Successful response (HTTP 201):

```json
{
  "success": true,
  "message": "Notification received",
  "notification": {
    "id": "1",
    "message": "Saya mengirim pesan melalui MyNotif",
    "ip_address": "127.0.0.1",
    "created_at": "2026-12-04T01:00:00.000Z"
  }
}
```

The `id` may be returned by the Neon driver as a string because it is a BIGINT.

## 5. API responses

| Status | Meaning |
|---|---|
| 201 | Notification stored |
| 400 | Missing/empty `kirim_pesan` |
| 401 | Missing or invalid API token |
| 413 | Message exceeds 2,000 characters |
| 500 | Server/database configuration or storage error |

Dashboard APIs:
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/notifications` — latest 50 and total count; requires dashboard session.
- `DELETE /api/notifications?id=123` — delete one; requires dashboard session.
- `DELETE /api/notifications` — clear all; requires dashboard session.

## Security notes

1. Do not put the API token in the URL query string. URLs are commonly stored in browser history, access logs, analytics, and referrer data. Send it in an HTTP header as shown above.
2. A normal clickable browser URL cannot attach a custom header. Use `curl`, an external service, a server-side script, or a client capable of setting request headers.
3. The dashboard uses an HTTP-only, SameSite=Strict signed cookie. Use HTTPS in production.
4. IP detection reads `X-Forwarded-For` (first address) or `X-Real-IP`. Only trust these headers when the application is behind a proxy that overwrites them. Do not expose the app behind an untrusted proxy.
5. Add rate limiting at the hosting platform or reverse proxy for a public deployment. The in-memory rate limiter is intentionally not used because it is unreliable across serverless instances.
6. Keep `.env.local` out of Git. Rotate secrets if they are exposed.
7. The dashboard password login is a simple single-admin gate, not a full multi-user identity system. Use a strong password and consider an identity provider for broader deployments.

## Deployment

Deploy to a Node.js-compatible host such as Vercel. Add all four environment variables in the hosting project's environment settings, then deploy. Use the Neon pooled connection string. No persistent local filesystem is required.
