import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleDocsBatchRequests,
  buildGoogleDocsReportPayload,
  formatReportPlainText,
  formatReportRichHtml,
  inspectGoogleDocEnd,
  parseTimesheetHtml,
} from './timesheetExtractor';

const SAMPLE_TIMESHEET_HTML = `
<!doctype html>
<html>
  <head><script>window.pwned = true; alert("xss");</script></head>
  <body>
    <span id="employee_name">Ramanand Dubey</span>
    <table>
      <thead>
        <tr>
          <th>Ticket ID</th>
          <th>Description</th>
          <th>Task Details</th>
          <th>Type</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>TCK-401<br><b>In Progress</b></td>
          <td>Fix checkout webhook timeout<script>evil()</script></td>
          <td>
            Client : Nuroast Coffee
            Service Type : Backend Maintenance
            Task Name : Webhook Timeout Patch
            Estimated Time : 45 min
            Actual Time : 30 min
            Status : Done
          </td>
          <td><input type="checkbox" data-on="Today Task" checked /></td>
        </tr>
        <tr>
          <td>TCK-402<br><b>Pending</b></td>
          <td>Update landing page hero copy</td>
          <td>
            Client : Acme Roasters
            Service Type : Frontend
            Task Name : Hero Copy Refresh
            Estimated Time : 20 min
            Actual Time : 25 min
          </td>
          <td><input type="checkbox" data-on="Today Task" /></td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
`;

test('parseTimesheetHtml preserves Nuroast extraction logic and strips scripts safely', () => {
  const report = parseTimesheetHtml(SAMPLE_TIMESHEET_HTML);

  assert.equal(report.employeeName, 'Ramanand Dubey');
  assert.equal(report.tasks.length, 2);
  assert.equal(report.todayTasks.length, 1);
  assert.equal(report.adhocTasks.length, 1);

  assert.equal(report.tasks[0].ticketId, 'TCK-401');
  assert.equal(report.tasks[0].description, 'Fix checkout webhook timeout');
  assert.equal(report.tasks[0].client, 'Nuroast Coffee');
  assert.equal(report.tasks[0].serviceType, 'Backend Maintenance');
  assert.equal(report.tasks[0].taskName, 'Webhook Timeout Patch');
  assert.equal(report.tasks[0].estimatedTime, 45);
  assert.equal(report.tasks[0].actualTime, 30);
  assert.equal(report.tasks[0].status, 'Done');
  assert.equal(report.tasks[0].category, 'today');

  // Fallback status from <b> inside Ticket ID cell when Status label is omitted in Task Details
  assert.equal(report.tasks[1].ticketId, 'TCK-402');
  assert.equal(report.tasks[1].status, 'Pending');
  assert.equal(report.tasks[1].category, 'adhoc');

  assert.equal(report.totalActualTime, 55);
  assert.equal(report.totalEstimatedTime, 65);
  assert.equal(report.todayActualTime, 30);
  assert.equal(report.adhocActualTime, 25);
});

test('formatReportPlainText and formatReportRichHtml remove serial numbering and Total Tasks count', () => {
  const report = parseTimesheetHtml(SAMPLE_TIMESHEET_HTML);
  const plain = formatReportPlainText(report);
  const html = formatReportRichHtml(report);

  // Must NOT contain serial numbers like "1- TCK-401" or "2- TCK-402"
  assert.doesNotMatch(plain, /\b1-\s*TCK-401/);
  assert.doesNotMatch(plain, /\b2-\s*TCK-402/);
  assert.doesNotMatch(html, /\b1-\s*TCK-401/);
  assert.doesNotMatch(html, /\b2-\s*TCK-402/);

  // Must NOT contain "Total Tasks"
  assert.doesNotMatch(plain, /Total Tasks/i);
  assert.doesNotMatch(html, /Total Tasks/i);

  // Must follow exact clean format and keep Total Actual Time
  assert.ok(plain.includes("RAMANAND DUBEY's Task"));
  assert.ok(plain.includes('TCK-401: Fix checkout webhook timeout - Time: 30min, Status: Done.'));
  assert.ok(plain.includes('Total Actual Time: 55 min'));

  assert.ok(
    html.includes(
      '<strong>TCK-401:</strong> Fix checkout webhook timeout - <strong>Time:</strong> 30min, <strong>Status:</strong> Done.'
    )
  );
  assert.ok(html.includes('<strong>Total Actual Time:</strong> 55 min'));
});

test('buildGoogleDocsReportPayload enforces strictly ONE blank line between employee reports and zero duplicate bold requests', () => {
  const report = parseTimesheetHtml(SAMPLE_TIMESHEET_HTML);

  // Empty doc: no leading blank lines, no trailing blank lines
  const emptyDocPayload = buildGoogleDocsReportPayload(report, { docIsEmpty: true });
  assert.ok(emptyDocPayload.text.startsWith("RAMANAND DUBEY's Task\n"));
  assert.ok(emptyDocPayload.text.endsWith('Total Actual Time: 55 min'));
  assert.doesNotMatch(emptyDocPayload.text, /Total Tasks/i);
  assert.doesNotMatch(emptyDocPayload.text, /\b1-\s*TCK-401/);

  // Existing doc ending directly after previous report text (0 trailing newlines before final doc \n):
  // Must prepend exactly "\n\n" -> 1 blank line separating previous report and next employee heading
  const secondReportPayload = buildGoogleDocsReportPayload(report, {
    docIsEmpty: false,
    existingTrailingNewlinesBeforeEnd: 0,
  });
  assert.ok(secondReportPayload.text.startsWith("\n\nRAMANAND DUBEY's Task\n"));

  // Existing doc already ending with 1 extra newline before final doc \n:
  // Must prepend only "\n" so combined separation is still strictly 1 blank line
  const oneTrailingPayload = buildGoogleDocsReportPayload(report, {
    docIsEmpty: false,
    existingTrailingNewlinesBeforeEnd: 1,
  });
  assert.ok(oneTrailingPayload.text.startsWith("\nRAMANAND DUBEY's Task\n"));
  assert.ok(!oneTrailingPayload.text.startsWith("\n\n"));

  // Verify inspectGoogleDocEnd parses standard Google Docs JSON accurately
  const mockDoc = {
    body: {
      content: [
        {
          endIndex: 35,
          paragraph: {
            elements: [{ textRun: { content: 'Total Actual Time: 90 min\n' } }],
          },
        },
      ],
    },
  };
  const endInfo = inspectGoogleDocEnd(mockDoc);
  assert.equal(endInfo.insertIndex, 34);
  assert.equal(endInfo.docIsEmpty, false);
  assert.equal(endInfo.existingTrailingNewlinesBeforeEnd, 0);

  // Verify buildGoogleDocsBatchRequests emits NO duplicate updateTextStyle ranges
  const requests = buildGoogleDocsBatchRequests(34, secondReportPayload);
  const boldUpdates = requests.filter(
    (r) => (r as any).updateTextStyle?.textStyle?.bold === true
  );
  assert.equal(boldUpdates.length, secondReportPayload.boldRanges.length);
  const rangeKeys = boldUpdates.map(
    (r) => `${(r as any).updateTextStyle.range.startIndex}:${(r as any).updateTextStyle.range.endIndex}`
  );
  assert.equal(new Set(rangeKeys).size, rangeKeys.length);
});
