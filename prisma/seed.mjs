// Membuat akun SuperAdmin pertama. Jalankan: npm run db:seed  (atau: npx prisma db seed)
//
// Butuh env (isi di .env):
//   SEED_ADMIN_USERNAME, SEED_ADMIN_PASSWORD, dan opsional SEED_ADMIN_NAMA
//
// Aman dijalankan berulang: kalau username sudah ada, akun itu tidak diubah.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { genSaltSync, hashSync } from 'bcrypt-ts';
import pg from 'pg';

const username = process.env.SEED_ADMIN_USERNAME?.trim();
const password = process.env.SEED_ADMIN_PASSWORD ?? '';
const nama = process.env.SEED_ADMIN_NAMA?.trim() || 'Super Admin';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL belum di-set.');
  process.exit(1);
}
if (!username || /\s/.test(username)) {
  console.error('SEED_ADMIN_USERNAME belum di-set atau mengandung spasi.');
  process.exit(1);
}
if (password.length < 6) {
  console.error('SEED_ADMIN_PASSWORD minimal 6 karakter.');
  process.exit(1);
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

try {
  const existing = await db.query('select id, role, status from "User" where lower(username) = lower($1)', [username]);
  if (existing.rows.length > 0) {
    const { role, status } = existing.rows[0];
    console.log(`Akun "${username}" sudah ada (role ${role}, status ${status}). Tidak ada yang diubah.`);
  } else {
    await db.query(
      `insert into "User" (id, nama, username, password, role, status, "createdAt", "updatedAt")
       values ($1, $2, $3, $4, 'SuperAdmin', 'Aktif', now(), now())`,
      [randomUUID(), nama, username, hashSync(password, genSaltSync(10))],
    );
    console.log(`Akun SuperAdmin "${username}" berhasil dibuat.`);
  }
} finally {
  await db.end();
}
