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
const RATE_LIMIT_MAX = Math.max(1, Number(process.env.GOOGLE_DOCS_RATE_LIMIT_PER_MIN) || 10);
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateLimiterBuckets = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateLimiterBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateLimiterBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimiterBuckets.set(key, timestamps);
  return false;
}

function validateAndSanitizeTasks(rawTasks: unknown): ExtractedTimesheetTask[] | null {
  if (!Array.isArray(rawTasks) || rawTasks.length === 0 || rawTasks.length > 300) {
    return null;
  }
  const result: ExtractedTimesheetTask[] = [];
  for (let i = 0; i < rawTasks.length; i++) {
    const item = rawTasks[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') return null;

    const ticketId = cleanText(item.ticketId).slice(0, 80);
    const description = cleanText(item.description).slice(0, 1000);
    const client = cleanText(item.client).slice(0, 120);
    const serviceType = cleanText(item.serviceType).slice(0, 120);
    const taskName = cleanText(item.taskName).slice(0, 160);
    const status = cleanText(item.status).slice(0, 60) || 'Done';
    const category = item.category === 'today' ? 'today' : 'adhoc';

    const estimatedTime = Number(item.estimatedTime ?? 0);
    const actualTime = Number(item.actualTime ?? 0);
    if (!Number.isFinite(estimatedTime) || estimatedTime < 0 || estimatedTime > 100000) return null;
    if (!Number.isFinite(actualTime) || actualTime < 0 || actualTime > 100000) return null;
    if (!ticketId && !description) return null;

    result.push({
      id: `task-${i + 1}`,
      ticketId,
      description,
      client,
      serviceType,
      taskName,
      estimatedTime,
      actualTime,
      status,
      category,
    });
  }
  return result;
}

export default async function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const forwarded = String(req.headers?.['x-forwarded-for'] || '');
  const clientIp = forwarded.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(clientIp)) {
    res.status(429).json({
      error: 'Too many report submissions. Please wait a minute and try again.',
    });
    return;
  }

  const authHeader = String(req.headers?.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+([A-Za-z0-9\-._~+/]+=*)$/);
  if (!bearerMatch) {
    res.status(401).json({
      error: 'Missing or invalid Google authorization token. Please connect your Google account first.',
    });
    return;
  }

  let body: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body);
    } catch {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body;
  }

  const accessToken = bearerMatch[1];
  const employeeName = cleanText(body.employeeName).slice(0, 120);
  if (!employeeName) {
    res.status(400).json({ error: 'Employee name is required before submitting a report.' });
    return;
  }

  const tasks = validateAndSanitizeTasks(body.tasks);
  if (!tasks) {
    res.status(400).json({ error: 'At least one valid task entry is required.' });
    return;
  }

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
