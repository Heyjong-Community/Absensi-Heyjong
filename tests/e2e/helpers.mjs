import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

export const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

/** Prefix untuk semua data tes, supaya mudah dikenali dan dibersihkan. */
export const TEST_PREFIX = 'TEST-E2E-';

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Env ${name} belum di-set (isi di .env, lihat tests/e2e/README.md)`);
  return value;
}

export function createDb() {
  return new pg.Client({ connectionString: requireEnv('DATABASE_URL') });
}

/** Login lewat endpoint NextAuth credentials, mengembalikan string cookie sesi. */
export async function login(username, password) {
  const jar = new Map();
  const keep = (res) => {
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const i = kv.indexOf('=');
      jar.set(kv.slice(0, i), kv.slice(i + 1));
    }
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

  let res = await fetch(`${BASE_URL}/api/auth/csrf`);
  keep(res);
  const { csrfToken } = await res.json();

  res = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
    method: 'POST',
    redirect: 'manual',
    headers: { cookie: cookie(), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrfToken, username, password, callbackUrl: `${BASE_URL}/dashboard` }),
  });
  keep(res);
  return cookie();
}

export async function getSession(cookie) {
  const res = await fetch(`${BASE_URL}/api/auth/session`, { headers: { cookie } });
  return res.json();
}

/**
 * Cari ID server action dari manifest Next.js (dev atau build production).
 * Halaman yang memakai action dibuka dulu supaya sudah ter-compile di mode dev.
 * Catatan: server harus berjalan dari folder project ini.
 */
export async function getActionId(exportedName, pagePath, cookie) {
  await fetch(`${BASE_URL}${pagePath}`, { headers: { cookie } });
  const candidates = ['.next/dev/server/server-reference-manifest.json', '.next/server/server-reference-manifest.json'];
  for (const rel of candidates) {
    const file = path.resolve(rel);
    if (!fs.existsSync(file)) continue;
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const [id, entry] of Object.entries(manifest.node ?? {})) {
      if (entry.exportedName === exportedName) return id;
    }
  }
  throw new Error(`Server action ${exportedName} tidak ditemukan di manifest .next`);
}

/**
 * Panggil server action berbentuk (prevState, formData), seperti yang dilakukan useActionState di browser.
 * Field FormData dikirim dulu, root '0' paling akhir (decoder React memproses '0' begitu diterima).
 */
export async function callStateAction(pagePath, actionId, fields, cookie) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(`1_${k}`, v);
  fd.append('0', JSON.stringify([{ success: false, error: null }, '$K1']));

  const res = await fetch(`${BASE_URL}${pagePath}`, {
    method: 'POST',
    redirect: 'manual',
    body: fd,
    headers: { 'Next-Action': actionId, Accept: 'text/x-component', ...(cookie ? { cookie } : {}) },
  });
  return { status: res.status, redirect: res.headers.get('x-action-redirect'), body: await res.text() };
}

/** Submit <form action={serverAction}> biasa tanpa JavaScript (progressive enhancement), seperti halaman edit. */
export async function submitPlainForm(pagePath, cookie, fields) {
  const html = await (await fetch(`${BASE_URL}${pagePath}`, { headers: { cookie } })).text();
  const match = html.match(/name="(\$ACTION_ID_[0-9a-f]+)"/);
  if (!match) throw new Error(`Form server action tidak ditemukan di ${pagePath}`);

  const fd = new FormData();
  fd.append(match[1], '');
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);

  const res = await fetch(`${BASE_URL}${pagePath}`, { method: 'POST', redirect: 'manual', body: fd, headers: { cookie } });
  return { status: res.status, location: res.headers.get('location'), body: await res.text() };
}

/** Hapus semua data tes (berawalan TEST_PREFIX) dari database. */
export async function cleanupTestData(db) {
  const like = `${TEST_PREFIX}%`;
  await db.query('delete from "Attendance" where nama like $1', [like]);
  await db.query('delete from "Attendance" where "eventId" in (select id from "Event" where nama like $1)', [like]);
  await db.query('delete from "Event" where nama like $1', [like]);
  await db.query('delete from "Member" where "namaLengkap" like $1', [like]);
  await db.query('delete from "User" where nama like $1', [like]);
}
