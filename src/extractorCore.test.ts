import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOOGLE_CLIENT_ID,
  GOOGLE_DOC_ID,
  GOOGLE_SCOPES,
  buildGoogleDocsBatchUpdateRequests,
  calculateTaskTime,
  cleanText,
  escapeHtml,
  extractDetail,
  extractTime,
  findHeaderIndex,
  formatFileSize,
  generateEmailHtml,
  generateEmailText,
  generateGoogleDocText,
  getGoogleDocumentEndIndex,
  getStatusVariant,
} from './extractorCore.js';
import {
  TOKEN_EXPIRY_BUFFER_MS,
  computeTokenExpiry,
  formatFirebaseAuthError,
  isAccessTokenValid,
  isGoogleAuthErrorStatus,
} from './authHelpers.js';
import {
  THEME_STORAGE_KEY,
  getNextTheme,
  resolveInitialTheme,
} from './themeManager.js';

test('preserves exact legacy Google OAuth Client ID, Master Doc ID, and scopes', () => {
  assert.equal(
    GOOGLE_CLIENT_ID,
    '622873108980-99tl9c5jchblkv4u76fcme19fkpt7jqp.apps.googleusercontent.com'
  );
  assert.equal(GOOGLE_DOC_ID, '1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4');
  assert.ok(GOOGLE_SCOPES.includes('https://www.googleapis.com/auth/documents'));
  assert.ok(GOOGLE_SCOPES.includes('https://www.googleapis.com/auth/userinfo.profile'));
  assert.ok(GOOGLE_SCOPES.includes('https://www.googleapis.com/auth/userinfo.email'));
});

test('extractDetail and extractTime parse legacy task detail strings accurately', () => {
  const details = cleanText(
    'Client : Nuroast Commerce   Service Type : Backend Dev Task Name : Webhook Fix Estimated Time : 45 mins Actual Time : 35.5 min Status : In Progress'
  );
  assert.equal(extractDetail(details, 'Client'), 'Nuroast Commerce');
  assert.equal(extractDetail(details, 'Service Type'), 'Backend Dev');
  assert.equal(extractDetail(details, 'Task Name'), 'Webhook Fix');
  assert.equal(extractTime(details, 'Estimated Time'), '45');
  assert.equal(extractTime(details, 'Actual Time'), '35.5');
  assert.equal(extractDetail(details, 'Status'), 'In Progress');
});

test('findHeaderIndex and calculateTaskTime handle normalized headers and numeric sums', () => {
  assert.equal(findHeaderIndex(['ticket id', 'description', 'task details'], 'Task Details'), 2);
  assert.equal(findHeaderIndex(['ticket id', 'description'], 'Task Details'), -1);

  const tasks = [
    { estimatedTime: '30', actualTime: '25' },
    { estimatedTime: '45.5', actualTime: '40.5' },
    { estimatedTime: '', actualTime: '' },
  ];
  assert.equal(calculateTaskTime(tasks, 'estimatedTime'), 75.5);
  assert.equal(calculateTaskTime(tasks, 'actualTime'), 65.5);
});

test('generateEmailHtml and generateEmailText omit serial numbering, retain duplicates and school names, preserve formatting, and escape XSS', () => {
  const tasks = [
    {
      ticketId: 'EDU 628967',
      description: 'Fixed checkout webhook retries',
      actualTime: '40',
      status: 'Closed',
    },
    {
      ticketId: 'EDU 628967',
      description: 'Fixed checkout webhook retries',
      actualTime: '20',
      status: 'Closed',
    },
    {
      ticketId: 'Prince Public School Budh Vihar',
      description: 'Updated form <script>alert(1)</script>',
      actualTime: '30',
      status: 'In Progress',
    },
  ];

  const html = generateEmailHtml('Ramanand Dubey', tasks);
  assert.ok(html.includes("<strong>RAMANAND DUBEY's Task</strong>"));
  assert.ok(html.includes('<strong>EDU 628967:</strong> Fixed checkout webhook retries'));
  assert.ok(html.includes('<strong>Prince Public School Budh Vihar:</strong> Updated form'));
  assert.ok(html.includes('<strong>Time:</strong> 40min, <strong>Status:</strong> Closed.'));
  assert.ok(html.includes('<strong>Total Tasks:</strong> 3'));
  assert.ok(html.includes('<strong>Total Actual Time:</strong> 90 min'));
  assert.equal((html.match(/<strong>EDU 628967:<\/strong>/g) || []).length, 2);
  assert.ok(!/<strong>\d+-\s/.test(html));
  assert.ok(!html.includes('<script>'));

  const text = generateEmailText('Ramanand Dubey', tasks);
  assert.ok(text.startsWith("RAMANAND DUBEY's Task\n\n"));
  assert.ok(text.includes('EDU 628967: Fixed checkout webhook retries - Time: 40min, Status: Closed.'));
  assert.ok(text.includes('Prince Public School Budh Vihar: Updated form'));
  assert.ok(!/^\d+-\s/m.test(text));
  assert.ok(text.includes('Total Tasks: 3'));
  assert.ok(text.includes('Total Actual Time: 90 min'));
});

test('generateGoogleDocText and buildGoogleDocsBatchUpdateRequests omit numbering & Total Tasks, preserve duplicates, align bold ranges, and end with one blank line', () => {
  const report = {
    employeeName: 'Ramanand Dubey',
    totalTask: 4,
    totalActualTime: 300,
    tasks: [
      {
        ticketId: 'EDU 628967',
        description: 'Copy previous year form for 2027-28.',
        actualTime: '90',
        status: 'Closed',
      },
      {
        ticketId: 'EDU 628967',
        description: 'Copy previous year form for 2027-28.',
        actualTime: '30',
        status: 'Closed',
      },
      {
        ticketId: 'Prince Public School Budh Vihar',
        description: 'Prince Public School, Budh Vihar form work is in progress.',
        actualTime: '60',
        status: 'Closed',
      },
      {
        ticketId: 'LAXMAN PUBLIC SCHOOL',
        description: 'LAXMAN PUBLIC SCHOOL form changes on the form.',
        actualTime: '120',
        status: 'Hold',
      },
    ],
  };

  const docData = generateGoogleDocText(report);
  const boldSlices = docData.boldRanges.map((r) => docData.text.slice(r.start, r.end));
  assert.deepEqual(boldSlices, [
    "RAMANAND DUBEY's Task",
    'EDU 628967:',
    'Time:',
    'Status:',
    'EDU 628967:',
    'Time:',
    'Status:',
    'Prince Public School Budh Vihar:',
    'Time:',
    'Status:',
    'LAXMAN PUBLIC SCHOOL:',
    'Time:',
    'Status:',
    'Total Actual Time:',
  ]);

  assert.ok(!/^\d+-\s/m.test(docData.text));
  assert.ok(!docData.text.includes('Total Tasks'));
  assert.equal((docData.text.match(/EDU 628967:/g) || []).length, 2);
  assert.ok(docData.text.endsWith('Total Actual Time: 300 min\n\n'));
  assert.ok(!docData.text.endsWith('\n\n\n'));

  const requests = buildGoogleDocsBatchUpdateRequests(15, docData);
  assert.equal(requests.length, 16);
  assert.equal(requests[0].insertText.location.index, 15);
  assert.equal(requests[2].updateTextStyle.range.startIndex, 15);
});

test('authHelpers validate short-lived OAuth token expiration and map Firebase auth errors', () => {
  const now = 1_700_000_000_000;
  const expiresAt = computeTokenExpiry(3600, now);
  assert.equal(expiresAt, now + 3600 * 1000 - TOKEN_EXPIRY_BUFFER_MS);
  assert.equal(isAccessTokenValid('tok-123', expiresAt, now + 1000), true);
  assert.equal(isAccessTokenValid('tok-123', expiresAt, expiresAt), false);
  assert.equal(isAccessTokenValid('', expiresAt, now), false);
  assert.equal(isAccessTokenValid(null, expiresAt, now), false);

  assert.equal(isGoogleAuthErrorStatus(401), true);
  assert.equal(isGoogleAuthErrorStatus(200), false);
  assert.equal(isGoogleAuthErrorStatus(500), false);

  assert.ok(formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }).includes('cancelled'));
  assert.ok(formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }).includes('Authorized domains'));
});

test('getGoogleDocumentEndIndex supports tabbed and standard Docs payloads', () => {
  assert.equal(
    getGoogleDocumentEndIndex({
      tabs: [{ documentTab: { body: { content: [{ endIndex: 10 }, { endIndex: 42 }] } } }],
    }),
    42
  );
  assert.equal(
    getGoogleDocumentEndIndex({
      body: { content: [{ endIndex: 1 }, { endIndex: 18 }] },
    }),
    18
  );
  assert.equal(getGoogleDocumentEndIndex({}), 1);
});

test('utility helpers escape HTML, format exact file sizes, and classify statuses', () => {
  assert.equal(escapeHtml('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(-5), '0 B');
  assert.equal(formatFileSize(59), '59 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1024), '1.0 KB');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(458752), '448.0 KB');
  assert.equal(getStatusVariant('Done'), 'success');
  assert.equal(getStatusVariant('In Progress'), 'warning');
  assert.equal(getStatusVariant('Blocked'), 'error');
});

test('themeManager resolves persisted, system, and toggled Light/Dark states accurately', () => {
  assert.equal(THEME_STORAGE_KEY, 'ttm-theme');
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme('invalid', false), 'light');
  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'light');
});
