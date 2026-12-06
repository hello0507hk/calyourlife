import { NextRequest, NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { getSession } from '@/lib/userAuth';
import { archiveReportForUser, type ArchiveInput } from '@/lib/reportArchive';
import { getReport, listReports } from '@/lib/userStore';

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: '請先登入。' }, { status: 401 });

  const reportId = req.nextUrl.searchParams.get('id');
  if (reportId) {
    const report = await getReport(session.uid, reportId);
    if (!report) return NextResponse.json({ error: '找不到此報告。' }, { status: 404 });
    return NextResponse.json(report);
  }

  const chartId = req.nextUrl.searchParams.get('chartId') || undefined;
  const hydrate = req.nextUrl.searchParams.get('hydrate') === '1';
  const reports = await listReports(session.uid, chartId);

  if (!hydrate || !chartId) return NextResponse.json({ reports });

  // Latest deep; latest yearly per year; latest few Q&A — with full text for reuse.
  const picked: typeof reports = [];
  const seenDeep = { done: false };
  const seenYearly = new Set<number>();
  let qaCount = 0;
  for (const r of reports) {
    if (r.type === 'deep' && !seenDeep.done) {
      picked.push(r);
      seenDeep.done = true;
    } else if (r.type === 'yearly' && r.year != null && !seenYearly.has(r.year)) {
      picked.push(r);
      seenYearly.add(r.year);
    } else if (r.type === 'yearly_qa' && qaCount < 8) {
      picked.push(r);
      qaCount += 1;
    }
  }

  const hydrated = [];
  for (const meta of picked) {
    const full = await getReport(session.uid, meta.id);
    if (full?.text) hydrated.push({ ...meta, text: full.text });
  }
  return NextResponse.json({ reports: hydrated, chartId });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: '請先登入。' }, { status: 401 });
  if (!redis) return NextResponse.json({ error: '尚未連接資料庫。' }, { status: 503 });

  let body: ArchiveInput;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '無效的請求。' }, { status: 400 });
  }

  const result = await archiveReportForUser(session, body);
  return NextResponse.json(result.json, { status: result.status });
}
