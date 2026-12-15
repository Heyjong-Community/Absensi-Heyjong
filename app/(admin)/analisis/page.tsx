import Meter from '@/components/analytics/Meter';
import PrintButton from '@/components/analytics/PrintButton';
import TrendChart from '@/components/analytics/TrendChart';
import { formatMonth, formatPercent, parseReportParams, type GroupReport } from '@/lib/attendance-analytics';
import { targetLabel } from '@/lib/event-target';
import { getAttendanceReport } from '@/services/analytics';
import { formatDate, formatWibDate } from '@/utils/date';
import { AlertTriangle, CalendarDays, FileSpreadsheet, Percent, UserCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className='rounded-2xl border border-[#172536]/10 bg-white p-6 shadow-sm break-inside-avoid print:shadow-none'>
      <h2 className='font-black text-[#172536]'>{title}</h2>
      {subtitle && <p className='mt-0.5 text-xs text-[#172536]/45'>{subtitle}</p>}
      <div className='mt-5'>{children}</div>
    </section>
  );
}

function Stat({ label, value, note, icon: Icon, alert = false }: {
  label: string;
  value: string;
  note?: string;
  icon: React.ElementType;
  alert?: boolean;
}) {
  return (
    <div className='rounded-2xl border border-[#172536]/10 bg-white p-5 shadow-sm print:shadow-none'>
      <div className='flex items-center gap-2 text-xs font-semibold text-[#172536]/50'>
        <Icon className={`h-4 w-4 ${alert ? 'text-[#dc3c3d]' : 'text-[#8E2730]'}`} />
        {label}
      </div>
      <p className='mt-2 text-3xl font-black tracking-tight text-[#172536]'>{value}</p>
      {note && <p className='mt-1 text-xs text-[#172536]/45'>{note}</p>}
    </div>
  );
}

function GroupList({ title, groups, batas }: { title: string; groups: GroupReport[]; batas: number }) {
  return (
    <div>
      <p className='text-xs font-bold uppercase tracking-wider text-[#172536]/40'>{title}</p>
      <ul className='mt-3 space-y-3'>
        {groups.map((group) => {
          const low = group.persen !== null && group.persen < batas;
          return (
            <li key={group.label} className='grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-sm'>
              <span className='truncate font-semibold text-[#172536]'>{group.label}</span>
              <Meter value={group.persen} danger={low} />
              <span className='text-right font-bold text-[#172536]'>{formatPercent(group.persen)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default async function AnalisisPage({ searchParams }: { searchParams: Promise<{ bulan?: string; batas?: string }> }) {
  const { bulan, batas } = parseReportParams(await searchParams);
  const { report, bulanTersedia } = await getAttendanceReport(bulan, batas);
  const { ringkasan } = report;
  const jarangHadir = report.orang.filter((person) => person.jarangHadir);
  const exportHref = `/analisis/export?bulan=${bulan}&batas=${batas}`;

  return (
    <main className='min-h-screen w-full bg-[#F7F4ED] print:bg-white'>
      <div className='mx-auto max-w-7xl space-y-6 px-6 py-8 sm:px-8 lg:px-10 print:max-w-none print:p-0'>
        {/* Header */}
        <section className='flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between'>
          <div>
            <div className='mb-3 flex items-center gap-2'>
              <span className='h-2 w-2 rounded-full bg-[#EFCB2D]' />
              <span className='text-xs font-bold uppercase tracking-wider text-[#8E2730]/60'>Laporan Evaluasi</span>
            </div>
            <h1 className='text-3xl font-black tracking-tight text-[#172536] sm:text-4xl'>Analisis Kehadiran</h1>
            <p className='mt-2 text-sm text-[#172536]/50'>
              HEYJONG Community · {formatMonth(bulan)} · batas jarang hadir {batas}% · dibuat {formatDate(new Date())} WIB
            </p>
          </div>

          <div className='flex flex-wrap items-end gap-3 print:hidden'>
            <form method='get' className='flex flex-wrap items-end gap-3'>
              <label className='text-xs font-semibold text-[#172536]/60'>
                Bulan
                <select
                  name='bulan'
                  defaultValue={bulan}
                  className='mt-1 block h-10 rounded-xl border border-[#172536]/10 bg-white px-3 text-sm font-semibold text-[#172536]'
                >
                  {bulanTersedia.map((key) => (
                    <option key={key} value={key}>
                      {formatMonth(key)}
                    </option>
                  ))}
                </select>
              </label>
              <label className='text-xs font-semibold text-[#172536]/60'>
                Batas jarang hadir (%)
                <input
                  type='number'
                  name='batas'
                  min={0}
                  max={100}
                  defaultValue={batas}
                  className='mt-1 block h-10 w-28 rounded-xl border border-[#172536]/10 bg-white px-3 text-sm font-semibold text-[#172536]'
                />
              </label>
              <button
                type='submit'
                className='h-10 rounded-xl bg-[#8E2730] px-4 text-sm font-bold text-white transition-colors hover:bg-[#a73e47]'
              >
                Terapkan
              </button>
            </form>
            <a
              href={exportHref}
              className='inline-flex h-10 items-center gap-2 rounded-xl border border-[#172536]/10 bg-white px-4 text-sm font-bold text-[#172536]/70 transition-colors hover:text-[#8E2730]'
            >
              <FileSpreadsheet className='h-4 w-4' />
              Export Excel
            </a>
            <PrintButton />
          </div>
        </section>

        {/* Ringkasan */}
        <section className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4'>
          <Stat
            label='Tingkat kehadiran'
            value={formatPercent(ringkasan.persenKehadiran)}
            note='Hadir dibanding jumlah target peserta'
            icon={Percent}
          />
          <Stat label='Event berlangsung' value={String(ringkasan.jumlahEvent)} note={formatMonth(bulan)} icon={CalendarDays} />
          <Stat
            label='Total kehadiran'
            value={String(ringkasan.totalKehadiran)}
            note='Termasuk di luar target & non-member'
            icon={UserCheck}
          />
          <Stat
            label='Perlu perhatian'
            value={`${ringkasan.jumlahJarangHadir} orang`}
            note={`Kehadiran di bawah ${batas}% dari ${ringkasan.jumlahDinilai} orang dinilai`}
            icon={AlertTriangle}
            alert={ringkasan.jumlahJarangHadir > 0}
          />
        </section>

        {/* Tren & kelompok */}
        <div className='grid gap-6 lg:grid-cols-[3fr_2fr] print:grid-cols-[3fr_2fr]'>
          <Card title='Tren tingkat kehadiran' subtitle={`6 bulan sampai ${formatMonth(bulan)}`}>
            <TrendChart data={report.tren} batas={batas} />
          </Card>
          <Card title='Per kelompok' subtitle={`Tingkat kehadiran ${formatMonth(bulan)}`}>
            {report.perStatus.length === 0 ? (
              <p className='text-sm text-[#172536]/50'>Belum ada data di bulan ini.</p>
            ) : (
              <div className='space-y-6'>
                <GroupList title='Status' groups={report.perStatus} batas={batas} />
                <GroupList title='Gender' groups={report.perGender} batas={batas} />
              </div>
            )}
          </Card>
        </div>

        {/* Per orang */}
        <Card
          title='Kehadiran per orang'
          subtitle={
            jarangHadir.length > 0
              ? `${jarangHadir.length} orang di bawah ${batas}% (diurutkan dari kehadiran terendah)`
              : 'Diurutkan dari kehadiran terendah'
          }
        >
          {report.orang.length === 0 ? (
            <p className='text-sm text-[#172536]/50'>Belum ada event yang berlangsung di bulan ini.</p>
          ) : (
            <div className='overflow-x-auto'>
              <table className='w-full min-w-[640px] text-sm'>
                <thead>
                  <tr className='border-b border-[#172536]/10 text-left text-xs font-bold uppercase tracking-wider text-[#172536]/40'>
                    <th className='py-2 pr-4'>Nama</th>
                    <th className='py-2 pr-4'>Status</th>
                    <th className='py-2 pr-4'>Hadir</th>
                    <th className='w-1/4 py-2 pr-4'>Persentase</th>
                    <th className='py-2'>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {report.orang.map((person) => (
                    <tr key={person.id} className='border-b border-[#172536]/5 align-top break-inside-avoid'>
                      <td className='py-3 pr-4 font-semibold text-[#172536]'>{person.nama}</td>
                      <td className='py-3 pr-4 text-[#172536]/60'>{person.status}</td>
                      <td className='whitespace-nowrap py-3 pr-4 text-[#172536]/70'>
                        {person.hadir} dari {person.wajibHadir}
                      </td>
                      <td className='py-3 pr-4'>
                        <div className='flex items-center gap-3'>
                          <Meter value={person.persen} danger={person.jarangHadir} />
                          <span className='w-10 text-right font-bold text-[#172536]'>{formatPercent(person.persen)}</span>
                        </div>
                      </td>
                      <td className='py-3 text-xs text-[#172536]/60'>
                        {person.jarangHadir && (
                          <span className='mb-1 inline-flex items-center gap-1 font-bold text-[#dc3c3d]'>
                            <AlertTriangle className='h-3.5 w-3.5' />
                            Jarang hadir
                          </span>
                        )}
                        {person.eventTidakHadir.length > 0 && (
                          <p className='line-clamp-2 print:line-clamp-none' title={person.eventTidakHadir.join(', ')}>
                            Tidak hadir ({person.eventTidakHadir.length}): {person.eventTidakHadir.join(', ')}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Per event */}
        <Card title='Kehadiran per event' subtitle={`Event di ${formatMonth(bulan)}. Klik event untuk melihat siapa yang tidak hadir.`}>
          {report.events.length === 0 ? (
            <p className='text-sm text-[#172536]/50'>Tidak ada event di bulan ini.</p>
          ) : (
            <ul className='divide-y divide-[#172536]/10'>
              {report.events.map((event) => {
                const low = event.persen !== null && event.persen < batas;
                return (
                  <li key={event.id} className='break-inside-avoid'>
                    <details data-print-open className='group py-3'>
                      <summary className='grid cursor-pointer list-none grid-cols-1 gap-2 sm:grid-cols-[1fr_9rem_10rem_12rem] sm:items-center'>
                        <div>
                          <p className='font-semibold text-[#172536] group-open:text-[#8E2730]'>{event.nama}</p>
                          <p className='text-xs text-[#172536]/45'>
                            {formatWibDate(event.tanggal)} · Target: {targetLabel(event.target)}
                          </p>
                        </div>
                        <span className='text-sm text-[#172536]/70'>
                          {event.sudahBerlangsung ? `${event.jumlahHadir} dari ${event.jumlahTarget} hadir` : 'Belum berlangsung'}
                        </span>
                        <span className='text-xs text-[#172536]/50'>
                          {event.hadirLuarTarget.length + event.bukanMember.length > 0 &&
                            `+${event.hadirLuarTarget.length + event.bukanMember.length} di luar target`}
                        </span>
                        <div className='flex items-center gap-3'>
                          <Meter value={event.persen} danger={low} />
                          <span className='w-10 text-right font-bold text-[#172536]'>{formatPercent(event.persen)}</span>
                        </div>
                      </summary>

                      {event.sudahBerlangsung && (
                        <div className='mt-3 grid gap-4 rounded-xl bg-[#F7F4ED]/60 p-4 text-sm sm:grid-cols-3 print:bg-transparent print:p-0'>
                          <div>
                            <p className='text-xs font-bold uppercase tracking-wider text-[#172536]/40'>
                              Tidak hadir ({event.tidakHadir.length})
                            </p>
                            <p className='mt-1 text-[#172536]/75'>
                              {event.tidakHadir.length ? event.tidakHadir.map((person) => person.nama).join(', ') : 'Semua target hadir'}
                            </p>
                          </div>
                          <div>
                            <p className='text-xs font-bold uppercase tracking-wider text-[#172536]/40'>
                              Hadir di luar target ({event.hadirLuarTarget.length})
                            </p>
                            <p className='mt-1 text-[#172536]/75'>
                              {event.hadirLuarTarget.length
                                ? event.hadirLuarTarget.map((person) => `${person.nama} (${person.status})`).join(', ')
                                : '–'}
                            </p>
                          </div>
                          <div>
                            <p className='text-xs font-bold uppercase tracking-wider text-[#172536]/40'>
                              Bukan member / nama tidak dikenali ({event.bukanMember.length})
                            </p>
                            <p className='mt-1 text-[#172536]/75'>{event.bukanMember.length ? event.bukanMember.join(', ') : '–'}</p>
                          </div>
                        </div>
                      )}
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <p className='text-xs text-[#172536]/40'>
          Catatan: persentase hanya menghitung target peserta tiap event. Event sebelum seseorang ditambahkan sebagai member
          tidak dihitung untuknya. Kehadiran dicocokkan dengan data member berdasarkan nama.
        </p>
      </div>
    </main>
  );
}
