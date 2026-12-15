// Batang persentase: track = warna yang sama versi lebih terang, isi = brand maroon,
// atau merah status bila di bawah batas (selalu didampingi ikon + label di sebelahnya).
export default function Meter({ value, danger = false }: { value: number | null; danger?: boolean }) {
  const width = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-full ${danger ? 'bg-[#dc3c3d]/15' : 'bg-[#8E2730]/12'} print:border print:border-[#172536]/20`}
      role='presentation'
    >
      <div
        className={`h-full rounded-full ${danger ? 'bg-[#dc3c3d]' : 'bg-[#8E2730]'}`}
        style={{ width: `${width}%`, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
      />
    </div>
  );
}
