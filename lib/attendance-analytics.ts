// Perhitungan Analisis Kehadiran. Murni (tanpa database), supaya mudah dites dan dipakai ulang
// oleh halaman analisis maupun export Excel.
//
// Aturan:
// - Event dihitung di bulan tanggal pelaksanaannya (WIB) dan hanya jika sudah berlangsung.
// - Member "ditargetkan" di sebuah event jika statusnya sesuai target event DAN member sudah
//   ditambahkan ke sistem paling lambat pada hari event (event sebelum ia bergabung tidak dihitung).
// - Kehadiran dicocokkan ke member lewat nama (tanpa beda huruf besar/kecil & spasi).
// - Kehadiran member di luar target, dan nama yang tidak cocok dengan member mana pun,
//   ditampilkan terpisah dan tidak mempengaruhi persentase.

import { isMemberTargeted } from '@/lib/event-target';
import type { Gender, StatusPeople, TargetPeserta } from '@/prisma/generated/prisma/client';
import { wibDateKey } from '@/utils/date';

export type AnalyticsEvent = {
  id: string;
  nama: string;
  tanggalPelaksanaan: Date;
  target: TargetPeserta;
};

export type AnalyticsMember = {
  id: string;
  namaLengkap: string;
  status: StatusPeople;
  gender: Gender;
  createdAt: Date;
};

export type AnalyticsAttendance = {
  eventId: string;
  nama: string;
};

export type EventReport = {
  id: string;
  nama: string;
  tanggal: Date;
  target: TargetPeserta;
  /** false = event di bulan ini yang belum berlangsung; tidak ikut dihitung. */
  sudahBerlangsung: boolean;
  jumlahTarget: number;
  jumlahHadir: number;
  persen: number | null;
  tidakHadir: { id: string; nama: string; status: StatusPeople }[];
  hadirLuarTarget: { nama: string; status: StatusPeople }[];
  bukanMember: string[];
};

export type PersonReport = {
  id: string;
  nama: string;
  status: StatusPeople;
  gender: Gender;
  wajibHadir: number;
  hadir: number;
  persen: number;
  jarangHadir: boolean;
  eventTidakHadir: string[];
};

export type GroupReport = { label: string; wajibHadir: number; hadir: number; persen: number | null };

export type MonthTrend = { bulan: string; persen: number | null; jumlahEvent: number };

export type AttendanceReport = {
  bulan: string;
  batas: number;
  ringkasan: {
    jumlahEvent: number;
    persenKehadiran: number | null;
    totalKehadiran: number;
    jumlahDinilai: number;
    jumlahJarangHadir: number;
  };
  events: EventReport[];
  orang: PersonReport[];
  perStatus: GroupReport[];
  perGender: GroupReport[];
  tren: MonthTrend[];
};

const GENDER_LABEL: Record<Gender, string> = { LakiLaki: 'Laki-laki', Perempuan: 'Perempuan' };

export function normalizeName(nama: string) {
  return nama.trim().replace(/\s+/g, ' ').toLowerCase();
}

export const monthKey = (date: Date) => wibDateKey(date).slice(0, 7);

function percent(part: number, whole: number): number | null {
  return whole > 0 ? (part / whole) * 100 : null;
}

/** Geser "YYYY-MM" sebanyak `offset` bulan. */
export function shiftMonth(bulan: string, offset: number): string {
  const [year, month] = bulan.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return date.toISOString().slice(0, 7);
}

type EventComputation = EventReport & { hadirMemberIds: Set<string>; targetMemberIds: string[] };

function computeEvent(
  event: AnalyticsEvent,
  members: AnalyticsMember[],
  attendanceNames: string[],
  today: string,
): EventComputation {
  const eventDay = wibDateKey(event.tanggalPelaksanaan);
  const sudahBerlangsung = eventDay <= today;

  const membersByName = new Map(members.map((member) => [normalizeName(member.namaLengkap), member]));
  const targetMembers = members.filter(
    (member) => isMemberTargeted(event.target, member.status) && wibDateKey(member.createdAt) <= eventDay,
  );
  const targetIds = new Set(targetMembers.map((member) => member.id));

  const hadirMemberIds = new Set<string>();
  const hadirLuarTarget: EventReport['hadirLuarTarget'] = [];
  const bukanMember: string[] = [];

  for (const rawName of attendanceNames) {
    const member = membersByName.get(normalizeName(rawName));
    if (!member) {
      bukanMember.push(rawName.trim());
    } else if (targetIds.has(member.id)) {
      hadirMemberIds.add(member.id);
    } else {
      hadirLuarTarget.push({ nama: member.namaLengkap, status: member.status });
    }
  }

  const tidakHadir = targetMembers
    .filter((member) => !hadirMemberIds.has(member.id))
    .map((member) => ({ id: member.id, nama: member.namaLengkap, status: member.status }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));

  return {
    id: event.id,
    nama: event.nama.trim(),
    tanggal: event.tanggalPelaksanaan,
    target: event.target,
    sudahBerlangsung,
    jumlahTarget: targetMembers.length,
    jumlahHadir: hadirMemberIds.size,
    persen: sudahBerlangsung ? percent(hadirMemberIds.size, targetMembers.length) : null,
    tidakHadir,
    hadirLuarTarget,
    bukanMember,
    hadirMemberIds,
    targetMemberIds: targetMembers.map((member) => member.id),
  };
}

export function buildAttendanceReport(input: {
  bulan: string;
  batas: number;
  events: AnalyticsEvent[];
  members: AnalyticsMember[];
  attendances: AnalyticsAttendance[];
  now?: Date;
}): AttendanceReport {
  const { bulan, batas, members } = input;
  const today = wibDateKey(input.now ?? new Date());

  const namesByEvent = new Map<string, string[]>();
  for (const attendance of input.attendances) {
    const list = namesByEvent.get(attendance.eventId) ?? [];
    list.push(attendance.nama);
    namesByEvent.set(attendance.eventId, list);
  }

  const computeMonth = (key: string) =>
    input.events
      .filter((event) => monthKey(event.tanggalPelaksanaan) === key)
      .sort((a, b) => a.tanggalPelaksanaan.getTime() - b.tanggalPelaksanaan.getTime())
      .map((event) => computeEvent(event, members, namesByEvent.get(event.id) ?? [], today));

  const monthEvents = computeMonth(bulan);
  const counted = monthEvents.filter((event) => event.sudahBerlangsung);

  // Per orang
  const orang: PersonReport[] = members
    .map((member) => {
      const wajib = counted.filter((event) => event.targetMemberIds.includes(member.id));
      const hadir = wajib.filter((event) => event.hadirMemberIds.has(member.id));
      const persen = percent(hadir.length, wajib.length) ?? 0;
      return {
        id: member.id,
        nama: member.namaLengkap,
        status: member.status,
        gender: member.gender,
        wajibHadir: wajib.length,
        hadir: hadir.length,
        persen,
        jarangHadir: wajib.length > 0 && persen < batas,
        eventTidakHadir: wajib.filter((event) => !event.hadirMemberIds.has(member.id)).map((event) => event.nama),
      };
    })
    .filter((person) => person.wajibHadir > 0)
    .sort((a, b) => a.persen - b.persen || a.nama.localeCompare(b.nama, 'id'));

  const group = (label: string, people: PersonReport[]): GroupReport => {
    const wajibHadir = people.reduce((sum, person) => sum + person.wajibHadir, 0);
    const hadir = people.reduce((sum, person) => sum + person.hadir, 0);
    return { label, wajibHadir, hadir, persen: percent(hadir, wajibHadir) };
  };

  const statuses = [...new Set(orang.map((person) => person.status))];
  const perStatus = statuses.map((status) => group(status, orang.filter((person) => person.status === status)));
  const perGender = (Object.keys(GENDER_LABEL) as Gender[])
    .map((gender) => group(GENDER_LABEL[gender], orang.filter((person) => person.gender === gender)))
    .filter((entry) => entry.wajibHadir > 0);

  const sumTarget = counted.reduce((sum, event) => sum + event.jumlahTarget, 0);
  const sumHadir = counted.reduce((sum, event) => sum + event.jumlahHadir, 0);

  // Tren 6 bulan (bulan terpilih + 5 sebelumnya), persentase tertimbang per bulan.
  const tren: MonthTrend[] = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(bulan, index - 5);
    const events = (key === bulan ? monthEvents : computeMonth(key)).filter((event) => event.sudahBerlangsung);
    const target = events.reduce((sum, event) => sum + event.jumlahTarget, 0);
    const hadir = events.reduce((sum, event) => sum + event.jumlahHadir, 0);
    return { bulan: key, persen: percent(hadir, target), jumlahEvent: events.length };
  });

  return {
    bulan,
    batas,
    ringkasan: {
      jumlahEvent: counted.length,
      persenKehadiran: percent(sumHadir, sumTarget),
      totalKehadiran: counted.reduce(
        (sum, event) => sum + event.jumlahHadir + event.hadirLuarTarget.length + event.bukanMember.length,
        0,
      ),
      jumlahDinilai: orang.length,
      jumlahJarangHadir: orang.filter((person) => person.jarangHadir).length,
    },
    events: monthEvents.map((event): EventReport => {
      const publicEvent: Partial<EventComputation> = { ...event };
      delete publicEvent.hadirMemberIds;
      delete publicEvent.targetMemberIds;
      return publicEvent as EventReport;
    }),
    orang,
    perStatus,
    perGender,
    tren,
  };
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/** "2026-12" -> "Desember 2026" (atau "Des 2026" jika short). */
export function formatMonth(bulan: string, short = false): string {
  const [year, month] = bulan.split('-').map(Number);
  const name = MONTH_NAMES[month - 1];
  return `${short ? name.slice(0, 3) : name} ${year}`;
}

export function formatPercent(value: number | null): string {
  return value === null ? '–' : `${Math.round(value)}%`;
}

/** Validasi query ?bulan=YYYY-MM dan ?batas=0..100. */
export function parseReportParams(params: { bulan?: string; batas?: string }, now: Date = new Date()) {
  const bulan = params.bulan && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.bulan) ? params.bulan : monthKey(now);
  const batasNumber = Number(params.batas);
  const batas = params.batas && Number.isFinite(batasNumber) ? Math.min(100, Math.max(0, Math.round(batasNumber))) : 50;
  return { bulan, batas };
}
