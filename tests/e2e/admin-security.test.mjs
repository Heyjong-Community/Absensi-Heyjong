// Tes end-to-end: keamanan & alur CRUD admin.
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
  getSession,
  login,
  requireEnv,
  submitPlainForm,
} from './helpers.mjs';

const RUN = `${TEST_PREFIX}${Date.now()}`;
const slug = (s) => `${RUN}-${s}`.toLowerCase();

const db = createDb();
let adminCookie;
const actions = {};

before(async () => {
  await db.connect();
  await cleanupTestData(db); // sisa run sebelumnya yang gagal di tengah jalan

  adminCookie = await login(requireEnv('E2E_ADMIN_USERNAME'), requireEnv('E2E_ADMIN_PASSWORD'));
  const session = await getSession(adminCookie);
  assert.ok(
    ['SuperAdmin', 'Admin'].includes(session?.user?.role),
    `Login admin gagal atau role bukan SuperAdmin/Admin (cek E2E_ADMIN_* dan server di ${BASE_URL})`,
  );

  actions.addEvent = await getActionId('actionAddNewEvent', '/activity/add', adminCookie);
  actions.addMember = await getActionId('actionAddMemberHeyjong', '/member/add', adminCookie);
  actions.addAccount = await getActionId('actionNewAccessAccount', '/account/add', adminCookie);
});

after(async () => {
  await cleanupTestData(db);
  await db.end();
});

const eventFields = (name) => ({
  nama: `${RUN}-${name}`,
  slug: slug(name),
  tanggalPelaksanaan: '2026-12-20T10:00',
  tanggalSelesai: '2026-12-20T12:00',
  lokasi: 'Lokasi tes',
  deskripsi: 'dibuat oleh tes otomatis',
});

describe('Tanpa login', () => {
  test('/api/account sudah dihapus (404)', async () => {
    const get = await fetch(`${BASE_URL}/api/account`);
    const post = await fetch(`${BASE_URL}/api/account`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nama: `${RUN}-api`, username: slug('api'), password: 'x', role: 'SuperAdmin' }),
    });
    assert.equal(get.status, 404);
    assert.equal(post.status, 404);
  });

  for (const path of ['/dashboard', '/activity', '/member', '/account', '/absensi']) {
    test(`${path} diarahkan ke /login`, async () => {
      const res = await fetch(`${BASE_URL}${path}`, { redirect: 'manual' });
      assert.equal(res.status, 307);
      assert.equal(res.headers.get('location'), '/login');
    });
  }

  test('server action admin tidak bisa dipanggil (tidak ada data tertulis)', async () => {
    const calls = [
      [actions.addEvent, eventFields('anon')],
      [actions.addMember, { namaLengkap: `${RUN}-anon`, panggilan: 'anon', gender: 'LakiLaki', status: 'Member' }],
      [actions.addAccount, { nama: `${RUN}-anon`, username: slug('anon'), password: 'x', role: 'SuperAdmin', status: 'Aktif' }],
    ];
    // Dikirim ke path publik dan path admin, tanpa cookie.
    for (const path of ['/', '/activity/add']) {
      for (const [id, fields] of calls) await callStateAction(path, id, fields);
    }
    const { rows } = await db.query(
      `select (select count(*) from "Event" where nama = $1)::int
            + (select count(*) from "Member" where "namaLengkap" = $1)::int
            + (select count(*) from "User" where nama = $1)::int as total`,
      [`${RUN}-anon`],
    );
    assert.equal(rows[0].total, 0);
  });
});

describe('Login sebagai admin', () => {
  let eventId;
  let memberId;

  test('semua halaman admin terbuka', async () => {
    for (const path of ['/dashboard', '/activity', '/member', '/account', '/absensi']) {
      const res = await fetch(`${BASE_URL}${path}`, { redirect: 'manual', headers: { cookie: adminCookie } });
      assert.equal(res.status, 200, `${path} status ${res.status}`);
    }
  });

  test('tambah event tersimpan & redirect ke /activity', async () => {
    const res = await callStateAction('/activity/add', actions.addEvent, eventFields('event'), adminCookie);
    const { rows } = await db.query('select id from "Event" where nama = $1', [`${RUN}-event`]);
    assert.equal(rows.length, 1, `event tidak tersimpan: ${res.body.slice(0, 200)}`);
    assert.match(res.redirect ?? '', /^\/activity/);
    eventId = rows[0].id;
  });

  test('validasi tambah event: field kosong ditolak', async () => {
    const res = await callStateAction('/activity/add', actions.addEvent, { nama: `${RUN}-invalid` }, adminCookie);
    assert.match(res.body, /Semua field harus diisi/);
    const { rows } = await db.query('select id from "Event" where nama = $1', [`${RUN}-invalid`]);
    assert.equal(rows.length, 0);
  });

  test('edit event tersimpan & redirect ke /activity tanpa error', async (t) => {
    if (!eventId) return t.skip('event belum terbuat');
    const res = await submitPlainForm(`/activity/edit/${eventId}`, adminCookie, {
      ...eventFields('event'),
      eventId,
      nama: `${RUN}-event-edit`,
      lokasi: 'Lokasi baru',
    });
    const { rows } = await db.query('select nama, lokasi from "Event" where id = $1', [eventId]);
    assert.equal(rows[0].nama, `${RUN}-event-edit`);
    assert.equal(rows[0].lokasi, 'Lokasi baru');
    assert.equal(res.status, 303, `status ${res.status} (bukan redirect, kemungkinan error)`);
    assert.match(res.location ?? '', /^\/activity/);
  });

  test('tambah member tersimpan & redirect ke /member', async () => {
    const res = await callStateAction(
      '/member/add',
      actions.addMember,
      { namaLengkap: `${RUN}-member`, panggilan: 'tes', gender: 'Perempuan', status: 'Member' },
      adminCookie,
    );
    const { rows } = await db.query('select id from "Member" where "namaLengkap" = $1', [`${RUN}-member`]);
    assert.equal(rows.length, 1, `member tidak tersimpan: ${res.body.slice(0, 200)}`);
    assert.match(res.redirect ?? '', /^\/member/);
    memberId = rows[0].id;
  });

  test('edit member tersimpan & redirect ke /member tanpa error', async (t) => {
    if (!memberId) return t.skip('member belum terbuat');
    const res = await submitPlainForm(`/member/edit/${memberId}`, adminCookie, {
      memberId,
      namaLengkap: `${RUN}-member-edit`,
      panggilan: 'tes2',
      gender: 'Perempuan',
      status: 'Volunteer',
    });
    const { rows } = await db.query('select "namaLengkap", status from "Member" where id = $1', [memberId]);
    assert.equal(rows[0].namaLengkap, `${RUN}-member-edit`);
    assert.equal(rows[0].status, 'Volunteer');
    assert.equal(res.status, 303, `status ${res.status} (bukan redirect, kemungkinan error)`);
    assert.match(res.location ?? '', /^\/member/);
  });
});

describe('Pembatasan role (akun Pengurus)', () => {
  const username = slug('pengurus');
  const password = 'tes-pengurus-123';
  let pengurusCookie;

  before(async () => {
    const res = await callStateAction(
      '/account/add',
      actions.addAccount,
      { nama: `${RUN}-pengurus`, username, password, role: 'Pengurus', status: 'Aktif' },
      adminCookie,
    );
    assert.match(res.redirect ?? '', /^\/account/, `gagal membuat akun Pengurus: ${res.body.slice(0, 200)}`);
    pengurusCookie = await login(username, password);
  });

  test('bisa login sebagai Pengurus', async () => {
    const session = await getSession(pengurusCookie);
    assert.equal(session?.user?.role, 'Pengurus');
  });

  test('bisa buka /dashboard', async () => {
    const res = await fetch(`${BASE_URL}/dashboard`, { redirect: 'manual', headers: { cookie: pengurusCookie } });
    assert.equal(res.status, 200);
  });

  test('buka /account diarahkan ke /dashboard', async () => {
    const res = await fetch(`${BASE_URL}/account`, { redirect: 'manual', headers: { cookie: pengurusCookie } });
    assert.equal(res.status, 307);
    assert.equal(res.headers.get('location'), '/dashboard');
  });

  test('tidak bisa membuat akun lewat server action', async () => {
    for (const path of ['/dashboard', '/account/add']) {
      await callStateAction(
        path,
        actions.addAccount,
        { nama: `${RUN}-escalate`, username: slug('escalate'), password: 'x', role: 'SuperAdmin', status: 'Aktif' },
        pengurusCookie,
      );
    }
    const { rows } = await db.query('select id from "User" where nama = $1', [`${RUN}-escalate`]);
    assert.equal(rows.length, 0);
  });
});

describe('Validasi pembuatan akun', () => {
  const accountFields = (key, overrides = {}) => ({
    nama: `${RUN}-${key}`,
    username: slug(key),
    password: 'tes-akun-123',
    role: 'Pengurus',
    status: 'Aktif',
    ...overrides,
  });
  const userCount = async (key) =>
    (await db.query('select count(*)::int as n from "User" where nama = $1', [`${RUN}-${key}`])).rows[0].n;

  test('role yang tidak ada ditolak', async () => {
    const res = await callStateAction('/account/add', actions.addAccount, accountFields('role-aneh', { role: 'Raja' }), adminCookie);
    assert.match(res.body, /Role tidak valid/);
    assert.equal(await userCount('role-aneh'), 0);
  });

  test('status yang tidak ada ditolak', async () => {
    const res = await callStateAction('/account/add', actions.addAccount, accountFields('status-aneh', { status: 'Hapus' }), adminCookie);
    assert.match(res.body, /Status tidak valid/);
    assert.equal(await userCount('status-aneh'), 0);
  });

  test('password kurang dari 6 karakter ditolak', async () => {
    const res = await callStateAction('/account/add', actions.addAccount, accountFields('pendek', { password: '123' }), adminCookie);
    assert.match(res.body, /Password minimal 6 karakter/);
    assert.equal(await userCount('pendek'), 0);
  });

  test('username dengan spasi ditolak', async () => {
    const res = await callStateAction('/account/add', actions.addAccount, accountFields('spasi', { username: 'ada spasi' }), adminCookie);
    assert.match(res.body, /tidak boleh mengandung spasi/);
    assert.equal(await userCount('spasi'), 0);
  });

  test('username yang sudah dipakai ditolak (tanpa membedakan huruf besar/kecil)', async () => {
    const username = requireEnv('E2E_ADMIN_USERNAME').toUpperCase();
    const res = await callStateAction('/account/add', actions.addAccount, accountFields('dobel', { username }), adminCookie);
    assert.match(res.body, /Username sudah dipakai/);
    assert.equal(await userCount('dobel'), 0);
  });

  describe('sebagai Admin', () => {
    let adminRoleCookie;

    before(async () => {
      const password = 'tes-admin-123';
      const res = await callStateAction(
        '/account/add',
        actions.addAccount,
        accountFields('admin', { role: 'Admin', password }),
        adminCookie,
      );
      assert.match(res.redirect ?? '', /^\/account/, `gagal membuat akun Admin: ${res.body.slice(0, 200)}`);
      adminRoleCookie = await login(slug('admin'), password);
      assert.equal((await getSession(adminRoleCookie))?.user?.role, 'Admin');
    });

    test('Admin tidak bisa membuat akun SuperAdmin', async () => {
      const res = await callStateAction(
        '/account/add',
        actions.addAccount,
        accountFields('admin-to-super', { role: 'SuperAdmin' }),
        adminRoleCookie,
      );
      assert.match(res.body, /tidak boleh membuat akun dengan role SuperAdmin/);
      assert.equal(await userCount('admin-to-super'), 0);
    });

    test('Admin bisa membuat akun Pengurus', async () => {
      const res = await callStateAction('/account/add', actions.addAccount, accountFields('admin-to-staff'), adminRoleCookie);
      assert.match(res.redirect ?? '', /^\/account/, res.body.slice(0, 200));
      assert.equal(await userCount('admin-to-staff'), 1);
    });
  });
});
