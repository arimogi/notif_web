# Panduan Instalasi — MyNotif (`notif_web`)

Dokumen ini menjelaskan langkah-langkah instalasi, konfigurasi, pengujian, dan deployment platform **MyNotif** (Next.js App Router + Neon PostgreSQL).

---

## Prasyarat

Pastikan lingkungan Anda sudah memiliki komponen berikut:

- **Node.js 20.9+** dan **npm**
- Akun dan database **Neon PostgreSQL**
- **Git** (opsional, untuk clone repositori)

---

## 1. Unduh Repositori & Instal Dependensi

Clone repositori lalu instal seluruh paket Node.js yang dibutuhkan:

```bash
git clone <URL_REPOSITORI>
cd notif_web
npm install
```

Dependensi utama yang digunakan proyek ini:
- `next` (`^15.5.6`), `react` (`^19.1.1`), `react-dom` (`^19.1.1`)
- `@neondatabase/serverless` (`^1.0.2`)

---

## 2. Siapkan Database Neon PostgreSQL

1. Buat project dan database baru di [Neon](https://neon.tech).
2. Salin **pooled connection string** dari dashboard Neon (biasanya memiliki akhiran `-pooler` pada hostname dan menyertakan `?sslmode=require`).
3. *(Opsional)* Jalankan skema database di **Neon SQL Editor** menggunakan isi file `db/schema.sql`:

```sql
CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  message TEXT NOT NULL,
  ip_address VARCHAR(45),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_created_at_id
  ON notifications (created_at DESC, id DESC);

DROP INDEX IF EXISTS idx_notifications_created_at;
```

> **Catatan:** Langkah SQL manual di atas bersifat opsional karena aplikasi juga menjalankan `ensureSchema()` secara otomatis (`lib/db.ts`) saat route API (`/api/notify` atau `/api/notifications`) pertama kali dipanggil.

---

## 3. Konfigurasi Environment Variables

Salin file contoh `.env.example` menjadi `.env.local`:

- **Linux / macOS / Git Bash:**
  ```bash
  cp .env.example .env.local
  ```
- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env.local
  ```

Buka `.env.local` dan sesuaikan keempat variabel berikut:

| Variabel | Wajib | Syarat / Format | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | Ya | PostgreSQL connection string | Gunakan **pooled connection string** dari Neon, misalnya `postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DB?sslmode=require`. |
| `NOTIFICATION_API_TOKEN` | Ya | String acak **minimal 24 karakter** | Token rahasia untuk mengautentikasi pengirim notifikasi pada endpoint `/api/notify`. |
| `DASHBOARD_PASSWORD` | Ya | String password yang kuat | Password untuk masuk ke halaman `/dashboard`. |
| `SESSION_SECRET` | Ya | String acak **minimal 32 karakter** | Secret key untuk menandatangani cookie sesi dashboard (`mynotif_session`) menggunakan HMAC-SHA256. |

### Cara Membuat Secret Acak

Gunakan nilai acak yang berbeda untuk `NOTIFICATION_API_TOKEN` dan `SESSION_SECRET`.

- **Menggunakan OpenSSL:**
  ```bash
  openssl rand -hex 32
  ```
- **Menggunakan Node.js (lintas platform, termasuk Windows):**
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

> **Keamanan:** File `.env.local` sudah masuk ke dalam `.gitignore`. Jangan pernah menyimpan secret asli ke dalam Git.

---

## 4. Menjalankan Aplikasi

### Mode Development

```bash
npm run dev
```

Setelah server berjalan, buka browser ke `http://localhost:3000`. Halaman utama (`/`) otomatis mengarahkan Anda ke `/dashboard`, lalu masukkan `DASHBOARD_PASSWORD` untuk login.

### Mode Production (Lokal / Server Node.js)

1. *(Opsional)* Jalankan linter untuk memastikan tidak ada masalah kode:
   ```bash
   npm run lint
   ```
2. Build aplikasi:
   ```bash
   npm run build
   ```
3. Jalankan server production:
   ```bash
   npm start
   ```

> **Penting untuk Mode Production:** Cookie sesi login disetel dengan flag `secure: process.env.NODE_ENV === "production"` (`httpOnly: true`, `sameSite: "strict"`). Saat menjalankan `npm start`, pastikan aplikasi diakses melalui **HTTPS** (misalnya di balik reverse proxy seperti Nginx/Caddy atau platform hosting terkelola). Pada akses HTTP non-HTTPS di domain selain `localhost`, browser akan menolak menyimpan cookie sesi.

---

## 5. Verifikasi Instalasi

1. Buka `http://localhost:3000/dashboard` dan login menggunakan `DASHBOARD_PASSWORD`.
2. Kirim notifikasi uji coba ke `GET /api/notify` dengan menyertakan token pada header `X-API-Token` atau `Authorization: Bearer <token>`:

   - **Linux / macOS / Git Bash (`curl`):**
     ```bash
     curl --get "http://localhost:3000/api/notify" \
       --data-urlencode "kirim_pesan=Tes instalasi MyNotif berhasil" \
       --header "X-API-Token: ISI_DENGAN_NOTIFICATION_API_TOKEN"
     ```
   - **Windows PowerShell (`Invoke-RestMethod`):**
     ```powershell
     Invoke-RestMethod `
       -Uri "http://localhost:3000/api/notify?kirim_pesan=Tes%20instalasi%20MyNotif%20berhasil" `
       -Headers @{ "X-API-Token" = "ISI_DENGAN_NOTIFICATION_API_TOKEN" }
     ```

3. Respons sukses akan berstatus **HTTP `201`** dengan payload JSON:
   ```json
   {
     "success": true,
     "message": "Notification received",
     "notification": {
       "id": "1",
       "message": "Tes instalasi MyNotif berhasil",
       "ip_address": "127.0.0.1",
       "created_at": "2026-12-04T01:00:00.000Z"
     }
   }
   ```
4. Pesan akan muncul di halaman `/dashboard` (dashboard melakukan polling otomatis setiap 5 detik).

---

## 6. Deployment ke Hosting (Contoh: Vercel)

Aplikasi ini tidak memerlukan penyimpanan file lokal permanen (*stateless*) karena seluruh data disimpan di Neon PostgreSQL.

1. Push repositori ke GitHub/GitLab/Bitbucket (pastikan `.env.local` tidak ikut terunggah).
2. Buat project baru di platform hosting yang mendukung Next.js (misalnya **Vercel**).
3. Tambahkan keempat environment variable pada pengaturan project hosting:
   - `DATABASE_URL` (gunakan Neon **pooled connection string**)
   - `NOTIFICATION_API_TOKEN`
   - `DASHBOARD_PASSWORD`
   - `SESSION_SECRET`
4. Deploy aplikasi.
5. *(Untuk self-hosting di VPS/server sendiri)*:
   - Jalankan aplikasi di balik reverse proxy dengan **HTTPS** aktif agar cookie sesi berfungsi aman dan header `X-Forwarded-For` / `X-Real-IP` hanya berasal dari proxy tepercaya.
   - Aktifkan **rate limiting** di level reverse proxy atau platform hosting untuk mencegah penyalahgunaan endpoint publik.

---

## Troubleshooting

| Gejala / Error | Penyebab Umum | Solusi |
|---|---|---|
| `DATABASE_URL is missing. Copy .env.example to .env.local and configure Neon.` | File `.env.local` belum dibuat atau `DATABASE_URL` kosong. | Salin `.env.example` ke `.env.local` dan isi `DATABASE_URL` dengan connection string Neon. |
| HTTP `500` — `Server notification token is not configured correctly.` | `NOTIFICATION_API_TOKEN` belum diisi atau panjangnya kurang dari 24 karakter. | Pastikan `NOTIFICATION_API_TOKEN` minimal 24 karakter di `.env.local`, lalu restart server. |
| HTTP `500` — `Dashboard authentication is not configured.` | `DASHBOARD_PASSWORD` kosong atau `SESSION_SECRET` kurang dari 32 karakter. | Isi `DASHBOARD_PASSWORD` dan pastikan `SESSION_SECRET` minimal 32 karakter, lalu restart server. |
| HTTP `401` — `Unauthorized` saat hit `/api/notify` | Header token salah, tidak dikirim, atau dikirim lewat query string URL. | Kirim token melalui header `X-API-Token` atau `Authorization: Bearer ...` (bukan parameter URL). |
| Login dashboard berhasil (`200`) tapi langsung keluar lagi pada production | Aplikasi production (`npm start`) diakses lewat HTTP biasa tanpa HTTPS. | Sajikan aplikasi melalui HTTPS atau gunakan `npm run dev` untuk pengujian lokal. |
