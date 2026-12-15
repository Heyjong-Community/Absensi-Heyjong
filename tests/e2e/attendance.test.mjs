// Tes end-to-end: halaman & proses absensi, serta validasi tanggal/slug event.
// Jalankan dengan dev server menyala:  npm run test:e2e   (lihat tests/e2e/README.md)
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  BASE_URL,
  TEST_PREFIX,
  callStateAction,
  cleanupTestData,
  createDb,
  getActionId,
  getSession,
  login,
  requireEnv,
  submitPlainForm,
} from './helpers.mjs';

const RUN = `${TEST_PREFIX}${Date.now()}-absen`;
const DAY_MS = 24 * 60 * 60 * 1000;

const db = createDb();
const events = {};
let addAttendanceId;

/** Buat event langsung di database supaya tanggalnya bisa diatur persis. */
async function insertEvent(key, { start, end = start, isActive = true }) {
  const id = randomUUID();
  const slug = `${RUN}-${key}`.toLowerCase();
  await db.query(
    `insert into "Event" (id, nama, slug, "tanggalPelaksanaan", "tanggalSelesai", "isActive", "updatedAt")
     values ($1, $2, $3, $4, $5, $6, now())`,
    [id, `${RUN}-${key}`, slug, start, end, isActive],
  );
  events[key] = { id, slug };
}

const attend = (eventId, nama, status = 'Volunteer') =>
  callStateAction(`/attendance/${events.today.slug}`, addAttendanceId, { eventId, nama, status });

const countAttendance = async (eventId) =>
  (await db.query('select count(*)::int as n from "Attendance" where "eventId" = $1', [eventId])).rows[0].n;

before(async () => {
  await db.connect();
  const now = Date.now();
  await insertEvent('today', { start: new Date(now), end: new Date(now + 60 * 60 * 1000) });
  await insertEvent('past', { start: new Date(now - 3 * DAY_MS) });
  await insertEvent('future', { start: new Date(now + 3 * DAY_MS) });
  await insertEvent('inactive', { start: new Date(now), isActive: false });
  // Event 3 hari: mulai kemarin, selesai besok -> hari ini masih terbuka.
  await insertEvent('multiday', { start: new Date(now - DAY_MS), end: new Date(now + DAY_MS) });

  addAttendanceId = await getActionId('actionAddAttendance', `/attendance/${events.today.slug}`);
});

after(async () => {
  await cleanupTestData(db);
  await db.end();
});

describe('Halaman absen', () => {
  test('slug yang tidak ada -> 404', async () => {
    const res = await fetch(`${BASE_URL}/attendance/${RUN.toLowerCase()}-tidak-ada`);
    assert.equal(res.status, 404);
  });

  test('halaman QR dengan slug yang tidak ada -> 404', async () => {
    const res = await fetch(`${BASE_URL}/attendance/qr/${RUN.toLowerCase()}-tidak-ada`);
    assert.equal(res.status, 404);
  });

  for (const [key, expectOpen] of [
    ['today', true],
    ['multiday', true],
    ['past', false],
    ['future', false],
    ['inactive', false],
  ]) {
    test(`event ${key}: form absen ${expectOpen ? 'tampil' : 'diganti pesan "Absensi ditutup"'}`, async () => {
      const res = await fetch(`${BASE_URL}/attendance/${events[key].slug}`);
      const html = await res.text();
      assert.equal(res.status, 200);
      assert.equal(html.includes('Catat Kehadiran'), expectOpen, 'tombol form');
      assert.equal(html.includes('Absensi ditutup'), !expectOpen, 'pesan ditutup');
    });
  }
});

describe('Proses absen', () => {
  test('absen di event hari ini berhasil & redirect ke /success', async () => {
    const res = await attend(events.today.id, `${RUN}-Budi Santoso`);
    assert.match(res.redirect ?? '', /^\/success/, res.body.slice(0, 200));
    const { rows } = await db.query('select nama from "Attendance" where "eventId" = $1', [events.today.id]);
    assert.deepEqual(rows.map((r) => r.nama), [`${RUN}-Budi Santoso`]);
  });

  test('nama dirapikan (spasi berlebih dihapus)', async () => {
    const res = await attend(events.today.id, `   ${RUN}-Siti    Aminah  `);
    assert.match(res.redirect ?? '', /^\/success/, res.body.slice(0, 200));
    const { rows } = await db.query('select nama from "Attendance" where "eventId" = $1 and nama like $2', [
      events.today.id,
      '%Siti%',
    ]);
    assert.deepEqual(rows.map((r) => r.nama), [`${RUN}-Siti Aminah`]);
  });

  test('absen ganda ditolak, walau beda huruf besar/kecil & spasi', async () => {
    const res = await attend(events.today.id, `  ${RUN.toLowerCase()}-budi   SANTOSO `);
    assert.match(res.body, /sudah tercatat hadir/);
    assert.equal(await countAttendance(events.today.id), 2);
  });

  test('absen di event multi-hari yang sedang berlangsung berhasil', async () => {
    const res = await attend(events.multiday.id, `${RUN}-Budi Santoso`);
    assert.match(res.redirect ?? '', /^\/success/, res.body.slice(0, 200));
  });

  for (const [key, message] of [
    ['past', /sudah berakhir/],
    ['future', /baru dibuka pada hari event/],
    ['inactive', /sedang ditutup/],
  ]) {
    test(`absen di event ${key} ditolak server`, async () => {
      const res = await attend(events[key].id, `${RUN}-Budi Santoso`);
      assert.match(res.body, message);
      assert.equal(await countAttendance(events[key].id), 0);
    });
  }

  test('event yang tidak ada ditolak', async () => {
    const res = await attend(randomUUID(), `${RUN}-Budi Santoso`);
    assert.match(res.body, /Event tidak ditemukan/);
  });

  test('status kehadiran yang tidak valid ditolak', async () => {
    const res = await attend(events.today.id, `${RUN}-Hacker`, 'SuperAdmin');
    assert.match(res.body, /Status kehadiran tidak valid/);
    assert.equal(await countAttendance(events.today.id), 2);
  });
});

describe('Validasi event (admin)', () => {
  let adminCookie;
  let addEventId;

  before(async () => {
    adminCookie = await login(requireEnv('E2E_ADMIN_USERNAME'), requireEnv('E2E_ADMIN_PASSWORD'));
    assert.ok((await getSession(adminCookie))?.user, 'login admin gagal');
    addEventId = await getActionId('actionAddNewEvent', '/activity/add', adminCookie);
  });

  const fields = (key, overrides = {}) => ({
    nama: `${RUN}-${key}`,
    slug: `${RUN}-${key}`.toLowerCase(),
    tanggalPelaksanaan: '2026-12-20T10:00',
    tanggalSelesai: '2026-12-20T12:00',
    ...overrides,
  });

  test('jam dari form disimpan sebagai WIB (10:00 WIB = 03:00 UTC)', async () => {
    const res = await callStateAction('/activity/add', addEventId, fields('wib'), adminCookie);
    assert.match(res.redirect ?? '', /^\/activity/, res.body.slice(0, 200));
    const { rows } = await db.query('select "tanggalPelaksanaan", "tanggalSelesai" from "Event" where nama = $1', [
      `${RUN}-wib`,
    ]);
    assert.equal(rows[0].tanggalPelaksanaan.toISOString(), '2026-12-20T03:00:00.000Z');
    assert.equal(rows[0].tanggalSelesai.toISOString(), '2026-12-20T05:00:00.000Z');
  });

  test('halaman edit menampilkan jam WIB yang sama dengan yang diinput', async () => {
    const { rows } = await db.query('select id from "Event" where nama = $1', [`${RUN}-wib`]);
    const html = await (await fetch(`${BASE_URL}/activity/edit/${rows[0].id}`, { headers: { cookie: adminCookie } })).text();
    assert.match(html, /value="2026-12-20T10:00"/);
    assert.match(html, /value="2026-12-20T12:00"/);
  });

  test('edit event: jam tetap WIB setelah disimpan ulang', async () => {
    const { rows } = await db.query('select id from "Event" where nama = $1', [`${RUN}-wib`]);
    const res = await submitPlainForm(`/activity/edit/${rows[0].id}`, adminCookie, {
      ...fields('wib'),
      eventId: rows[0].id,
      tanggalPelaksanaan: '2026-12-20T19:30',
      tanggalSelesai: '2026-12-20T21:00',
    });
    assert.equal(res.status, 303);
    const after = (await db.query('select "tanggalPelaksanaan" from "Event" where id = $1', [rows[0].id])).rows[0];
    assert.equal(after.tanggalPelaksanaan.toISOString(), '2026-12-20T12:30:00.000Z');
  });

  test('tanggal selesai sebelum tanggal pelaksanaan ditolak', async () => {
    const res = await callStateAction(
      '/activity/add',
      addEventId,
      fields('mundur', { tanggalPelaksanaan: '2026-12-20T12:00', tanggalSelesai: '2026-12-20T10:00' }),
      adminCookie,
    );
    assert.match(res.body, /Tanggal selesai tidak boleh sebelum tanggal pelaksanaan/);
    const { rows } = await db.query('select id from "Event" where nama = $1', [`${RUN}-mundur`]);
    assert.equal(rows.length, 0);
  });

  test('slug yang sudah dipakai ditolak', async () => {
    const res = await callStateAction(
      '/activity/add',
      addEventId,
      fields('slug-dobel', { slug: events.today.slug }),
      adminCookie,
    );
    assert.match(res.body, /Slug sudah dipakai/);
    const { rows } = await db.query('select id from "Event" where nama = $1', [`${RUN}-slug-dobel`]);
    assert.equal(rows.length, 0);
  });

  test('edit event ke slug milik event lain ditolak', async () => {
    const { rows } = await db.query('select id, slug from "Event" where nama = $1', [`${RUN}-wib`]);
    const res = await submitPlainForm(`/activity/edit/${rows[0].id}`, adminCookie, {
      ...fields('wib'),
      eventId: rows[0].id,
      slug: events.today.slug,
    });
    assert.notEqual(res.status, 303, 'seharusnya tidak redirect (gagal)');
    const after = (await db.query('select slug from "Event" where id = $1', [rows[0].id])).rows[0];
    assert.equal(after.slug, rows[0].slug);
  });
});
