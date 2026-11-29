import React, { useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  CheckCircle2,
  Code2,
  Copy,
  FileSpreadsheet,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  getCachedGoogleDocsToken,
  requestGoogleDocsAccessToken,
} from '../lib/firebase';
import { SAMPLE_TIMESHEET_FILE_HTML } from '../lib/seedData';
import type { ExtractedTimesheetTask } from '../types';
import {
  buildReportFromTasks,
  formatReportPlainText,
  formatReportRichHtml,
  formatReportTableHtml,
  parseTimesheetHtml,
} from '../utils/timesheetExtractor';

export function TimesheetExtractorView() {
  const { showToast, openConfirmDialog, saveEmployeeReport, settings } = useWorkspace();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [employeeName, setEmployeeName] = useState('');
  const [tasks, setTasks] = useState<ExtractedTimesheetTask[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [googleConnectedEmail, setGoogleConnectedEmail] = useState<string | null>(null);
  const [googleStatusMessage, setGoogleStatusMessage] = useState<string>(
    'Connect your Google account to submit this report to the configured master Google Document.'
  );
  const [sendingDocs, setSendingDocs] = useState(false);

  const report = useMemo(() => buildReportFromTasks(employeeName, tasks), [employeeName, tasks]);
  const plainPreview = useMemo(() => formatReportPlainText(report), [report]);
  const richHtmlPreview = useMemo(() => formatReportRichHtml(report), [report]);
  const tableHtmlPreview = useMemo(() => formatReportTableHtml(report), [report]);

  const processHtmlString = (rawHtml: string, sourceLabel: string) => {
    setParseError(null);
    // Double-layer sanitization: DOMPurify strips any active scripts/event handlers before parsing
    const safeHtml = DOMPurify.sanitize(rawHtml, {
      WHOLE_DOCUMENT: true,
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'style'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    });

    const parsed = parseTimesheetHtml(safeHtml);
    setFileName(sourceLabel);
    setEmployeeName(parsed.employeeName);
    setTasks(parsed.tasks);

    if (parsed.tasks.length === 0) {
      setParseError(
        'No matching timesheet table found. Ensure the HTML contains columns labeled "Ticket ID", "Description", and "Task Details".'
      );
    } else {
      showToast(`Extracted ${parsed.tasks.length} task rows from ${sourceLabel}.`);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) {
      setParseError('Unsupported file format. Please upload an .html or .htm employee timesheet.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setParseError('File exceeds the 5 MB safety limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      processHtmlString(content, file.name);
    };
    reader.onerror = () => {
      setParseError('Unable to read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleCopyRichOrPlain = async (htmlContent: string, plainContent: string, label: string) => {
    try {
      if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
        const item = new ClipboardItem({
          'text/html': new Blob([htmlContent], { type: 'text/html' }),
          'text/plain': new Blob([plainContent], { type: 'text/plain' }),
        });
        await navigator.clipboard.write([item]);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(plainContent);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      showToast(`${label} copied to clipboard.`);
    } catch {
      showToast('Copy failed. Select the preview text manually to copy.', 'error');
    }
  };

  const handleConnectGoogleDocs = async () => {
    try {
      setGoogleStatusMessage('Requesting Google Docs permission...');
      const authResult = await requestGoogleDocsAccessToken();
      setGoogleConnectedEmail(authResult.email || 'Authorized Google Account');
      setGoogleStatusMessage(
        'Google account connected in memory. Review your report and click Send to Google Docs.'
      );
      showToast('Google account authorized for Google Docs.');
    } catch (err: any) {
      setGoogleStatusMessage(err?.message || 'Google authorization failed.');
      showToast(err?.message || 'Google authorization failed.', 'error');
    }
  };

  const executeGoogleDocsSubmission = async () => {
    let token = getCachedGoogleDocsToken();
    if (!token) {
      const authResult = await requestGoogleDocsAccessToken();
      token = authResult.accessToken;
      setGoogleConnectedEmail(authResult.email || 'Authorized Google Account');
    }

    setSendingDocs(true);
    try {
      const response = await fetch('/api/google-docs/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          employeeName: report.employeeName || 'Unknown Employee',
          tasks: report.tasks,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to submit report to Google Docs.');
      }

      await saveEmployeeReport({
        employeeName: report.employeeName || 'Unknown Employee',
        taskCount: report.tasks.length,
        totalActualTime: report.totalActualTime,
        totalEstimatedTime: report.totalEstimatedTime,
        todayActualTime: report.todayActualTime,
        adhocActualTime: report.adhocActualTime,
        formattedPreview: plainPreview,
        sentToGoogleDocs: true,
      });

      setGoogleStatusMessage(
        `Submitted to "${settings.googleDocTitle}" at ${new Date().toLocaleTimeString()}.`
      );
      showToast('Report appended to the master Google Document.');
    } catch (err: any) {
      const message = err?.message || 'Unable to submit to Google Docs.';
      setGoogleStatusMessage(message);
      showToast(message, 'error');
    } finally {
      setSendingDocs(false);
    }
  };

  const handleRequestGoogleDocsSubmit = () => {
    if (!report.tasks.length) {
      showToast('Upload or add at least one task before submitting.', 'error');
      return;
    }
    if (!report.employeeName.trim()) {
      showToast('Enter an employee name before submitting.', 'error');
      return;
    }

    // Mandatory explicit confirmation dialog before mutating user's Google Document
    openConfirmDialog({
      title: 'Append report to Master Google Document?',
      description: `This will append ${report.employeeName.toUpperCase()}'s Task (${report.totalActualTime} min total actual time) to your configured master Google Document with a single blank line separator.`,
      confirmLabel: 'Confirm & Send to Google Docs',
      onConfirm: executeGoogleDocsSubmission,
    });
  };

  const updateRow = (index: number, patch: Partial<ExtractedTimesheetTask>) => {
    setTasks((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const removeRow = (index: number) => {
    setTasks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addEmptyRow = () => {
    setTasks((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        ticketId: '',
        description: '',
        client: '',
        serviceType: '',
        taskName: '',
        estimatedTime: 0,
        actualTime: 0,
        status: 'Done',
        category: 'today',
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            HTML Timesheet Extractor
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload an employee HTML timesheet, edit extracted rows, copy clean text or HTML, and append directly to the master Google Document.
          </p>
        </div>

        <button
          type="button"
          onClick={() => processHtmlString(SAMPLE_TIMESHEET_FILE_HTML, 'sample-timesheet.html')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
          <span>Load Sample HTML</span>
        </button>
      </div>

      {/* Upload Drop Zone */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragActive(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.currentTarget === e.target) setDragActive(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragActive(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-xl border-2 border-dashed transition-colors ${
            tasks.length > 0 ? 'px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-left' : 'p-8 text-center'
          } ${
            dragActive
              ? 'border-[#EA580C] bg-orange-50/50 dark:bg-orange-950/20'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/30'
          }`}
        >
          <div className={tasks.length > 0 ? 'flex items-center gap-3 min-w-0' : ''}>
            <Upload className={`${tasks.length > 0 ? 'w-5 h-5 shrink-0' : 'w-8 h-8 mx-auto'} text-[#EA580C]`} />
            <div>
              <h3 className={`${tasks.length > 0 ? 'text-sm' : 'mt-3 text-base'} font-display font-bold text-slate-900 dark:text-white`}>
                {tasks.length > 0
                  ? `Active file: ${fileName || 'Timesheet HTML'}`
                  : 'Drag and drop an HTML employee timesheet'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Supported formats: .html, .htm · Uploaded files are sanitized before extraction (scripts are never executed).
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm"
            aria-label="Choose HTML timesheet file"
            onChange={(e) => handleFile(e.target.files?.[0])}
            className="sr-only"
          />

          <div className={tasks.length > 0 ? 'shrink-0' : 'mt-5 flex items-center justify-center gap-3'}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {fileName ? 'Upload Another File' : 'Choose HTML File'}
            </button>
          </div>
        </div>

        {parseError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            {parseError}
          </div>
        )}
      </section>

      {/* Extracted Data Review & Editor */}
      {tasks.length > 0 && (
        <div className="space-y-6">
          {/* Summary Bar & Employee Name */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <label
                  htmlFor="extractor-employee-name"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Employee Name
                </label>
                <input
                  id="extractor-employee-name"
                  type="text"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="Employee Name"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                  <div className="text-slate-500 dark:text-slate-400">Total Actual Time</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white">
                    {report.totalActualTime} min
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                  <div className="text-slate-500 dark:text-slate-400">Total Estimated</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white">
                    {report.totalEstimatedTime} min
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                  <div className="text-slate-500 dark:text-slate-400">Today Task Time</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white">
                    {report.todayActualTime} min
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
                  <div className="text-slate-500 dark:text-slate-400">Adhoc Task Time</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white">
                    {report.adhocActualTime} min
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Editable Extracted Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Review & Edit Extracted Tasks
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Adjust any ticket ID, description, actual time, status, or Today/Adhoc classification before copying or submitting.
                </p>
              </div>
              <button
                type="button"
                onClick={addEmptyRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3 w-32">Ticket ID</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 w-40">Client / Service</th>
                    <th className="py-2.5 px-3 w-24">Est (m)</th>
                    <th className="py-2.5 px-3 w-24">Act (m)</th>
                    <th className="py-2.5 px-3 w-28">Status</th>
                    <th className="py-2.5 px-3 w-32">Category</th>
                    <th className="py-2.5 px-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {tasks.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="p-2.5 align-top">
                        <input
                          type="text"
                          value={row.ticketId}
                          aria-label={`Row ${idx + 1} Ticket ID`}
                          onChange={(e) => updateRow(idx, { ticketId: e.target.value })}
                          className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono font-semibold text-[#EA580C]"
                        />
                      </td>
                      <td className="p-2.5 align-top">
                        <textarea
                          rows={2}
                          value={row.description}
                          aria-label={`Row ${idx + 1} Description`}
                          onChange={(e) => updateRow(idx, { description: e.target.value })}
                          className="w-full p-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-800 dark:text-slate-100"
                        />
                      </td>
                      <td className="p-2.5 align-top space-y-1">
                        <input
                          type="text"
                          value={row.client}
                          placeholder="Client"
                          aria-label={`Row ${idx + 1} Client`}
                          onChange={(e) => updateRow(idx, { client: e.target.value })}
                          className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-700 dark:text-slate-200"
                        />
                        <input
                          type="text"
                          value={row.serviceType}
                          placeholder="Service Type"
                          aria-label={`Row ${idx + 1} Service Type`}
                          onChange={(e) => updateRow(idx, { serviceType: e.target.value })}
                          className="w-full h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-500 dark:text-slate-400"
                        />
                      </td>
                      <td className="p-2.5 align-top">
                        <input
                          type="number"
                          min={0}
                          value={row.estimatedTime}
                          aria-label={`Row ${idx + 1} Estimated Time`}
                          onChange={(e) =>
                            updateRow(idx, { estimatedTime: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2.5 align-top">
                        <input
                          type="number"
                          min={0}
                          value={row.actualTime}
                          aria-label={`Row ${idx + 1} Actual Time`}
                          onChange={(e) =>
                            updateRow(idx, { actualTime: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2.5 align-top">
                        <input
                          type="text"
                          value={row.status}
                          aria-label={`Row ${idx + 1} Status`}
                          onChange={(e) => updateRow(idx, { status: e.target.value })}
                          className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                      </td>
                      <td className="p-2.5 align-top">
                        <select
                          value={row.category}
                          aria-label={`Row ${idx + 1} Category`}
                          onChange={(e) =>
                            updateRow(idx, { category: e.target.value as 'today' | 'adhoc' })
                          }
                          className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value="today">Today Task</option>
                          <option value="adhoc">Adhoc Task</option>
                        </select>
                      </td>
                      <td className="p-2.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          aria-label={`Remove row ${idx + 1}`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Report Preview + Copy + Google Docs Submission */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Clean Report Preview
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No serial numbering · No Total Tasks count · Single blank line separator in Google Docs
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyRichOrPlain(richHtmlPreview, plainPreview, 'Report text')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyRichOrPlain(tableHtmlPreview, tableHtmlPreview, 'HTML table')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Copy HTML</span>
                  </button>
                </div>
              </div>

              <div
                data-testid="report-preview"
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 font-sans text-sm text-slate-800 dark:text-slate-200 leading-relaxed space-y-2"
              >
                <p className="font-bold text-slate-900 dark:text-white">
                  {(report.employeeName || 'UNKNOWN EMPLOYEE').toUpperCase()}&apos;s Task
                </p>
                <div className="space-y-1.5">
                  {report.tasks.map((t) => (
                    <p key={t.id}>
                      {t.ticketId && (
                        <>
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {t.ticketId}:
                          </strong>{' '}
                        </>
                      )}
                      {t.description || t.taskName || 'Task update'} -{' '}
                      <strong className="font-semibold text-slate-900 dark:text-white">Time:</strong>{' '}
                      <span className="font-mono tabular-nums">{t.actualTime}min</span>,{' '}
                      <strong className="font-semibold text-slate-900 dark:text-white">Status:</strong>{' '}
                      {t.status || 'Done'}.
                    </p>
                  ))}
                </div>
                <p className="pt-2">
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    Total Actual Time:
                  </strong>{' '}
                  <span className="font-mono tabular-nums">{report.totalActualTime} min</span>
                </p>
              </div>
            </section>

            {/* Google Docs Master Document Submission */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Submit to Master Google Document
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {googleStatusMessage}
                </p>
              </div>

              {googleConnectedEmail && (
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Connected: {googleConnectedEmail}</span>
                </div>
              )}

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleConnectGoogleDocs}
                  className="gsi-material-button w-full"
                >
                  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{googleConnectedEmail ? 'Reconnect Google Docs' : 'Authorize Google Docs'}</span>
                </button>

                <button
                  type="button"
                  disabled={sendingDocs}
                  onClick={handleRequestGoogleDocsSubmit}
                  className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>{sendingDocs ? 'Submitting...' : 'Send to Google Docs'}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await saveEmployeeReport({
                      employeeName: report.employeeName || 'Unknown Employee',
                      taskCount: report.tasks.length,
                      totalActualTime: report.totalActualTime,
                      totalEstimatedTime: report.totalEstimatedTime,
                      todayActualTime: report.todayActualTime,
                      adhocActualTime: report.adhocActualTime,
                      formattedPreview: plainPreview,
                      sentToGoogleDocs: false,
                    });
                    showToast('Report archived to Employee Reports.');
                  }}
                  className="w-full h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                >
                  Save Copy to Employee Reports
                </button>
              </div>

              <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
                Submissions are routed through the server-side endpoint to the locked master Google Document configured in environment settings.
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
