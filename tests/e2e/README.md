# Tes end-to-end

Tes ini memanggil aplikasi yang sedang berjalan lewat HTTP: login, membuka halaman admin, dan memanggil server action untuk tambah/edit event, member, dan akun. Hasilnya dicek langsung ke database.

## Setup (sekali saja)

Tambahkan ke `.env`:

```env
E2E_ADMIN_USERNAME=<username akun SuperAdmin/Admin>
E2E_ADMIN_PASSWORD=<password akun tersebut>
# opsional, default http://localhost:3000
# E2E_BASE_URL=http://localhost:3000
```

## Menjalankan

1. Nyalakan server dari folder project ini: `npm run dev`
2. Di terminal lain: `npm run test:e2e`

## Data tes

- Semua data yang dibuat tes bernama `TEST-E2E-...` (event, member, dan satu akun Pengurus sementara).
- Data itu dihapus otomatis di akhir tes, dan juga di awal tes kalau ada sisa dari run sebelumnya yang gagal.
- Tes menulis ke database yang ada di `DATABASE_URL`. Kalau itu database production, sebaiknya pakai database terpisah untuk testing.
