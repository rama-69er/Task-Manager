import {
  buildGoogleDocsBatchRequests,
  buildGoogleDocsReportPayload,
  buildReportFromTasks,
  cleanText,
  inspectGoogleDocEnd,
} from '../../src/utils/timesheetExtractor';
import type { ExtractedTimesheetTask } from '../../src/types';

const MASTER_GOOGLE_DOC_ID =
  process.env.GOOGLE_DOCS_MASTER_ID || '1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const authHeader = String(req.headers?.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+([A-Za-z0-9\-._~+/]+=*)$/);
  if (!bearerMatch) {
    res.status(401).json({ error: 'Missing or invalid Google authorization token.' });
    return;
  }

  const accessToken = bearerMatch[1];
  const employeeName = cleanText(req.body?.employeeName).slice(0, 120);
  const rawTasks = req.body?.tasks;

  if (!employeeName || !Array.isArray(rawTasks) || rawTasks.length === 0 || rawTasks.length > 300) {
    res.status(400).json({ error: 'Valid employee name and at least one task are required.' });
    return;
  }

  const tasks: ExtractedTimesheetTask[] = rawTasks.map((item: any, idx: number) => ({
    id: `task-${idx + 1}`,
    ticketId: cleanText(item?.ticketId).slice(0, 80),
    description: cleanText(item?.description).slice(0, 1000),
    client: cleanText(item?.client).slice(0, 120),
    serviceType: cleanText(item?.serviceType).slice(0, 120),
    taskName: cleanText(item?.taskName).slice(0, 160),
    estimatedTime: Math.max(0, Number(item?.estimatedTime) || 0),
    actualTime: Math.max(0, Number(item?.actualTime) || 0),
    status: cleanText(item?.status).slice(0, 60) || 'Done',
    category: item?.category === 'today' ? 'today' : 'adhoc',
  }));

  const report = buildReportFromTasks(employeeName, tasks);

  try {
    const getUrl = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(
      MASTER_GOOGLE_DOC_ID
    )}?includeTabsContent=true`;
    const docResponse = await fetch(getUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const docData = await docResponse.json().catch(() => ({}));
    if (!docResponse.ok) {
      res.status(docResponse.status).json({
        error: docData?.error?.message || 'Unable to access the configured master Google Document.',
      });
      return;
    }

    const { insertIndex, docIsEmpty, existingTrailingNewlinesBeforeEnd } =
      inspectGoogleDocEnd(docData);
    const payload = buildGoogleDocsReportPayload(report, {
      docIsEmpty,
      existingTrailingNewlinesBeforeEnd,
    });
    const requests = buildGoogleDocsBatchRequests(insertIndex, payload);

    const updateUrl = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(
      MASTER_GOOGLE_DOC_ID
    )}:batchUpdate`;
    const updateResponse = await fetch(updateUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    });

    const updateData = await updateResponse.json().catch(() => ({}));
    if (!updateResponse.ok) {
      res.status(updateResponse.status).json({
        error: updateData?.error?.message || 'Failed to update the configured master Google Document.',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      employeeName: report.employeeName,
      totalActualTime: report.totalActualTime,
      submittedAt: new Date().toISOString(),
    });
  } catch {
    res.status(502).json({ error: 'Network error while communicating with Google Docs API.' });
  }
}
