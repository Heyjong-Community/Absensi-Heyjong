// Tes end-to-end: target peserta event (Semua / Pengurus / Manajemen).
// Jalankan dengan dev server menyala:  npm run test:e2e   (lihat tests/e2e/README.md)
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_URL,
  TEST_PREFIX,
  callStateAction,
  cleanupTestData,
  createDb,
  getActionId,
  login,
  requireEnv,
  submitPlainForm,
} from './helpers.mjs';

const RUN = `${TEST_PREFIX}${Date.now()}-target`;
const db = createDb();
let cookie;
let addEventId;

const fields = (key, overrides = {}) => ({
  nama: `${RUN}-${key}`,
  slug: `${RUN}-${key}`.toLowerCase(),
  tanggalPelaksanaan: '2026-12-20T10:00',
  tanggalSelesai: '2026-12-20T12:00',
  ...overrides,
});
const getEvent = async (key) => (await db.query('select id, target from "Event" where nama = $1', [`${RUN}-${key}`])).rows[0];

before(async () => {
  await db.connect();
  cookie = await login(requireEnv('E2E_ADMIN_USERNAME'), requireEnv('E2E_ADMIN_PASSWORD'));
  addEventId = await getActionId('actionAddNewEvent', '/activity/add', cookie);
});

after(async () => {
  await cleanupTestData(db);
  await db.end();
});

describe('Target peserta event', () => {
  test('form tambah event punya pilihan target peserta', async () => {
    const html = await (await fetch(`${BASE_URL}/activity/add`, { headers: { cookie } })).text();
    assert.ok(html.includes('Target Peserta'));
  });

  test('tanpa field target -> default Semua', async () => {
    const res = await callStateAction('/activity/add', addEventId, fields('default'), cookie);
    assert.match(res.redirect ?? '', /^\/activity/, res.body.slice(0, 200));
    assert.equal((await getEvent('default')).target, 'Semua');
  });

  test('target Pengurus tersimpan', async () => {
    const res = await callStateAction('/activity/add', addEventId, fields('pengurus', { target: 'Pengurus' }), cookie);
    assert.match(res.redirect ?? '', /^\/activity/, res.body.slice(0, 200));
    assert.equal((await getEvent('pengurus')).target, 'Pengurus');
  });

  test('target tidak valid ditolak', async () => {
    const res = await callStateAction('/activity/add', addEventId, fields('aneh', { target: 'Volunteer' }), cookie);
    assert.match(res.body, /Target peserta tidak valid/);
    assert.equal(await getEvent('aneh'), undefined);
  });

  test('edit event: target bisa diubah ke Manajemen', async () => {
    const { id } = await getEvent('pengurus');
    const res = await submitPlainForm(`/activity/edit/${id}`, cookie, { ...fields('pengurus'), eventId: id, target: 'Manajemen' });
    assert.equal(res.status, 303);
    assert.equal((await getEvent('pengurus')).target, 'Manajemen');
  });

  test('tabel event menampilkan kolom target', async () => {
    const html = await (await fetch(`${BASE_URL}/activity`, { headers: { cookie } })).text();
    assert.ok(html.includes('Manajemen saja'));
  });
});
