// Tes end-to-end: halaman profil (/profile) untuk user yang sedang login.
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

const RUN = `${TEST_PREFIX}${Date.now()}-profil`;
const USERNAME = RUN.toLowerCase();
const PASSWORD = 'tes-profil-123';

const db = createDb();
let cookie;
let updateProfileId;
let userId;

const getUser = async () => (await db.query('select nama, username, role, password from "User" where id = $1', [userId])).rows[0];
const update = (fields) =>
  callStateAction('/profile', updateProfileId, { currentPassword: '', newPassword: '', confirmPassword: '', ...fields }, cookie);

before(async () => {
  await db.connect();
  const adminCookie = await login(requireEnv('E2E_ADMIN_USERNAME'), requireEnv('E2E_ADMIN_PASSWORD'));
  const addAccount = await getActionId('actionNewAccessAccount', '/account/add', adminCookie);
  const res = await callStateAction(
    '/account/add',
    addAccount,
    { nama: `${RUN}-awal`, username: USERNAME, password: PASSWORD, role: 'Pengurus', status: 'Aktif' },
    adminCookie,
  );
  assert.match(res.redirect ?? '', /^\/account/, `gagal membuat akun tes: ${res.body.slice(0, 200)}`);

  cookie = await login(USERNAME, PASSWORD);
  userId = (await getSession(cookie))?.user?.id;
  assert.ok(userId, 'login akun tes gagal');
  updateProfileId = await getActionId('actionUpdateProfile', '/profile', cookie);
});

after(async () => {
  await cleanupTestData(db);
  await db.end();
});

describe('Halaman profil', () => {
  test('tanpa login diarahkan ke /login', async () => {
    const res = await fetch(`${BASE_URL}/profile`, { redirect: 'manual' });
    assert.equal(res.status, 307);
    assert.equal(res.headers.get('location'), '/login');
  });

  test('role Pengurus bisa membuka profil dan melihat data akunnya', async () => {
    const res = await fetch(`${BASE_URL}/profile`, { redirect: 'manual', headers: { cookie } });
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.ok(html.includes(USERNAME));
    assert.ok(html.includes('Pengurus'));
    assert.ok(html.includes('Simpan Profil'));
  });

  test('menu Profil di navbar mengarah ke /profile', async () => {
    const html = await (await fetch(`${BASE_URL}/dashboard`, { headers: { cookie } })).text();
    assert.ok(!html.includes('/dashboard/account'), 'link lama /dashboard/account masih ada');
  });
});

describe('Ubah profil', () => {
  test('ganti nama tanpa mengubah password', async () => {
    const before = await getUser();
    const res = await update({ nama: `${RUN}-baru` });
    assert.match(res.body, /Profil berhasil diperbarui/);
    const after = await getUser();
    assert.equal(after.nama, `${RUN}-baru`);
    assert.equal(after.password, before.password);
    assert.equal(after.role, 'Pengurus', 'role tidak boleh ikut berubah');
  });

  test('nama kosong ditolak', async () => {
    const res = await update({ nama: '   ' });
    assert.match(res.body, /Nama tidak boleh kosong/);
  });

  test('field role/username yang disisipkan diabaikan', async () => {
    await update({ nama: `${RUN}-baru`, role: 'SuperAdmin', username: 'hacker' });
    const user = await getUser();
    assert.equal(user.role, 'Pengurus');
    assert.equal(user.username, USERNAME);
  });

  test('ganti password: password lama salah ditolak', async () => {
    const res = await update({ nama: `${RUN}-baru`, currentPassword: 'salah-123', newPassword: 'baru-12345', confirmPassword: 'baru-12345' });
    assert.match(res.body, /Password lama salah/);
  });

  test('ganti password: konfirmasi tidak sama ditolak', async () => {
    const res = await update({ nama: `${RUN}-baru`, currentPassword: PASSWORD, newPassword: 'baru-12345', confirmPassword: 'beda-12345' });
    assert.match(res.body, /Konfirmasi password baru tidak sama/);
  });

  test('ganti password: kurang dari 6 karakter ditolak', async () => {
    const res = await update({ nama: `${RUN}-baru`, currentPassword: PASSWORD, newPassword: '123', confirmPassword: '123' });
    assert.match(res.body, /minimal 6 karakter/);
  });

  test('ganti password: hanya sebagian field diisi ditolak', async () => {
    const res = await update({ nama: `${RUN}-baru`, newPassword: 'baru-12345' });
    assert.match(res.body, /isi password lama, password baru, dan konfirmasinya/);
  });

  test('ganti password berhasil: password baru bisa login, password lama tidak', async () => {
    const res = await update({ nama: `${RUN}-baru`, currentPassword: PASSWORD, newPassword: 'baru-12345', confirmPassword: 'baru-12345' });
    assert.match(res.body, /Profil dan password berhasil diperbarui/);
    assert.ok((await getSession(await login(USERNAME, 'baru-12345')))?.user);
    assert.equal((await getSession(await login(USERNAME, PASSWORD)))?.user, undefined);
  });
});
