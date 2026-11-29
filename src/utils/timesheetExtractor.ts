import type {
  BoldRange,
  ExtractedTimesheetReport,
  ExtractedTimesheetTask,
  GoogleDocsPayload,
} from '../types';

export const DEFAULT_TEAM_ID = 'nuroast-main';

export function cleanText(text: unknown): string {
  return String(text ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripDangerousHtml(rawHtml: string): string {
  // Remove script, style, iframe, object, embed, link, meta tags and inline event handlers
  return String(rawHtml || '')
    .replace(/<(script|style|iframe|object|embed|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|link|meta)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

export function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function extractLabeledDetail(text: string, label: string): string {
  const regex = new RegExp(
    label +
      '\\s*:\\s*(.*?)(?=\\s+(?:Client|Service Type|Task Name|Estimated Time|Actual Time|Status)\\s*:|$)',
    'i'
  );
  const match = text.match(regex);
  return match ? cleanText(match[1]) : '';
}

export function extractLabeledMinutes(text: string, label: string): number {
  const regex = new RegExp(
    label + '\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*(?:min|mins|minutes)?',
    'i'
  );
  const match = text.match(regex);
  if (!match) return 0;
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function calculateMinutesSum(
  tasks: ExtractedTimesheetTask[],
  field: 'actualTime' | 'estimatedTime'
): number {
  const sum = tasks.reduce((total, task) => {
    const value = Number(task[field]);
    return Number.isFinite(value) && value >= 0 ? total + value : total;
  }, 0);
  return Math.round(sum * 100) / 100;
}

export function buildReportFromTasks(
  employeeName: string,
  tasks: ExtractedTimesheetTask[]
): ExtractedTimesheetReport {
  const normalizedTasks = tasks.map((task, idx) => ({
    ...task,
    id: task.id || `row-${idx + 1}`,
    ticketId: cleanText(task.ticketId),
    description: cleanText(task.description),
    client: cleanText(task.client),
    serviceType: cleanText(task.serviceType),
    taskName: cleanText(task.taskName),
    estimatedTime: Number.isFinite(Number(task.estimatedTime)) ? Math.max(0, Number(task.estimatedTime)) : 0,
    actualTime: Number.isFinite(Number(task.actualTime)) ? Math.max(0, Number(task.actualTime)) : 0,
    status: cleanText(task.status) || 'Done',
    category: task.category === 'today' ? 'today' : 'adhoc',
  })) as ExtractedTimesheetTask[];

  const todayTasks = normalizedTasks.filter((t) => t.category === 'today');
  const adhocTasks = normalizedTasks.filter((t) => t.category === 'adhoc');

  return {
    employeeName: cleanText(employeeName),
    tasks: normalizedTasks,
    todayTasks,
    adhocTasks,
    totalActualTime: calculateMinutesSum(normalizedTasks, 'actualTime'),
    totalEstimatedTime: calculateMinutesSum(normalizedTasks, 'estimatedTime'),
    todayActualTime: calculateMinutesSum(todayTasks, 'actualTime'),
    adhocActualTime: calculateMinutesSum(adhocTasks, 'actualTime'),
    adhocEstimatedTime: calculateMinutesSum(adhocTasks, 'estimatedTime'),
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripTags(htmlFragment: string): string {
  return cleanText(decodeHtmlEntities(htmlFragment.replace(/<[^>]+>/g, ' ')));
}

/**
 * Parses an uploaded HTML timesheet preserving 100% of Nuroast script.js extraction logic
 * while neutralizing all script tags and untrusted HTML before inspection.
 */
export function parseTimesheetHtml(rawHtml: string): ExtractedTimesheetReport {
  const sanitized = stripDangerousHtml(rawHtml);

  // Browser environment with native DOMParser (never executes scripts in parseFromString)
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(sanitized, 'text/html');

    const employeeName = cleanText(doc.querySelector('#employee_name')?.textContent || '');
    const tasks: ExtractedTimesheetTask[] = [];

    const tables = Array.from(doc.querySelectorAll('table'));
    tables.forEach((table) => {
      const headers: string[] = [];
      const theadThs = Array.from(table.querySelectorAll('thead th'));

      if (theadThs.length > 0) {
        theadThs.forEach((th) => headers.push(cleanText(th.textContent).toLowerCase()));
      } else {
        const firstRow = table.querySelector('tr');
        if (firstRow) {
          Array.from(firstRow.querySelectorAll('th, td')).forEach((cell) =>
            headers.push(cleanText(cell.textContent).toLowerCase())
          );
        }
      }

      const ticketIndex = headers.findIndex((h) => h === 'ticket id');
      const descriptionIndex = headers.findIndex((h) => h === 'description');
      const taskDetailsIndex = headers.findIndex((h) => h === 'task details');

      if (ticketIndex === -1 || descriptionIndex === -1 || taskDetailsIndex === -1) {
        return;
      }

      const rows = Array.from(table.querySelectorAll('tbody tr'));
      rows.forEach((row) => {
        const cells = Array.from(row.children).filter(
          (el): el is HTMLTableCellElement => el.tagName.toLowerCase() === 'td'
        );

        if (
          !cells.length ||
          ticketIndex >= cells.length ||
          descriptionIndex >= cells.length ||
          taskDetailsIndex >= cells.length
        ) {
          return;
        }

        const ticketClone = cells[ticketIndex].cloneNode(true) as HTMLElement;
        const ticketBold = ticketClone.querySelector('b');
        const ticketStatus = cleanText(ticketBold?.textContent || '');
        ticketClone.querySelectorAll('b, br').forEach((el) => el.remove());
        const ticketId = cleanText(ticketClone.textContent || '');

        const description = cleanText(cells[descriptionIndex].textContent || '');
        const detailsText = cleanText(cells[taskDetailsIndex].textContent || '');

        const client = extractLabeledDetail(detailsText, 'Client');
        const serviceType = extractLabeledDetail(detailsText, 'Service Type');
        const taskName = extractLabeledDetail(detailsText, 'Task Name');
        const estimatedTime = extractLabeledMinutes(detailsText, 'Estimated Time');
        const actualTime = extractLabeledMinutes(detailsText, 'Actual Time');
        const detailStatus = extractLabeledDetail(detailsText, 'Status');
        const status = detailStatus || ticketStatus || 'Done';

        const toggle = row.querySelector<HTMLInputElement>(
          'input[type="checkbox"][data-on="Today Task"]'
        );
        let category: 'today' | 'adhoc' = 'adhoc';
        if (toggle) {
          category = toggle.checked || toggle.hasAttribute('checked') ? 'today' : 'adhoc';
        } else {
          const rowText = cleanText(row.textContent || '');
          if (/Today\s*Task/i.test(rowText)) {
            category = 'today';
          }
        }

        if (ticketId || description) {
          tasks.push({
            id: `extracted-${tasks.length + 1}`,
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
      });
    });

    return buildReportFromTasks(employeeName, tasks);
  }

  // Pure Node.js fallback parser (enables fast deterministic unit tests without JSDOM)
  const empMatch = sanitized.match(/id\s*=\s*["']employee_name["'][^>]*>([\s\S]*?)<\//i);
  const employeeName = empMatch ? stripTags(empMatch[1]) : '';
  const tasks: ExtractedTimesheetTask[] = [];

  const tableRegex = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = tableRegex.exec(sanitized)) !== null) {
    const tableHtml = tableMatch[1];
    const headers: string[] = [];

    const theadMatch = tableHtml.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i);
    if (theadMatch) {
      const thRegex = /<th\b[^>]*>([\s\S]*?)<\/th>/gi;
      let thMatch: RegExpExecArray | null;
      while ((thMatch = thRegex.exec(theadMatch[1])) !== null) {
        headers.push(stripTags(thMatch[1]).toLowerCase());
      }
    } else {
      const firstTr = tableHtml.match(/<tr\b[^>]*>([\s\S]*?)<\/tr>/i);
      if (firstTr) {
        const cellRegex = /<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi;
        let cellMatch: RegExpExecArray | null;
        while ((cellMatch = cellRegex.exec(firstTr[1])) !== null) {
          headers.push(stripTags(cellMatch[1]).toLowerCase());
        }
      }
    }

    const ticketIndex = headers.findIndex((h) => h === 'ticket id');
    const descriptionIndex = headers.findIndex((h) => h === 'description');
    const taskDetailsIndex = headers.findIndex((h) => h === 'task details');

    if (ticketIndex === -1 || descriptionIndex === -1 || taskDetailsIndex === -1) {
      continue;
    }

    const tbodyMatch = tableHtml.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
    const bodyHtml = tbodyMatch ? tbodyMatch[1] : tableHtml;
    const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowRegex.exec(bodyHtml)) !== null) {
      const rowHtml = rowMatch[1];
      const cells: string[] = [];
      const tdRegex = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
      let tdMatch: RegExpExecArray | null;
      while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
        cells.push(tdMatch[1]);
      }

      if (
        !cells.length ||
        ticketIndex >= cells.length ||
        descriptionIndex >= cells.length ||
        taskDetailsIndex >= cells.length
      ) {
        continue;
      }

      const ticketHtml = cells[ticketIndex];
      const boldMatch = ticketHtml.match(/<b\b[^>]*>([\s\S]*?)<\/b>/i);
      const ticketStatus = boldMatch ? stripTags(boldMatch[1]) : '';
      const ticketId = stripTags(
        ticketHtml.replace(/<b\b[^>]*>[\s\S]*?<\/b>/gi, '').replace(/<br\s*\/?>/gi, ' ')
      );

      const description = stripTags(cells[descriptionIndex]);
      const detailsText = stripTags(cells[taskDetailsIndex]);

      const client = extractLabeledDetail(detailsText, 'Client');
      const serviceType = extractLabeledDetail(detailsText, 'Service Type');
      const taskName = extractLabeledDetail(detailsText, 'Task Name');
      const estimatedTime = extractLabeledMinutes(detailsText, 'Estimated Time');
      const actualTime = extractLabeledMinutes(detailsText, 'Actual Time');
      const detailStatus = extractLabeledDetail(detailsText, 'Status');
      const status = detailStatus || ticketStatus || 'Done';

      const toggleMatch = rowHtml.match(/<input\b[^>]*data-on\s*=\s*["']Today Task["'][^>]*>/i);
      let category: 'today' | 'adhoc' = 'adhoc';
      if (toggleMatch) {
        category = /\bchecked\b/i.test(toggleMatch[0]) ? 'today' : 'adhoc';
      } else if (/Today\s*Task/i.test(stripTags(rowHtml))) {
        category = 'today';
      }

      if (ticketId || description) {
        tasks.push({
          id: `extracted-${tasks.length + 1}`,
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
    }
  }

  return buildReportFromTasks(employeeName, tasks);
}

/**
 * Formats the report as clean plain text:
 * - NO task serial numbering (no "1- ", "2- ")
 * - NO "Total Tasks" line
 * - Clean format: "TICKET-ID: Description - Time: 30min, Status: Done."
 * - Retains "Total Actual Time: X min"
 */
export function formatReportPlainText(report: ExtractedTimesheetReport): string {
  const employeeHeading = `${(report.employeeName || 'UNKNOWN EMPLOYEE').toUpperCase()}'s Task`;
  const totalActualTime = calculateMinutesSum(report.tasks, 'actualTime');

  const lines: string[] = [employeeHeading, ''];

  report.tasks.forEach((task) => {
    const ticketPrefix = task.ticketId ? `${task.ticketId}: ` : '';
    const desc = task.description || task.taskName || 'Task update';
    const timeVal = Number.isFinite(task.actualTime) ? task.actualTime : 0;
    const statusVal = task.status || 'Done';
    lines.push(`${ticketPrefix}${desc} - Time: ${timeVal}min, Status: ${statusVal}.`);
  });

  lines.push('');
  lines.push(`Total Actual Time: ${totalActualTime} min`);

  return lines.join('\n').trim();
}

/**
 * Formats the report as clean inline-styled HTML for rich clipboard copy (Docs/Email/Slack):
 * - Matches plain text rules identically (NO serial numbering, NO Total Tasks)
 * - Bold ticket ID, Time:, Status:, Employee heading, and Total Actual Time:
 */
export function formatReportRichHtml(report: ExtractedTimesheetReport): string {
  const employeeHeading = `${escapeHtml((report.employeeName || 'UNKNOWN EMPLOYEE').toUpperCase())}'s Task`;
  const totalActualTime = calculateMinutesSum(report.tasks, 'actualTime');

  let html =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;">';
  html += `<p style="margin:0 0 10px 0;"><strong>${employeeHeading}</strong></p>`;

  report.tasks.forEach((task) => {
    const desc = escapeHtml(task.description || task.taskName || 'Task update');
    const timeVal = escapeHtml(String(Number.isFinite(task.actualTime) ? task.actualTime : 0));
    const statusVal = escapeHtml(task.status || 'Done');

    html += '<p style="margin:0 0 6px 0;">';
    if (task.ticketId) {
      html += `<strong>${escapeHtml(task.ticketId)}:</strong> `;
    }
    html += `${desc} - <strong>Time:</strong> ${timeVal}min, <strong>Status:</strong> ${statusVal}.`;
    html += '</p>';
  });

  html += `<p style="margin:10px 0 0 0;"><strong>Total Actual Time:</strong> ${escapeHtml(String(totalActualTime))} min</p>`;
  html += '</div>';

  return html;
}

/**
 * Generates clean HTML table representation for Copy HTML Table if needed,
 * using the exact escaped extracted task details.
 */
export function formatReportTableHtml(report: ExtractedTimesheetReport): string {
  let html = '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;">';
  html += '<thead><tr><th>Ticket ID</th><th>Description</th><th>Task Details</th></tr></thead><tbody>';

  report.tasks.forEach((task) => {
    const details: string[] = [];
    if (task.client) details.push(`Client : ${escapeHtml(task.client)}`);
    if (task.serviceType) details.push(`Service Type : ${escapeHtml(task.serviceType)}`);
    if (task.taskName) details.push(`Task Name : ${escapeHtml(task.taskName)}`);
    details.push(`<strong>Estimated Time:</strong> ${escapeHtml(String(task.estimatedTime))} min`);
    details.push(`<strong>Actual Time:</strong> ${escapeHtml(String(task.actualTime))} min`);
    details.push(`<strong>Status:</strong> ${escapeHtml(task.status || 'Done')}`);

    html += `<tr><td>${escapeHtml(task.ticketId)}</td><td>${escapeHtml(task.description)}</td><td>${details.join('<br>')}</td></tr>`;
  });

  html += '</tbody></table>';
  return html;
}

/**
 * Builds the exact text + non-duplicated boldRanges payload for Google Docs API batchUpdate:
 * - NO task serial numbering (no "1- ", "2- ")
 * - NO "Total Tasks" line
 * - Strictly ONE blank line between separate employee reports in the master document
 * - Zero trailing excessive blank lines (fixes old script.js "\n\n\n\n" & duplicate bold loop)
 */
export function buildGoogleDocsReportPayload(
  report: ExtractedTimesheetReport,
  options: { docIsEmpty: boolean; existingTrailingNewlinesBeforeEnd?: number }
): GoogleDocsPayload {
  let text = '';
  const boldRanges: BoldRange[] = [];

  const addText = (value: string) => {
    text += value;
  };

  const addBold = (value: string) => {
    const start = text.length;
    text += value;
    const end = text.length;
    if (end > start) {
      boldRanges.push({ start, end });
    }
  };

  // Single blank line separation when appending after an existing employee report:
  // In Google Docs, inserting at insertIndex = endIndex - 1 inserts right before the document's mandatory final "\n".
  // To have strictly ONE blank line between the previous report's last text line and this heading,
  // we need exactly 2 newlines ("\n\n") between the previous non-newline character and our heading.
  if (!options.docIsEmpty) {
    const trailing = Math.max(0, options.existingTrailingNewlinesBeforeEnd ?? 0);
    const neededNewlines = Math.max(0, 2 - trailing);
    if (neededNewlines > 0) {
      addText('\n'.repeat(neededNewlines));
    }
  }

  // Employee heading - BOLD
  addBold(`${(report.employeeName || 'UNKNOWN EMPLOYEE').toUpperCase()}'s Task`);
  addText('\n');

  // Task lines (NO serial numbering, clean single line per task)
  report.tasks.forEach((task) => {
    if (task.ticketId) {
      addBold(`${task.ticketId}:`);
      addText(' ');
    }
    const desc = task.description || task.taskName || 'Task update';
    addText(`${desc} - `);
    addBold('Time:');
    addText(` ${Number.isFinite(task.actualTime) ? task.actualTime : 0}min, `);
    addBold('Status:');
    addText(` ${task.status || 'Done'}.\n`);
  });

  // Total Actual Time (NO Total Tasks count, NO excessive trailing blank lines)
  const totalActualTime = calculateMinutesSum(report.tasks, 'actualTime');
  addBold('Total Actual Time:');
  addText(` ${totalActualTime} min`);

  return { text, boldRanges };
}

/**
 * Inspects a Google Docs API document JSON body to compute insertIndex and trailing newlines
 * so appending guarantees strictly ONE blank line between employee reports.
 */
export function inspectGoogleDocEnd(documentData: any): {
  insertIndex: number;
  docIsEmpty: boolean;
  existingTrailingNewlinesBeforeEnd: number;
} {
  let content: any[] = [];

  if (documentData?.tabs?.length && documentData.tabs[0]?.documentTab?.body?.content) {
    content = documentData.tabs[0].documentTab.body.content;
  } else if (documentData?.body?.content) {
    content = documentData.body.content;
  }

  if (!content.length) {
    return { insertIndex: 1, docIsEmpty: true, existingTrailingNewlinesBeforeEnd: 0 };
  }

  let endIndex = 1;
  let fullText = '';

  for (const element of content) {
    if (typeof element?.endIndex === 'number') {
      endIndex = Math.max(endIndex, element.endIndex);
    }
    const elements = element?.paragraph?.elements;
    if (Array.isArray(elements)) {
      for (const pe of elements) {
        if (typeof pe?.textRun?.content === 'string') {
          fullText += pe.textRun.content;
        }
      }
    }
  }

  const insertIndex = Math.max(1, endIndex - 1);
  // Google Docs body always ends with a single structural "\n" at endIndex - 1.
  const textBeforeFinalNewline = fullText.endsWith('\n') ? fullText.slice(0, -1) : fullText;
  const docIsEmpty = textBeforeFinalNewline.trim().length === 0;

  let trailingNewlines = 0;
  for (let i = textBeforeFinalNewline.length - 1; i >= 0; i--) {
    if (textBeforeFinalNewline[i] === '\n') {
      trailingNewlines++;
    } else {
      break;
    }
  }

  return {
    insertIndex,
    docIsEmpty,
    existingTrailingNewlinesBeforeEnd: trailingNewlines,
  };
}

/**
 * Generates Google Docs API batchUpdate requests without any duplicate bold styling calls.
 */
export function buildGoogleDocsBatchRequests(
  insertIndex: number,
  payload: GoogleDocsPayload
): Array<Record<string, unknown>> {
  const requests: Array<Record<string, unknown>> = [
    {
      insertText: {
        location: { index: insertIndex },
        text: payload.text,
      },
    },
    {
      updateTextStyle: {
        range: {
          startIndex: insertIndex,
          endIndex: insertIndex + payload.text.length,
        },
        textStyle: { bold: false },
        fields: 'bold',
      },
    },
  ];

  // Single deduplicated pass over boldRanges (fixes duplicate loop bug from legacy script.js)
  const seen = new Set<string>();
  for (const range of payload.boldRanges) {
    const startIndex = insertIndex + range.start;
    const endIndex = insertIndex + range.end;
    const key = `${startIndex}:${endIndex}`;
    if (endIndex > startIndex && !seen.has(key)) {
      seen.add(key);
      requests.push({
        updateTextStyle: {
          range: { startIndex, endIndex },
          textStyle: { bold: true },
          fields: 'bold',
        },
      });
    }
  }

  return requests;
}
