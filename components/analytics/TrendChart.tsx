'use client';

import { formatMonth, formatPercent, type MonthTrend } from '@/lib/attendance-analytics';
import { useState } from 'react';

// Satu seri (tingkat kehadiran per bulan): satu hue, garis 2px, titik 8px, tanpa legenda.
// Hover per kolom bulan memunculkan tooltip; label angka hanya di titik terakhir
// (saat dicetak semua titik diberi label karena tooltip tidak tersedia).
const W = 640;
const H = 240;
const PAD = { top: 20, right: 24, bottom: 36, left: 44 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export default function TrendChart({ data, batas }: { data: MonthTrend[]; batas: number }) {
  const [hover, setHover] = useState<number | null>(null);

  const step = PLOT_W / data.length;
  const x = (i: number) => PAD.left + step * i + step / 2;
  const y = (value: number) => PAD.top + PLOT_H - (value / 100) * PLOT_H;

  // Garis terputus di bulan tanpa event.
  const segments: string[] = [];
  let current = '';
  data.forEach((point, i) => {
    if (point.persen === null) {
      if (current) segments.push(current);
      current = '';
      return;
    }
    current += `${current ? 'L' : 'M'}${x(i)},${y(point.persen)}`;
  });
  if (current) segments.push(current);

  const lastIndex = data.map((point) => point.persen !== null).lastIndexOf(true);
  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className='relative'>
      <svg viewBox={`0 0 ${W} ${H}`} className='h-auto w-full' role='img' aria-label='Tren tingkat kehadiran 6 bulan terakhir'>
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke='#172536' strokeOpacity={0.08} />
            <text x={PAD.left - 8} y={y(tick)} dy='0.32em' textAnchor='end' fontSize={11} fill='#172536' fillOpacity={0.45}>
              {tick}%
            </text>
          </g>
        ))}

        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={y(batas)}
          y2={y(batas)}
          stroke='#dc3c3d'
          strokeOpacity={0.7}
          strokeDasharray='4 4'
        />
        <text x={PAD.left + 4} y={y(batas) - 6} textAnchor='start' fontSize={11} fill='#172536' fillOpacity={0.6}>
          Batas {batas}%
        </text>

        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke='#172536' strokeOpacity={0.15} />
        )}

        {segments.map((d) => (
          <path key={d} d={d} fill='none' stroke='#8E2730' strokeWidth={2} strokeLinejoin='round' strokeLinecap='round' />
        ))}

        {data.map((point, i) => (
          <g key={point.bulan}>
            {point.persen !== null && (
              <>
                <circle cx={x(i)} cy={y(point.persen)} r={hover === i ? 6 : 4} fill='#8E2730' stroke='#fff' strokeWidth={2} />
                <text
                  x={x(i)}
                  y={y(point.persen) - 12}
                  textAnchor='middle'
                  fontSize={12}
                  fontWeight={600}
                  fill='#172536'
                  className={i === lastIndex ? '' : 'hidden print:inline'}
                >
                  {formatPercent(point.persen)}
                </text>
              </>
            )}
            <text x={x(i)} y={H - 12} textAnchor='middle' fontSize={11} fill='#172536' fillOpacity={0.55}>
              {formatMonth(point.bulan, true)}
            </text>
            {/* Area hover lebih besar dari titiknya */}
            <rect
              x={x(i) - step / 2}
              y={PAD.top}
              width={step}
              height={PLOT_H}
              fill='transparent'
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          </g>
        ))}
      </svg>

      {hovered && hover !== null && (
        <div
          className='pointer-events-none absolute -translate-x-1/2 rounded-lg border border-[#172536]/10 bg-white px-3 py-2 text-xs shadow-lg print:hidden'
          style={{ left: `${(x(hover) / W) * 100}%`, top: 0 }}
        >
          <p className='font-bold text-[#172536]'>{formatMonth(hovered.bulan)}</p>
          <p className='text-[#172536]/70'>
            {hovered.persen === null
              ? 'Tidak ada event'
              : `${formatPercent(hovered.persen)} hadir · ${hovered.jumlahEvent} event`}
          </p>
        </div>
      )}

      {/* Tampilan tabel untuk pembaca layar */}
      <table className='sr-only'>
        <caption>Tingkat kehadiran per bulan</caption>
        <tbody>
          {data.map((point) => (
            <tr key={point.bulan}>
              <th scope='row'>{formatMonth(point.bulan)}</th>
              <td>{point.persen === null ? 'Tidak ada event' : formatPercent(point.persen)}</td>
              <td>{point.jumlahEvent} event</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
