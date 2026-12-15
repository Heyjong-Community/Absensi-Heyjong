// Tes end-to-end: edit akun akses dashboard.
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
} from './helpers.mjs';

const RUN = `${TEST_PREFIX}${Date.now()}-akun`;
const uname = (key) => `${RUN}-${key}`.toLowerCase();
const PASSWORD = 'tes-akun-123';

const db = createDb();
let superCookie;
let superId;
const actions = {};
const accounts = {};

async function createAccount(key, role, cookie = superCookie) {
  const res = await callStateAction(
    '/account/add',
    actions.addAccount,
    { nama: `${RUN}-${key}`, username: uname(key), password: PASSWORD, role, status: 'Aktif' },
    cookie,
  );
  assert.match(res.redirect ?? '', /^\/account/, `gagal membuat akun ${key}: ${res.body.slice(0, 200)}`);
  const { rows } = await db.query('select id from "User" where username = $1', [uname(key)]);
  accounts[key] = rows[0].id;
  return rows[0].id;
}

const getUser = async (id) =>
  (await db.query('select nama, username, role, status, password from "User" where id = $1', [id])).rows[0];

function editFields(id, user, overrides = {}) {
  return { accountId: id, nama: user.nama, username: user.username, password: '', role: user.role, status: user.status, ...overrides };
}

async function edit(id, overrides, cookie = superCookie) {
  const user = await getUser(id);
  return callStateAction(`/account/edit/${id}`, actions.updateAccount, editFields(id, user, overrides), cookie);
}

before(async () => {
  await db.connect();
  superCookie = await login(requireEnv('E2E_ADMIN_USERNAME'), requireEnv('E2E_ADMIN_PASSWORD'));
  const session = await getSession(superCookie);
  assert.equal(session?.user?.role, 'SuperAdmin', 'E2E_ADMIN_* harus akun SuperAdmin untuk tes ini');
  superId = session.user.id;
  assert.ok(superId, 'session.user.id kosong');

  actions.addAccount = await getActionId('actionNewAccessAccount', '/account/add', superCookie);
  await createAccount('staff', 'Pengurus');
  actions.updateAccount = await getActionId('actionUpdateAccessAccount', `/account/edit/${accounts.staff}`, superCookie);
});

after(async () => {
  await cleanupTestData(db);
  await db.end();
});

describe('Halaman akun', () => {
  test('tabel akun punya tombol edit', async () => {
    const html = await (await fetch(`${BASE_URL}/account`, { headers: { cookie: superCookie } })).text();
    assert.ok(html.includes(`/account/edit/${accounts.staff}`));
  });

  test('halaman edit menampilkan form dengan data akun', async () => {
    const html = await (await fetch(`${BASE_URL}/account/edit/${accounts.staff}`, { headers: { cookie: superCookie } })).text();
    assert.ok(html.includes('Simpan Perubahan'));
    assert.ok(html.includes(`value="${uname('staff')}"`));
  });

  test('akun yang tidak ada -> 404', async () => {
    const res = await fetch(`${BASE_URL}/account/edit/00000000-0000-0000-0000-000000000000`, { headers: { cookie: superCookie } });
    assert.equal(res.status, 404);
  });
});

describe('Edit akun sebagai SuperAdmin', () => {
  test('ubah nama, username, dan role tersimpan; password lama tetap berlaku', async () => {
    const before = await getUser(accounts.staff);
    const res = await edit(accounts.staff, { nama: `${RUN}-staff-edit`, username: uname('staff-edit'), role: 'Pengurus' });
    assert.match(res.redirect ?? '', /^\/account/, res.body.slice(0, 200));
    const after = await getUser(accounts.staff);
    assert.equal(after.nama, `${RUN}-staff-edit`);
    assert.equal(after.username, uname('staff-edit'));
    assert.equal(after.role, 'Pengurus');
    assert.equal(after.password, before.password, 'password tidak boleh berubah kalau field dikosongkan');
    assert.equal((await getSession(await login(uname('staff-edit'), PASSWORD)))?.user?.role, 'Pengurus');
  });

  test('ganti password: password baru bisa dipakai login, password lama tidak', async () => {
    const res = await edit(accounts.staff, { password: 'password-baru-123' });
    assert.match(res.redirect ?? '', /^\/account/, res.body.slice(0, 200));
    assert.ok((await getSession(await login(uname('staff-edit'), 'password-baru-123')))?.user);
    assert.equal((await getSession(await login(uname('staff-edit'), PASSWORD)))?.user, undefined);
  });

  test('password baru kurang dari 6 karakter ditolak', async () => {
    const res = await edit(accounts.staff, { password: '123' });
    assert.match(res.body, /Password minimal 6 karakter/);
  });

  test('username milik akun lain ditolak', async () => {
    const res = await edit(accounts.staff, { username: requireEnv('E2E_ADMIN_USERNAME').toUpperCase() });
    assert.match(res.body, /Username sudah dipakai/);
    assert.equal((await getUser(accounts.staff)).username, uname('staff-edit'));
  });

  test('role tidak valid ditolak', async () => {
    const res = await edit(accounts.staff, { role: 'Raja' });
    assert.match(res.body, /Role tidak valid/);
  });

  for (const removed of ['Staff', 'Member', 'Volunteer']) {
    test(`role ${removed} sudah tidak bisa dipakai`, async () => {
      const res = await edit(accounts.staff, { role: removed });
      assert.match(res.body, /Role tidak valid/);
    });
  }

  test('tidak bisa mengubah role/status akun sendiri', async () => {
    const res = await edit(superId, { status: 'NonAktif' });
    assert.match(res.body, /tidak bisa mengubah role atau status akunmu sendiri/);
    assert.equal((await getUser(superId)).status, 'Aktif');
  });
});

describe('Edit akun sebagai Admin', () => {
  let adminCookie;

  before(async () => {
    await createAccount('admin', 'Admin');
    adminCookie = await login(uname('admin'), PASSWORD);
    assert.equal((await getSession(adminCookie))?.user?.role, 'Admin');
  });

  test('tidak bisa membuka form edit akun SuperAdmin', async () => {
    const html = await (await fetch(`${BASE_URL}/account/edit/${superId}`, { headers: { cookie: adminCookie } })).text();
    assert.ok(html.includes('tidak punya akses'));
    assert.ok(!html.includes('Simpan Perubahan'));
  });

  test('tidak bisa mengubah akun SuperAdmin lewat server action', async () => {
    const before = await getUser(superId);
    const res = await edit(superId, { nama: `${RUN}-hacked` }, adminCookie);
    assert.match(res.body, /tidak boleh mengubah akun dengan role SuperAdmin/);
    assert.equal((await getUser(superId)).nama, before.nama);
  });

  test('tidak bisa menjadikan akun lain SuperAdmin', async () => {
    const res = await edit(accounts.staff, { role: 'SuperAdmin' }, adminCookie);
    assert.match(res.body, /tidak boleh memberi role SuperAdmin/);
    assert.notEqual((await getUser(accounts.staff)).role, 'SuperAdmin');
  });

  test('bisa mengubah akun dengan role di bawahnya', async () => {
    const res = await edit(accounts.staff, { role: 'Admin' }, adminCookie);
    assert.match(res.redirect ?? '', /^\/account/, res.body.slice(0, 200));
    assert.equal((await getUser(accounts.staff)).role, 'Admin');
  });
});

describe('Akun yang dinonaktifkan', () => {
  let pengurusCookie;
  let addMemberId;

  before(async () => {
    await createAccount('nonaktif', 'Pengurus');
    pengurusCookie = await login(uname('nonaktif'), PASSWORD);
    addMemberId = await getActionId('actionAddMemberHeyjong', '/member/add', superCookie);
  });

  const addMember = (key) =>
    callStateAction(
      '/member/add',
      addMemberId,
      { namaLengkap: `${RUN}-${key}`, panggilan: 'tes', gender: 'LakiLaki', status: 'Member' },
      pengurusCookie,
    );
  const memberCount = async (key) =>
    (await db.query('select count(*)::int as n from "Member" where "namaLengkap" = $1', [`${RUN}-${key}`])).rows[0].n;

  test('selama aktif, bisa menambah member', async () => {
    const res = await addMember('member-aktif');
    assert.match(res.redirect ?? '', /^\/member/, res.body.slice(0, 200));
    assert.equal(await memberCount('member-aktif'), 1);
  });

  test('setelah dinonaktifkan, sesi lama tidak bisa mengubah data lagi', async () => {
    const res = await edit(accounts.nonaktif, { status: 'NonAktif' });
    assert.match(res.redirect ?? '', /^\/account/, res.body.slice(0, 200));

    const blocked = await addMember('member-nonaktif');
    assert.match(blocked.body, /Akun tidak aktif/);
    assert.equal(await memberCount('member-nonaktif'), 0);
  });

  test('setelah dinonaktifkan, tidak bisa login lagi', async () => {
    assert.equal((await getSession(await login(uname('nonaktif'), PASSWORD)))?.user, undefined);
  });
});
