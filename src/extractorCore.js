/**
 * Core HTML timesheet extraction, report formatting, and Google Docs payload builder.
 * Preserves the complete legacy Nuroast extraction algorithm and report structure.
 */

export const GOOGLE_CLIENT_ID =
  '622873108980-99tl9c5jchblkv4u76fcme19fkpt7jqp.apps.googleusercontent.com';

export const GOOGLE_DOC_ID = '1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4';

export const GOOGLE_SCOPES =
  'https://www.googleapis.com/auth/documents ' +
  'https://www.googleapis.com/auth/userinfo.profile ' +
  'https://www.googleapis.com/auth/userinfo.email';

export function findHeaderIndex(headers, name) {
  const target = String(name || '').toLowerCase();
  return headers.findIndex((header) => header === target);
}

export function cleanText(text) {
  return String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractDetail(text, label) {
  const regex = new RegExp(
    label +
      '\\s*:\\s*(.*?)(?=\\s+(?:Client|Service Type|Task Name|Estimated Time|Actual Time|Status)\\s*:|$)',
    'i'
  );
  const match = String(text || '').match(regex);
  return match ? cleanText(match[1]) : '';
}

export function extractTime(text, label) {
  const regex = new RegExp(
    label + '\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*(?:min|mins|minutes)?',
    'i'
  );
  const match = String(text || '').match(regex);
  return match ? match[1] : '';
}

export function calculateTaskTime(tasks, field) {
  const total = tasks.reduce((sum, task) => {
    const value = parseFloat(task[field]);
    if (!Number.isNaN(value)) {
      return sum + value;
    }
    return sum;
  }, 0);
  return Math.round(total * 100) / 100;
}

export function escapeHtml(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMinutesLabel(value) {
  if (value === '' || value == null) return '0 min';
  const num = parseFloat(value);
  if (Number.isNaN(num)) return `${value} min`;
  return `${num} min`;
}

/**
 * Extracts employee name, tasks, Today/Ad-hoc separation, and time totals
 * from a parsed HTML Document (via DOMParser).
 */
export function extractReportFromDocument(doc) {
  // Strip executable/embedded nodes before reading text
  if (doc && typeof doc.querySelectorAll === 'function') {
    doc.querySelectorAll('script, iframe, object, embed, style').forEach((node) => {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
  }

  const empEl = doc.querySelector('#employee_name');
  const employeeName = empEl ? cleanText(empEl.textContent) : '';

  const output = [];
  const tables = Array.from(doc.querySelectorAll('table'));

  tables.forEach((table) => {
    const headers = [];
    const theadHeaders = Array.from(table.querySelectorAll('thead th'));

    if (theadHeaders.length > 0) {
      theadHeaders.forEach((th) => {
        headers.push(cleanText(th.textContent).toLowerCase());
      });
    } else {
      const firstRow = table.querySelector('tr');
      if (firstRow) {
        Array.from(firstRow.querySelectorAll('th, td')).forEach((cell) => {
          headers.push(cleanText(cell.textContent).toLowerCase());
        });
      }
    }

    const ticketIndex = findHeaderIndex(headers, 'ticket id');
    const descriptionIndex = findHeaderIndex(headers, 'description');
    const taskDetailsIndex = findHeaderIndex(headers, 'task details');

    if (ticketIndex === -1 || descriptionIndex === -1 || taskDetailsIndex === -1) {
      return;
    }

    const bodyRows = Array.from(table.querySelectorAll('tbody tr'));
    const rows = bodyRows.length > 0 ? bodyRows : Array.from(table.querySelectorAll('tr'));

    rows.forEach((row, rowIdx) => {
      const cells = Array.from(row.children).filter(
        (child) => child.tagName && child.tagName.toLowerCase() === 'td'
      );

      if (!cells.length) return;
      if (
        ticketIndex >= cells.length ||
        descriptionIndex >= cells.length ||
        taskDetailsIndex >= cells.length
      ) {
        return;
      }

      // Skip fallback header row if table lacked <thead> and used <td> for headers
      if (
        theadHeaders.length === 0 &&
        rowIdx === 0 &&
        cleanText(cells[ticketIndex].textContent).toLowerCase() === 'ticket id' &&
        cleanText(cells[descriptionIndex].textContent).toLowerCase() === 'description'
      ) {
        return;
      }

      const ticketCellClone = cells[ticketIndex].cloneNode(true);
      const firstBold = ticketCellClone.querySelector('b');
      const ticketStatus = firstBold ? cleanText(firstBold.textContent) : '';

      ticketCellClone.querySelectorAll('b, br').forEach((node) => {
        if (node.parentNode) node.parentNode.removeChild(node);
      });

      const ticketId = cleanText(ticketCellClone.textContent);
      const description = cleanText(cells[descriptionIndex].textContent);
      const detailsText = cleanText(cells[taskDetailsIndex].textContent);

      const client = extractDetail(detailsText, 'Client');
      const serviceType = extractDetail(detailsText, 'Service Type');
      const taskName = extractDetail(detailsText, 'Task Name');
      const estimatedTime = extractTime(detailsText, 'Estimated Time');
      const actualTime = extractTime(detailsText, 'Actual Time');
      const detailStatus = extractDetail(detailsText, 'Status');
      const status = detailStatus || ticketStatus || 'Done';

      const toggle = row.querySelector('input[type="checkbox"][data-on="Today Task"]');
      let category = 'adhoc';

      if (toggle) {
        const isChecked =
          Boolean(toggle.checked) ||
          (typeof toggle.hasAttribute === 'function' && toggle.hasAttribute('checked'));
        category = isChecked ? 'today' : 'adhoc';
      } else {
        const rowText = cleanText(row.textContent);
        if (/Today\s*Task/i.test(rowText)) {
          category = 'today';
        }
      }

      const taskDetails = [];
      if (client) taskDetails.push('Client : ' + client);
      if (serviceType) taskDetails.push('Service Type : ' + serviceType);
      if (taskName) taskDetails.push('Task Name : ' + taskName);

      if (ticketId || description) {
        output.push({
          ticketId,
          description,
          client,
          serviceType,
          taskName,
          taskDetails,
          estimatedTime,
          actualTime,
          status,
          category,
        });
      }
    });
  });

  const todayTasks = output.filter((task) => task.category === 'today');
  const adhocTasks = output.filter((task) => task.category === 'adhoc');

  const totalActualTime = calculateTaskTime(output, 'actualTime');
  const totalEstimatedTime = calculateTaskTime(output, 'estimatedTime');
  const todayTotalTime = calculateTaskTime(todayTasks, 'actualTime');
  const adhocActualTime = calculateTaskTime(adhocTasks, 'actualTime');
  const adhocEstimatedTime = calculateTaskTime(adhocTasks, 'estimatedTime');

  return {
    employeeName,
    tasks: output,
    todayTasks,
    adhocTasks,
    totalTask: output.length,
    todayTotalTime,
    totalActualTime,
    totalEstimatedTime,
    adhocSummary: {
      totalTask: adhocTasks.length,
      estimatedTime: adhocEstimatedTime,
      actualTime: adhocActualTime,
    },
  };
}

export function generateCopiedTaskGroupHtml(tasks) {
  let html = '';
  tasks.forEach((task, index) => {
    html += '<div style="margin-left:16px;margin-bottom:8px;">';
    html +=
      '<strong>' +
      (index + 1) +
      '- ' +
      escapeHtml(task.ticketId) +
      ':</strong> ';
    html += escapeHtml(task.description);
    html +=
      ' - <strong>Time:</strong> ' +
      escapeHtml(task.actualTime || '0') +
      'min, ';
    html +=
      '<strong>Status:</strong> ' +
      escapeHtml(task.status || 'Done') +
      '.';
    html += '</div>';
  });
  return html;
}

export function generateEmailHtml(employeeName, tasks) {
  const totalTasks = tasks.length;
  const totalActualTime = calculateTaskTime(tasks, 'actualTime');

  let html =
    '<div style="' +
    'font-family:Arial,Helvetica,sans-serif;' +
    'font-size:14px;' +
    'line-height:1.6;' +
    'color:#1f2937;' +
    '">';

  html +=
    '<p><strong>' +
    escapeHtml(employeeName || 'Unknown Employee').toUpperCase() +
    "'s Task</strong></p>";

  html += generateCopiedTaskGroupHtml(tasks);

  html +=
    '<p style="margin-top:12px;"><strong>Total Tasks:</strong> ' +
    totalTasks +
    '</p>';

  html +=
    '<p><strong>Total Actual Time:</strong> ' +
    totalActualTime +
    ' min</p>';

  html += '</div>';
  return html;
}

export function generateCopiedTaskGroupText(tasks) {
  let text = '';
  tasks.forEach((task, index) => {
    text += index + 1 + '- ' + task.ticketId + ': ';
    text += task.description;
    text +=
      ' - Time: ' +
      (task.actualTime || '0') +
      'min, Status: ' +
      (task.status || 'Done') +
      '.';
    text += '\n\n';
  });
  return text;
}

export function generateEmailText(employeeName, tasks) {
  const totalTasks = tasks.length;
  const totalActualTime = calculateTaskTime(tasks, 'actualTime');

  let text =
    (employeeName || 'Unknown Employee').toUpperCase() + "'s Task\n\n";
  text += generateCopiedTaskGroupText(tasks);
  text += 'Total Tasks: ' + totalTasks + '\n\n';
  text += 'Total Actual Time: ' + totalActualTime + ' min';

  return text.trim();
}

export function generateGoogleDocText(report) {
  let text = '';
  const boldRanges = [];

  function addText(value) {
    text += value;
  }

  function addBold(value) {
    const start = text.length;
    text += value;
    const end = text.length;
    boldRanges.push({ start, end });
  }

  addBold((report.employeeName || 'Unknown Employee').toUpperCase() + "'s Task");
  addText('\n\n');

  report.tasks.forEach((task, index) => {
    addBold(index + 1 + '- ' + task.ticketId + ':');
    addText(' ' + task.description);
    addText(' - ');
    addBold('Time:');
    addText(' ' + (task.actualTime || '0') + 'min, ');
    addBold('Status:');
    addText(' ' + (task.status || 'Done') + '.');
    addText('\n\n');
  });

  addBold('Total Tasks:');
  addText(' ' + report.totalTask + '\n\n');

  addBold('Total Actual Time:');
  addText(' ' + report.totalActualTime + ' min\n\n\n\n');

  return { text, boldRanges };
}

export function buildGoogleDocsBatchUpdateRequests(insertIndex, reportData) {
  const requests = [
    {
      insertText: {
        location: { index: insertIndex },
        text: reportData.text,
      },
    },
    {
      updateTextStyle: {
        range: {
          startIndex: insertIndex,
          endIndex: insertIndex + reportData.text.length,
        },
        textStyle: { bold: false },
        fields: 'bold',
      },
    },
  ];

  reportData.boldRanges.forEach((range) => {
    requests.push({
      updateTextStyle: {
        range: {
          startIndex: insertIndex + range.start,
          endIndex: insertIndex + range.end,
        },
        textStyle: { bold: true },
        fields: 'bold',
      },
    });
  });

  return requests;
}

export function getGoogleDocumentEndIndex(documentData) {
  if (documentData && documentData.tabs && documentData.tabs.length) {
    const tab = documentData.tabs[0];
    if (
      tab.documentTab &&
      tab.documentTab.body &&
      tab.documentTab.body.content &&
      tab.documentTab.body.content.length
    ) {
      const content = tab.documentTab.body.content;
      return content[content.length - 1].endIndex;
    }
  }

  if (
    documentData &&
    documentData.body &&
    documentData.body.content &&
    documentData.body.content.length
  ) {
    const content = documentData.body.content;
    return content[content.length - 1].endIndex;
  }

  return 1;
}

export function getGoogleApiError(data) {
  if (data && data.error && data.error.message) {
    return data.error.message;
  }
  if (data && data.error_description) {
    return data.error_description;
  }
  return 'Google API request failed.';
}

export function getStatusVariant(status) {
  const normalized = cleanText(status).toLowerCase();
  if (/done|complete|resolved|closed|approved/.test(normalized)) return 'success';
  if (/progress|review|pending|working|hold|open|qa/.test(normalized)) return 'warning';
  if (/block|fail|cancel|reject|overdue|error/.test(normalized)) return 'error';
  return 'neutral';
}
