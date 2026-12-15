import { formatMonth, type AttendanceReport } from '@/lib/attendance-analytics';
import { targetLabel } from '@/lib/event-target';
import { formatDate, formatWibDate } from '@/utils/date';
import ExcelJS from 'exceljs';

const BRAND = 'FF8E2730';
const DANGER = 'FFDC3C3D';

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } };
  row.alignment = { vertical: 'middle' };
  row.height = 20;
}

const pct = (value: number | null) => (value === null ? null : value / 100);

/** Laporan Analisis Kehadiran sebagai workbook Excel: Ringkasan, Per Orang, Per Event. */
export async function buildAttendanceWorkbook(report: AttendanceReport): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Absensi HEYJONG';
  workbook.created = new Date();

  // ---- Ringkasan
  const summary = workbook.addWorksheet('Ringkasan');
  summary.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 18 }];
  summary.addRow(['Laporan Analisis Kehadiran – HEYJONG Community']).font = { bold: true, size: 14 };
  summary.addRow([`Periode: ${formatMonth(report.bulan)}`]);
  summary.addRow([`Batas jarang hadir: ${report.batas}%`]);
  summary.addRow([`Dibuat: ${formatDate(new Date())} WIB`]);
  summary.addRow([]);

  const r = report.ringkasan;
  styleHeader(summary.addRow(['Indikator', 'Nilai']));
  summary.addRow(['Tingkat kehadiran (hadir / target)', pct(r.persenKehadiran)]).getCell(2).numFmt = '0%';
  summary.addRow(['Event berlangsung', r.jumlahEvent]);
  summary.addRow(['Total kehadiran (termasuk di luar target)', r.totalKehadiran]);
  summary.addRow(['Orang dinilai', r.jumlahDinilai]);
  const flagged = summary.addRow([`Jarang hadir (< ${report.batas}%)`, r.jumlahJarangHadir]);
  if (r.jumlahJarangHadir > 0) flagged.getCell(2).font = { bold: true, color: { argb: DANGER } };
  summary.addRow([]);

  styleHeader(summary.addRow(['Kelompok', 'Wajib hadir', 'Hadir', 'Persentase']));
  for (const group of [...report.perStatus, ...report.perGender]) {
    summary.addRow([group.label, group.wajibHadir, group.hadir, pct(group.persen)]).getCell(4).numFmt = '0%';
  }
  summary.addRow([]);

  styleHeader(summary.addRow(['Tren 6 bulan', 'Event', 'Persentase']));
  for (const month of report.tren) {
    summary.addRow([formatMonth(month.bulan), month.jumlahEvent, pct(month.persen)]).getCell(3).numFmt = '0%';
  }

  // ---- Per orang
  const people = workbook.addWorksheet('Per Orang', { views: [{ state: 'frozen', ySplit: 1 }] });
  people.columns = [
    { header: 'Nama', key: 'nama', width: 32 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Wajib hadir', key: 'wajib', width: 12 },
    { header: 'Hadir', key: 'hadir', width: 10 },
    { header: 'Persentase', key: 'persen', width: 12, style: { numFmt: '0%' } },
    { header: 'Keterangan', key: 'keterangan', width: 16 },
    { header: 'Event tidak hadir', key: 'tidakHadir', width: 70 },
  ];
  styleHeader(people.getRow(1));
  for (const person of report.orang) {
    const row = people.addRow({
      nama: person.nama,
      status: person.status,
      wajib: person.wajibHadir,
      hadir: person.hadir,
      persen: person.persen / 100,
      keterangan: person.jarangHadir ? 'Jarang hadir' : '',
      tidakHadir: person.eventTidakHadir.join(', '),
    });
    row.getCell('tidakHadir').alignment = { wrapText: true, vertical: 'top' };
    if (person.jarangHadir) row.getCell('keterangan').font = { bold: true, color: { argb: DANGER } };
  }
  people.autoFilter = { from: 'A1', to: 'G1' };

  // ---- Per event
  const events = workbook.addWorksheet('Per Event', { views: [{ state: 'frozen', ySplit: 1 }] });
  events.columns = [
    { header: 'Event', key: 'nama', width: 40 },
    { header: 'Tanggal', key: 'tanggal', width: 18 },
    { header: 'Target', key: 'target', width: 16 },
    { header: 'Jumlah target', key: 'jumlahTarget', width: 14 },
    { header: 'Hadir', key: 'hadir', width: 10 },
    { header: 'Persentase', key: 'persen', width: 12, style: { numFmt: '0%' } },
    { header: 'Tidak hadir', key: 'tidakHadir', width: 60 },
    { header: 'Hadir di luar target', key: 'luarTarget', width: 35 },
    { header: 'Bukan member', key: 'bukanMember', width: 30 },
  ];
  styleHeader(events.getRow(1));
  for (const event of report.events) {
    const row = events.addRow({
      nama: event.nama,
      tanggal: formatWibDate(event.tanggal),
      target: targetLabel(event.target),
      jumlahTarget: event.sudahBerlangsung ? event.jumlahTarget : 'Belum berlangsung',
      hadir: event.sudahBerlangsung ? event.jumlahHadir : null,
      persen: pct(event.persen),
      tidakHadir: event.tidakHadir.map((person) => person.nama).join(', '),
      luarTarget: event.hadirLuarTarget.map((person) => `${person.nama} (${person.status})`).join(', '),
      bukanMember: event.bukanMember.join(', '),
    });
    for (const key of ['nama', 'tidakHadir', 'luarTarget', 'bukanMember']) {
      row.getCell(key).alignment = { wrapText: true, vertical: 'top' };
    }
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
