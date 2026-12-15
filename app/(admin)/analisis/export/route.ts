import { parseReportParams } from '@/lib/attendance-analytics';
import { buildAttendanceWorkbook } from '@/lib/attendance-excel';
import { requireSession, UnauthorizedError } from '@/lib/authz';
import { getAttendanceReport } from '@/services/analytics';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** GET /analisis/export?bulan=YYYY-MM&batas=50 -> file Excel laporan kehadiran. */
export async function GET(request: NextRequest) {
  try {
    await requireSession();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  const { bulan, batas } = parseReportParams({
    bulan: request.nextUrl.searchParams.get('bulan') ?? undefined,
    batas: request.nextUrl.searchParams.get('batas') ?? undefined,
  });
  const { report } = await getAttendanceReport(bulan, batas);
  const file = await buildAttendanceWorkbook(report);

  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="analisis-kehadiran-${bulan}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
