// Tes end-to-end: Analisis Kehadiran (halaman /analisis dan export Excel).
// Data tes dibuat di bulan Januari 2020 supaya tidak bercampur dengan data asli
// (member asli ditambahkan jauh setelahnya, jadi tidak ikut dihitung di bulan itu).
// Jalankan dengan dev server menyala:  npm run test:e2e   (lihat tests/e2e/README.md)
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_URL, TEST_PREFIX, cleanupTestData, createDb, login, requireEnv } from './helpers.mjs';

const ExcelJS = createRequire(import.meta.url)('exceljs');

const RUN = `${TEST_PREFIX}${Date.now()}-analisis`;
const BULAN = '2020-01';
const db = createDb();
let cookie;

const name = (key) => `${RUN}-${key}`;

async function insertMember(key, status, gender, createdAt) {
  await db.query(
    `insert into "Member" (id, "namaLengkap", panggilan, gender, status, "createdAt", "updatedAt") values ($1, $2, $3, $4, $5, $6, now())`,
    [randomUUID(), name(key), key, gender, status, createdAt],
  );
}

async function insertEvent(key, start, target) {
  const id = randomUUID();
  await db.query(
    `insert into "Event" (id, nama, slug, "tanggalPelaksanaan", "tanggalSelesai", "isActive", target, "updatedAt")
     values ($1, $2, $3, $4, $4, false, $5, now())`,
    [id, name(key), name(key).toLowerCase(), start, target],
  );
  return id;
}

async function attend(eventId, nama, status) {
  await db.query(
    `insert into "Attendance" (id, "eventId", nama, status, "updatedAt") values ($1, $2, $3, $4, now())`,
    [randomUUID(), eventId, nama, status],
  );
}

const page = async (query) => {
  const res = await fetch(`${BASE_URL}/analisis${query}`, { headers: { cookie } });
  // React menyisipkan <!-- --> di antara potongan teks; buang supaya mudah dicari.
  return { status: res.status, html: (await res.text()).replaceAll('<!-- -->', '') };
};

before(async () => {
  await db.connect();
  cookie = await login(requireEnv('E2E_ADMIN_USERNAME'), requireEnv('E2E_ADMIN_PASSWORD'));

  // 3 Pengurus + 1 Manajemen bergabung Desember 2019, 1 Pengurus baru bergabung 20 Januari 2020.
  await insertMember('andi', 'Pengurus', 'LakiLaki', '2019-12-01T00:00:00Z');
  await insertMember('budi', 'Pengurus', 'LakiLaki', '2019-12-01T00:00:00Z');
  await insertMember('citra', 'Pengurus', 'Perempuan', '2019-12-01T00:00:00Z');
  await insertMember('dewi', 'Manajemen', 'Perempuan', '2019-12-01T00:00:00Z');
  await insertMember('eka', 'Pengurus', 'Perempuan', '2020-01-20T00:00:00Z');

  // Event 1 (Pengurus, 5 Jan): target andi, budi, citra. Hadir: andi, citra, + dewi (di luar target)
  // + 1 nama tak dikenal. Penulisan nama sengaja beda huruf besar/kecil & spasi.
  const e1 = await insertEvent('rapat', '2020-01-05T03:00:00Z', 'Pengurus');
  await attend(e1, name('andi').toUpperCase(), 'Pengurus');
  await attend(e1, `  ${name('citra')}  `, 'Pengurus');
  await attend(e1, name('dewi'), 'Manajemen');
  await attend(e1, `${RUN}-tamu`, 'Volunteer');

  // Event 2 (Semua, 25 Jan): target andi, budi, citra, dewi, eka. Hadir: andi, eka.
  const e2 = await insertEvent('bonding', '2020-01-25T03:00:00Z', 'Semua');
  await attend(e2, name('andi'), 'Pengurus');
  await attend(e2, name('eka'), 'Pengurus');
});

after(async () => {
  await cleanupTestData(db);
  await db.end();
});

describe('Halaman Analisis Kehadiran', () => {
  test('tanpa login dialihkan ke /login', async () => {
    for (const path of [`/analisis?bulan=${BULAN}`, `/analisis/export?bulan=${BULAN}`]) {
      const res = await fetch(`${BASE_URL}${path}`, { redirect: 'manual' });
      assert.equal(res.status, 307, path);
      assert.match(res.headers.get('location') ?? '', /\/login/, path);
    }
  });

  test('ringkasan bulan: 4 hadir dari 8 target = 50%', async () => {
    const { status, html } = await page(`?bulan=${BULAN}&batas=60`);
    assert.equal(status, 200);
    assert.match(html, /Analisis Kehadiran/);
    assert.match(html, /Januari 2020/);
    // e1: 2/3, e2: 2/5 -> 4/8 = 50%
    assert.match(html, /2 dari 3 hadir/);
    assert.match(html, /2 dari 5 hadir/);
    assert.match(html, />50%</);
  });

  test('hadir di luar target & nama tak dikenal ditampilkan terpisah', async () => {
    const { html } = await page(`?bulan=${BULAN}`);
    assert.match(html, /\+2 di luar target/);
    assert.ok(html.includes(`${name('dewi')} (Manajemen)`), 'dewi tercatat di luar target');
    assert.ok(html.includes(`${RUN}-tamu`), 'nama tak dikenal ditampilkan');
  });

  test('member baru hanya dihitung sejak bergabung, batas bisa diatur', async () => {
    const { html } = await page(`?bulan=${BULAN}&batas=60`);
    // eka bergabung 20 Jan -> hanya wajib di event 2 (1 dari 1)
    const ekaRow = html.slice(html.indexOf(name('eka')), html.indexOf(name('eka')) + 2000);
    assert.match(ekaRow, /1 dari 1/);
    // budi 0/2 dan dewi 0/1 di bawah 60%; citra 1/2 = 50% juga di bawah 60%
    assert.match(html, /3 orang di bawah 60%/);

    const lower = await page(`?bulan=${BULAN}&batas=40`);
    assert.match(lower.html, /2 orang di bawah 40%/);
  });

  test('parameter tidak valid tidak membuat error', async () => {
    const { status } = await page('?bulan=abc&batas=xyz');
    assert.equal(status, 200);
  });
});

describe('Export Excel', () => {
  test('menghasilkan file xlsx dengan 3 sheet dan angka yang sama', async () => {
    const res = await fetch(`${BASE_URL}/analisis/export?bulan=${BULAN}&batas=60`, { headers: { cookie } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /spreadsheetml/);
    assert.match(res.headers.get('content-disposition') ?? '', /analisis-kehadiran-2020-01\.xlsx/);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(await res.arrayBuffer()));
    assert.deepEqual(
      workbook.worksheets.map((sheet) => sheet.name),
      ['Ringkasan', 'Per Orang', 'Per Event'],
    );

    const rows = (sheet) => {
      const out = [];
      workbook.getWorksheet(sheet).eachRow((row) => out.push(row.values.slice(1)));
      return out;
    };

    const ringkasan = rows('Ringkasan');
    assert.equal(ringkasan.find((row) => String(row[0]).startsWith('Tingkat kehadiran'))[1], 0.5);

    const orang = rows('Per Orang');
    const budi = orang.find((row) => row[0] === name('budi'));
    assert.deepEqual(budi.slice(1, 6), ['Pengurus', 2, 0, 0, 'Jarang hadir']);
    const eka = orang.find((row) => row[0] === name('eka'));
    assert.deepEqual(eka.slice(1, 5), ['Pengurus', 1, 1, 1]);

    const events = rows('Per Event');
    const rapat = events.find((row) => row[0] === name('rapat'));
    assert.equal(rapat[3], 3);
    assert.equal(rapat[4], 2);
    assert.match(String(rapat[6]), new RegExp(name('budi')));
    assert.match(String(rapat[7]), new RegExp(name('dewi')));
    assert.match(String(rapat[8]), new RegExp(`${RUN}-tamu`));
  });
});
