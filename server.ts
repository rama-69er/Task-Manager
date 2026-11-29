import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  buildGoogleDocsBatchRequests,
  buildGoogleDocsReportPayload,
  buildReportFromTasks,
  cleanText,
  inspectGoogleDocEnd,
} from './src/utils/timesheetExtractor';
import type { ExtractedTimesheetTask } from './src/types';

const PORT = Number(process.env.PORT) || 3000;
const MASTER_GOOGLE_DOC_ID =
  process.env.GOOGLE_DOCS_MASTER_ID || '1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4';
const RATE_LIMIT_MAX = Math.max(1, Number(process.env.GOOGLE_DOCS_RATE_LIMIT_PER_MIN) || 10);
const RATE_LIMIT_WINDOW_MS = 60_000;

// In-memory sliding-window rate limiter keyed by client IP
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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: "Team's Task Manager" });
  });

  app.get('/api/config/public', (_req, res) => {
    const suffix = MASTER_GOOGLE_DOC_ID.slice(-6);
    res.json({
      appName: "Team's Task Manager",
      masterDocConfigured: Boolean(MASTER_GOOGLE_DOC_ID),
      masterDocHint: `...${suffix}`,
    });
  });

  /**
   * Server-side Google Docs submission proxy.
   * - Validates user's Google OAuth Bearer token via Google Docs API
   * - Enforces the server-configured MASTER_GOOGLE_DOC_ID (prevents arbitrary doc writes)
   * - Formats report without serial numbers or Total Tasks count, with strictly ONE blank line separator
   */
  app.post('/api/google-docs/submit', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many report submissions. Please wait a minute and try again.',
      });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearerMatch = authHeader.match(/^Bearer\s+([A-Za-z0-9\-._~+/]+=*)$/);
    if (!bearerMatch) {
      res.status(401).json({
        error: 'Missing or invalid Google authorization token. Please connect your Google account first.',
      });
      return;
    }
    const accessToken = bearerMatch[1];

    const employeeName = cleanText(req.body?.employeeName).slice(0, 120);
    if (!employeeName) {
      res.status(400).json({ error: 'Employee name is required before submitting a report.' });
      return;
    }

    const sanitizedTasks = validateAndSanitizeTasks(req.body?.tasks);
    if (!sanitizedTasks) {
      res.status(400).json({ error: 'At least one valid task entry is required.' });
      return;
    }

    const report = buildReportFromTasks(employeeName, sanitizedTasks);

    try {
      // 1. Fetch current master document metadata to determine exact end index and trailing newlines
      const getUrl = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(
        MASTER_GOOGLE_DOC_ID
      )}?includeTabsContent=true`;
      const docResponse = await fetch(getUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const docData = await docResponse.json().catch(() => ({}));
      if (!docResponse.ok) {
        const message =
          docData?.error?.message ||
          (docResponse.status === 401 || docResponse.status === 403
            ? 'Your Google account does not have edit access to the configured master Google Document.'
            : 'Unable to read the configured master Google Document.');
        res.status(docResponse.status === 401 || docResponse.status === 403 ? docResponse.status : 502).json({
          error: message,
        });
        return;
      }

      // 2. Compute exact insert position and build strictly formatted payload (no duplicate bold loops)
      const { insertIndex, docIsEmpty, existingTrailingNewlinesBeforeEnd } =
        inspectGoogleDocEnd(docData);
      const payload = buildGoogleDocsReportPayload(report, {
        docIsEmpty,
        existingTrailingNewlinesBeforeEnd,
      });
      const requests = buildGoogleDocsBatchRequests(insertIndex, payload);

      // 3. Append formatted report to master Google Document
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
        const message =
          updateData?.error?.message || 'Failed to append report to the master Google Document.';
        res.status(updateResponse.status === 401 || updateResponse.status === 403 ? updateResponse.status : 502).json({
          error: message,
        });
        return;
      }

      res.json({
        ok: true,
        employeeName: report.employeeName,
        totalActualTime: report.totalActualTime,
        submittedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Google Docs submission proxy error:', error instanceof Error ? error.message : 'Unknown error');
      res.status(502).json({
        error: 'Network error while contacting Google Docs API. Please try again.',
      });
    }
  });

  // Frontend serving (Vite dev middleware in dev, dist/ in production)
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Team's Task Manager running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
