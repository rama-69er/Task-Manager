import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { TaskPriority, TaskStatus } from '../types';
import {
  computeEmployeeSummaries,
  formatMinutes,
  generateTasksCsv,
  isTaskOverdue,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../utils/taskMetrics';

type ReportPreset = 'all' | 'daily' | 'weekly' | 'monthly' | 'today' | 'adhoc' | 'completed' | 'pending' | 'overdue';

export function ReportsView() {
  const { tasks, teamMembers, reports, settings, showToast } = useWorkspace();

  const [preset, setPreset] = useState<ReportPreset>('all');
  const [employeeId, setEmployeeId] = useState('all');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const filteredTasks = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 86400_000).toISOString().slice(0, 10);
    const monthAgo = new Date(now.getTime() - 30 * 86400_000).toISOString().slice(0, 10);

    return tasks.filter((t) => {
      if (employeeId !== 'all' && t.assigneeId !== employeeId) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (fromDate && t.createdAt.slice(0, 10) < fromDate) return false;
      if (toDate && t.createdAt.slice(0, 10) > toDate) return false;

      if (preset === 'daily') return t.updatedAt.slice(0, 10) === todayIso;
      if (preset === 'weekly') return t.updatedAt.slice(0, 10) >= weekAgo;
      if (preset === 'monthly') return t.updatedAt.slice(0, 10) >= monthAgo;
      if (preset === 'today') return t.category.toLowerCase() === 'today task';
      if (preset === 'adhoc') return t.category.toLowerCase() === 'adhoc task';
      if (preset === 'completed') return t.status === 'completed';
      if (preset === 'pending') return t.status !== 'completed';
      if (preset === 'overdue') return isTaskOverdue(t, todayIso);
      return true;
    });
  }, [tasks, preset, employeeId, statusFilter, priorityFilter, categoryFilter, fromDate, toDate, todayIso]);

  const employeeSummaries = useMemo(
    () => computeEmployeeSummaries(filteredTasks, todayIso),
    [filteredTasks, todayIso]
  );

  const totals = useMemo(
    () =>
      filteredTasks.reduce(
        (acc, t) => ({
          est: acc.est + (Number(t.estimatedTime) || 0),
          act: acc.act + (Number(t.actualTime) || 0),
        }),
        { est: 0, act: 0 }
      ),
    [filteredTasks]
  );

  const handleExportCsv = () => {
    const csv = generateTasksCsv(filteredTasks);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teams-task-report-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredTasks.length} tasks to CSV.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Employee Reports
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Filter employee performance, time summaries, and submitted Google Docs timesheets.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Report Preset Segmented Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
            { id: 'today', label: 'Today Task' },
            { id: 'adhoc', label: 'Adhoc Task' },
            { id: 'completed', label: 'Completed' },
            { id: 'pending', label: 'Pending' },
            { id: 'overdue', label: 'Overdue' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPreset(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              preset === tab.id
                ? 'bg-[#EA580C] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Detailed Filters */}
      <section className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <select
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
          aria-label="Report employee filter"
          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
        >
          <option value="all">All Employees</option>
          {teamMembers.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
          aria-label="Report status filter"
          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
        >
          <option value="all">All Statuses</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
          aria-label="Report priority filter"
          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Report category filter"
          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
        >
          <option value="all">All Categories</option>
          {settings.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={fromDate}
          aria-label="Report start date"
          onChange={(e) => setFromDate(e.target.value)}
          className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
        />

        <input
          type="date"
          value={toDate}
          aria-label="Report end date"
          onChange={(e) => setToDate(e.target.value)}
          className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
        />
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Filtered Tasks</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {filteredTasks.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Actual Time</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {formatMinutes(totals.act)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Estimated Time</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {formatMinutes(totals.est)}
          </div>
        </div>
      </section>

      {/* Employee-Wise Breakdown Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Employee-Wise Time & Completion Summary
          </h3>
        </div>
        {employeeSummaries.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No task records match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4 text-right">Completed</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Overdue</th>
                  <th className="py-3 px-4 text-right">Today / Adhoc</th>
                  <th className="py-3 px-4 text-right">Estimated</th>
                  <th className="py-3 px-4 text-right">Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm tabular-nums">
                {employeeSummaries.map((row) => (
                  <tr key={row.employeeId}>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                      {row.employeeName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {row.completedTasks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">{row.pendingTasks}</td>
                    <td className="py-3 px-4 text-right font-mono text-red-600 dark:text-red-400">
                      {row.overdueTasks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {row.todayTasks} / {row.adhocTasks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {formatMinutes(row.estimatedMinutes)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white">
                      {formatMinutes(row.actualMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Saved / Google Docs Submitted Reports History */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Submitted Timesheet Reports
          </h3>
        </div>
        {reports.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No employee timesheet reports have been archived yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {reports.map((rep) => (
              <div key={rep.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">
                      {rep.employeeName}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {rep.reportDate}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span
                      className={
                        rep.sentToGoogleDocs
                          ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {rep.sentToGoogleDocs ? 'Sent to Google Docs' : 'Archived locally'}
                    </span>
                  </div>
                  <div className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                    Actual: {rep.totalActualTime} min · Est: {rep.totalEstimatedTime} min
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 rounded-lg p-3 border border-slate-100 dark:border-slate-800">
                  {rep.formattedPreview}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
