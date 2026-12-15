# Absensi HEYJONG

Aplikasi absensi event untuk HEYJONG Community. Peserta mengisi kehadiran lewat link atau QR per event, sedangkan pengurus mengelola event, member, akun, dan data absensi lewat dashboard admin.

**Stack:** Next.js 16 (App Router, Server Actions), React 19, Prisma 7 + PostgreSQL (Supabase), NextAuth v5 (login username/password), Tailwind CSS v4, shadcn/ui.

## Setup lokal

1. Install dependency (sekaligus menjalankan `prisma generate`):
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env`, lalu isi nilainya.
3. Siapkan database. Database ini dikelola dengan `prisma db push` (bukan migration):
   ```bash
   npm run migrate:push
   ```
4. Kalau database masih kosong, buat akun SuperAdmin pertama (isi `SEED_ADMIN_*` di `.env`):
   ```bash
   npm run db:seed
   ```
5. Jalankan aplikasi, lalu buka http://localhost:3000/login:
   ```bash
   npm run dev
   ```

## Struktur

| Folder | Isi |
|---|---|
| `app/(attendance)` | Halaman publik: daftar event, form absen `/attendance/[slug]`, QR `/attendance/qr/[slug]` |
| `app/(admin)` | Dashboard admin: `/dashboard`, `/activity` (event), `/member`, `/absensi`, `/account` |
| `app/actions` | Server actions (semua action admin memanggil `requireSession` dari `lib/authz.ts`) |
| `services` | Query database (Prisma) |
| `lib` | Auth & role (`authz.ts`, `roles.ts`), aturan absensi (`attendance-rules.ts`), Prisma client |
| `utils/date.ts` | Helper tanggal WIB, dipakai untuk semua input & tampilan tanggal |
| `tests/e2e` | Tes end-to-end |

## Aturan penting

- **Waktu selalu WIB.** Server (Vercel) berjalan di UTC, jadi jangan pakai `getHours()`, `setHours()`, dan sejenisnya untuk tanggal event. Pakai helper di `utils/date.ts`.
- **Setelah mengubah `prisma/schema.prisma`:** jalankan `npm run migrate:push` (atau `npx prisma generate` kalau database sudah diubah), lalu **restart `npm run dev`**. Prisma client disimpan di memori saat development, jadi server lama tidak mengenal perubahan schema.
- **Absensi** hanya terbuka kalau event aktif dan hari ini (WIB) berada di antara hari pelaksanaan dan hari selesai event.
- **Hak akses:** menu Account hanya untuk SuperAdmin dan Admin. Hanya SuperAdmin yang bisa membuat atau mengubah akun SuperAdmin, dan tidak ada yang bisa mengubah role/status akunnya sendiri.

## Tes

Tes end-to-end berjalan terhadap server yang menyala dan database di `DATABASE_URL`. Detail setup ada di [`tests/e2e/README.md`](tests/e2e/README.md).

```bash
npm run dev        # terminal 1
npm run test:e2e   # terminal 2
```

## Deploy

Di-deploy ke Vercel. Kalau `prisma/schema.prisma` berubah, terapkan ke database dengan `npm run migrate:push` sebelum atau bersamaan dengan deploy.
